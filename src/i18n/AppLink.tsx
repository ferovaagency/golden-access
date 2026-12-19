import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link } from "react-router-dom";
import { useLocale } from "./locale";

/**
 * Enlace a la app privada (/app). La app no tiene rutas /en: desde el sitio en
 * inglés se sale del router con un enlace normal que pide la app en inglés.
 */
const withEnglish = (to: string) => {
  const [path, hash = ""] = to.split("#");
  return `${path}${path.includes("?") ? "&" : "?"}lang=en${hash ? `#${hash}` : ""}`;
};

export const AppLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }>(
  function AppLink({ to = "/app", ...props }, ref) {
    const locale = useLocale();
    return locale === "en" ? (
      <a ref={ref} href={withEnglish(to)} {...props} />
    ) : (
      <Link ref={ref} to={to} {...props} />
    );
  },
);

/** Antes avisaba que la app estaba solo en español. La app ya está en inglés: no muestra nada. */
export function AppNotice(_props: { className?: string }) {
  return null;
}
