import { Link } from "react-router-dom";

import { trackEvent } from "../../lib/analytics";
import { AppLink, AppNotice } from "../../i18n/AppLink";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import { useTr } from "../../i18n/locale";

/** Header compartido de la capa publica (Manual_Landing_Blog_SEO, sec. 4 y 8.1). Sticky, translucido. */
export function MarketingHeader() {
  const tr = useTr();
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--ferova-line)] bg-[var(--ferova-canvas)]/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-display font-semibold tracking-tight">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--ferova-brand)] text-white">
            <img
              className="brightness-0 invert"
              src="/brand/ferova-isotipo.png"
              alt=""
              width="22"
              height="27"
            />
          </div>
          <span>Ferova One</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-[#57524a] md:flex">
          <Link to="/funciones" className="hover:text-[#1f1b16]">
            {tr("Producto", "Product")}
          </Link>
          <Link to="/contratar" className="hover:text-[#1f1b16]">
            {tr("Contratar", "Hire")}
          </Link>
          <Link to="/profesionales" className="hover:text-[#1f1b16]">
            {tr("Para freelancers", "For freelancers")}
          </Link>
          <Link to="/precios" className="hover:text-[#1f1b16]">
            {tr("Precios", "Pricing")}
          </Link>
          <Link to="/blog" className="hover:text-[#1f1b16]">
            Blog
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <AppLink
            onClick={() => trackEvent("login_click", { path: "header" })}
            className="hidden text-sm font-medium text-[#57524a] hover:text-[#1f1b16] sm:inline"
          >
            {tr("Iniciar sesión", "Log in")}
          </AppLink>
          <AppLink
            className="rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-4 py-2 text-sm font-medium font-display text-white hover:bg-[var(--ferova-brand-2)]"
          >
            {tr("Crear mi cuenta", "Sign up")}
          </AppLink>
        </div>
      </div>
      <AppNotice className="mx-auto max-w-6xl px-4 pb-1 text-right" />
    </header>
  );
}
