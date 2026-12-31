import { createContext, useContext } from "react";

/**
 * Idioma del sitio público. Lo decide la URL: /en/... es inglés, el resto es español.
 * El router usa basename="/en", así que los <Link to="/precios"> ya caen en /en/precios.
 * No hay detección del navegador ni redirección automática.
 */
export type Locale = "es" | "en";

export const LocaleContext = createContext<Locale>("es");

export const localeFromPath = (pathname: string): Locale =>
  /^\/en(\/|$)/.test(pathname) ? "en" : "es";

/** Páginas sin traducción: no tienen versión /en. Misma lista en scripts/generate-sitemap.mjs. */
export const ES_ONLY_PATHS = ["/reembolsos", "/subencargados", "/seguridad", "/novedades", "/freelancers-colombia"];

/** Ruta pública en el idioma pedido. Recibe siempre la ruta en español ("/precios"). */
export const localizePath = (path: string, locale: Locale): string =>
  locale === "en" && path !== "/en" && !path.startsWith("/en/") && !ES_ONLY_PATHS.includes(path) ? (path === "/" ? "/en" : `/en${path}`) : path;

export const useLocale = () => useContext(LocaleContext);

/** Texto corto en línea: tr("Precios", "Pricing"). */
export function useTr() {
  const locale = useLocale();
  return <T,>(es: T, en: T): T => (locale === "en" ? en : es);
}
