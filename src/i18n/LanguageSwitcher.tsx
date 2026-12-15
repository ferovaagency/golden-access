import type { MouseEvent } from "react";
import { useLocation } from "react-router-dom";
import { localizePath, useLocale, type Locale } from "./locale";

const OPTIONS: { locale: Locale; label: string; name: string }[] = [
  { locale: "es", label: "ES", name: "Español" },
  { locale: "en", label: "EN", name: "English" },
];

/** "ES | EN": enlaces reales a la misma página, conservando ancla y parámetros (UTM). */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const current = useLocale();
  const { pathname } = useLocation();
  // Se agregan al hacer clic (no al renderizar) para no romper la hidratación del HTML estático.
  const keepQuery = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.currentTarget.href = `${href}${window.location.search}${window.location.hash}`;
  };
  return (
    <nav aria-label={current === "en" ? "Language" : "Idioma"} className={`inline-flex items-center gap-1 text-sm ${className}`}>
      {OPTIONS.map((option, index) => {
        const href = localizePath(pathname, option.locale);
        const active = option.locale === current;
        return (
          <span key={option.locale} className="inline-flex items-center gap-1">
            {index > 0 && <span aria-hidden="true" className="opacity-40">|</span>}
            <a
              href={href}
              hrefLang={option.locale}
              lang={option.locale}
              aria-label={option.name}
              aria-current={active ? "true" : undefined}
              onClick={keepQuery(href)}
              onAuxClick={keepQuery(href)}
              className={`px-1 py-1 ${active ? "font-bold underline underline-offset-4" : "opacity-70 hover:opacity-100"}`}
            >
              {option.label}
            </a>
          </span>
        );
      })}
    </nav>
  );
}
