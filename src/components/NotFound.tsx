import { Link, useLocation } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { SeoHead } from '../seo/SeoHead';
import { useLocale } from '../i18n/locale';

// Nota: el hosting responde 200 con el HTML de otra ruta para URLs inexistentes
// (no hay reglas HTTP). El noindex sale de aquí y, antes de hidratar, del script
// que scripts/prerender.mjs pone en el <head> de cada página.
export default function NotFound() {
  const { pathname } = useLocation();
  const en = useLocale() === "en";
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <SeoHead
        title={en ? 'Page not found' : 'Página no encontrada'}
        description={en ? 'This page does not exist on Ferova One.' : 'Esta página no existe en Ferova One.'}
        path={pathname}
        noindex
      />
      <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 mb-2">404</h1>
        <p className="text-sm text-slate-600 mb-6">
          {en
            ? 'This page does not exist on Ferova One. You may have followed an old or mistyped link.'
            : 'Esta ruta no existe en Ferova One. Puede que hayas seguido un enlace viejo o mal escrito.'}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {en ? 'Back to home' : 'Volver al inicio'}
        </Link>
      </div>
    </div>
  );
}
