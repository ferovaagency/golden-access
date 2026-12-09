import { Link, useLocation } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { SeoHead } from '../seo/SeoHead';
import { useTr } from '../i18n/locale';

// Nota: como SPA sin prerender, esta pagina no puede devolver un status HTTP
// 404 real -- el servidor siempre responde 200 con index.html. El noindex
// evita que Google la indexe; el status code real depende de resolver el
// gap de prerendering (ver docs/SEO_LANDING_BLOG.md).
export default function NotFound() {
  const tr = useTr();
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <SeoHead title={tr('Página no encontrada', 'Page not found')} description={tr('Esta página no existe en Ferova One.', 'This page does not exist on Ferova One.')} path={pathname} noindex />
      <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 mb-2">404</h1>
        <p className="text-sm text-slate-600 mb-6">
          {tr('Esta ruta no existe en Ferova One. Puede que hayas seguido un enlace viejo o mal escrito.', 'This page does not exist on Ferova One. You may have followed an old or mistyped link.')}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {tr('Volver al inicio', 'Back to home')}
        </Link>
      </div>
    </div>
  );
}
