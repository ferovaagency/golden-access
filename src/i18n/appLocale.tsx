import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { LocaleContext, type Locale } from "./locale";
import { supabase } from "../integrations/supabase/client";

/**
 * Idioma de la app privada (/app). El sitio público lo decide la URL (/en/...);
 * la app no tiene rutas /en, así que el idioma es una preferencia del usuario:
 *   1. ?lang=en|es en la URL (el sitio en inglés enlaza a /app?lang=en)
 *   2. lo guardado en este navegador
 *   3. lo guardado en la cuenta (user_metadata.locale), para que siga al usuario
 *      cuando entra desde otro dispositivo
 *   4. español
 * Se cambia desde "Mi perfil". Dentro de la app, useTr()/useLocale() leen este valor.
 */
const STORAGE_KEY = "ferova_app_locale";

const asLocale = (value: unknown): Locale | null => (value === "en" || value === "es" ? value : null);

function fromUrl(): Locale | null {
  if (typeof window === "undefined") return null;
  return asLocale(new URLSearchParams(window.location.search).get("lang"));
}

function fromStorage(): Locale | null {
  try {
    return asLocale(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function remember(locale: Locale) {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* modo privado: solo dura la sesión */
  }
}

/** Idioma inicial de la app, sin esperar a la sesión. */
export function initialAppLocale(): Locale {
  return fromUrl() ?? fromStorage() ?? "es";
}

const SetAppLocaleContext = createContext<(locale: Locale) => void>(() => {});

/** Cambia el idioma de la app y lo guarda en el navegador y en la cuenta. */
export const useSetAppLocale = () => useContext(SetAppLocaleContext);

export function AppLocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialAppLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const urlLocale = fromUrl();
    if (urlLocale) {
      remember(urlLocale);
      // Quita ?lang= de la barra para que un enlace copiado no fije el idioma de otra persona.
      const url = new URL(window.location.href);
      url.searchParams.delete("lang");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
    // La preferencia de la cuenta solo manda cuando ni la URL ni este navegador dicen nada.
    const adoptFromAccount = (meta: unknown) => {
      const saved = asLocale((meta as { locale?: unknown } | null | undefined)?.locale);
      if (saved && !urlLocale && !fromStorage()) {
        remember(saved);
        setLocale(saved);
      }
    };
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      adoptFromAccount(user.user_metadata);
      // Quien llegó desde el sitio en inglés queda con esa preferencia en su cuenta.
      if (urlLocale && user.user_metadata?.locale !== urlLocale) {
        supabase.auth.updateUser({ data: { locale: urlLocale } }).catch(() => {});
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" || !session?.user) return;
      adoptFromAccount(session.user.user_metadata);
      const current = fromStorage();
      if (current && session.user.user_metadata?.locale !== current) {
        supabase.auth.updateUser({ data: { locale: current } }).catch(() => {});
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const change = useCallback((next: Locale) => {
    remember(next);
    setLocale(next);
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user && data.session.user.user_metadata?.locale !== next) {
        supabase.auth.updateUser({ data: { locale: next } }).catch(() => {});
      }
    });
  }, []);

  return (
    <SetAppLocaleContext.Provider value={change}>
      <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
    </SetAppLocaleContext.Provider>
  );
}

/** Formato de fechas y números según el idioma de la app. Los montos en COP siguen siendo COP. */
export const intlLocale = (locale: Locale) => (locale === "en" ? "en-US" : "es-CO");
