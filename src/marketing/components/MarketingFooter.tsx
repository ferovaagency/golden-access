import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../content/categories';
import { LanguageSwitcher } from '../../i18n/LanguageSwitcher';
import { useLocale, useTr } from '../../i18n/locale';
import { categoryName } from '../../content/categories';

/** Footer compartido: producto, soluciones, recursos, legal y contacto (Manual_Landing_Blog_SEO, sec. 4 fila 15). */
export function MarketingFooter() {
  const tr = useTr();
  const locale = useLocale();
  return (
    <footer className="border-t border-[var(--ferova-line)] bg-[var(--ferova-canvas)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="font-display font-semibold text-[#1f1b16]">Ferova One</div>
          <p className="mt-2 max-w-xs text-sm text-[#8a8377]">{tr('Sistema operativo empresarial para finanzas, ventas, proyectos y planificación con IA contextual.', 'The business operating system for finances, sales, projects and planning, with AI that knows your numbers.')}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#a39a8a]">{tr('Producto', 'Product')}</p>
          <ul className="mt-3 space-y-2 text-sm text-[#57524a]">
            <li><Link to="/funciones/finanzas" className="hover:text-[#1f1b16]">{tr('Finanzas', 'Finances')}</Link></li>
            <li><Link to="/funciones/crm" className="hover:text-[#1f1b16]">CRM</Link></li>
            <li><Link to="/funciones/planner" className="hover:text-[#1f1b16]">Planner</Link></li>
            <li><Link to="/funciones/asistente-ia" className="hover:text-[#1f1b16]">{tr('Asistente IA', 'AI assistant')}</Link></li>
            <li><Link to="/precios" className="hover:text-[#1f1b16]">{tr('Precios', 'Pricing')}</Link></li>
            <li><Link to="/contratar" className="hover:text-[#1f1b16]">{tr('Contratar profesionales', 'Hire professionals')}</Link></li>
            <li><Link to="/profesionales" className="hover:text-[#1f1b16]">{tr('Perfil para freelancers', 'Freelancer profile')}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#a39a8a]">{tr('Recursos', 'Resources')}</p>
          <ul className="mt-3 space-y-2 text-sm text-[#57524a]">
            <li><Link to="/blog" className="hover:text-[#1f1b16]">Blog</Link></li>
            <li><a hrefLang="es" href="/novedades" className="hover:text-[#1f1b16]">{tr('Novedades', "What's new (in Spanish)")}</a></li>
            <li><a hrefLang="es" href="/seguridad" className="hover:text-[#1f1b16]">{tr('Seguridad', 'Security (in Spanish)')}</a></li>
            {CATEGORIES.slice(0, 2).map((category) => (
              <li key={category.slug}><Link to={`/blog/categoria/${category.slug}`} className="hover:text-[#1f1b16]">{categoryName(category, locale)}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#a39a8a]">Legal</p>
          <ul className="mt-3 space-y-2 text-sm text-[#57524a]">
            <li><Link to="/terminos" className="hover:text-[#1f1b16]">{tr('Términos', 'Terms')}</Link></li>
            <li><Link to="/privacidad" className="hover:text-[#1f1b16]">{tr('Privacidad', 'Privacy')}</Link></li>
            <li><a hrefLang="es" href="/reembolsos" className="hover:text-[#1f1b16]">{tr('Reembolsos', 'Refunds (in Spanish)')}</a></li>
            <li><a hrefLang="es" href="/subencargados" className="hover:text-[#1f1b16]">{tr('Subencargados', 'Subprocessors (in Spanish)')}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[var(--ferova-line)] py-6 text-center text-xs text-[#a39a8a]">
        © {new Date().getFullYear()} Ferova One. {tr('Todos los derechos reservados.', 'All rights reserved.')}
        <LanguageSwitcher className="mt-3 justify-center" />
      </div>
    </footer>
  );
}
