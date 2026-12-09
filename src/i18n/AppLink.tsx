import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link } from "react-router-dom";
import { useLocale } from "./locale";

/**
 * Enlace a la app privada (/app). La app no tiene versión /en, así que desde el
 * sitio en inglés se sale del router con un enlace normal.
 */
export const AppLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }>(
  function AppLink({ to = "/app", ...props }, ref) {
    const locale = useLocale();
    return locale === "en" ? (
      <a ref={ref} href={to} {...props} />
    ) : (
      <Link ref={ref} to={to} {...props} />
    );
  },
);

/** Aviso junto a cada botón que lleva a la app. Solo en inglés. */
export function AppNotice({ className = "" }: { className?: string }) {
  const locale = useLocale();
  if (locale !== "en") return null;
  return <p className={`text-xs opacity-75 ${className}`}>The app itself is currently in Spanish.</p>;
}
