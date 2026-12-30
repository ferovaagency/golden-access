import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LocaleContext, localeFromPath, useLocale } from "./i18n/locale";
import { Loader2 } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";
import NotFound from "./components/NotFound";
import MaintenancePage from "./components/MaintenancePage";
import { usePageView } from "./lib/usePageView";
import { captureAffiliateFromUrl } from "./lib/whop";

// Lazy-loaded route entrypoints. `/app` hosts the full tab-based shell
// (App.tsx: login screen when logged out, dashboard when logged in) — turn 5
// will split it into per-module routes. `/` is the public landing page.
const App = lazy(() => import("./App"));
const AppLocaleProvider = lazy(() => import("./i18n/appLocale").then((m) => ({ default: m.AppLocaleProvider })));
const AdminCRMRoute = lazy(() => import("./routes/AdminRoute"));
const Privacidad = lazy(() => import("./routes/Privacidad"));
const Terminos = lazy(() => import("./routes/Terminos"));
const Reembolsos = lazy(() => import("./routes/Reembolsos"));
const Subencargados = lazy(() => import("./routes/Subencargados"));
const Seguridad = lazy(() => import("./routes/Seguridad"));
const TalentoPerfil = lazy(() => import("./routes/TalentoPerfil"));
const Novedades = lazy(() => import("./routes/Novedades"));
const Landing = lazy(() => import("./routes/Landing"));

// Capa publica indexable (Manual_Landing_Blog_SEO_Ferova_One, sec. 3 y 8).
const FeaturesPage = lazy(() => import("./marketing/pages/FeaturesPage"));
const FeatureFinancePage = lazy(() => import("./marketing/pages/FeatureFinancePage"));
const FeatureCRMPage = lazy(() => import("./marketing/pages/FeatureCRMPage"));
const FeaturePlannerPage = lazy(() => import("./marketing/pages/FeaturePlannerPage"));
const FeatureAIPage = lazy(() => import("./marketing/pages/FeatureAIPage"));
const PricingPage = lazy(() => import("./marketing/pages/PricingPage"));
const ContratarPage = lazy(() => import("./marketing/pages/ContratarPage"));
const ProfesionalesPage = lazy(() => import("./marketing/pages/ProfesionalesPage"));
const FormatoCuentaCobroPage = lazy(() => import("./marketing/pages/FormatoCuentaCobroPage"));
const PlantillaFlujoCajaPage = lazy(() => import("./marketing/pages/PlantillaFlujoCajaPage"));
const BlogIndexPage = lazy(() => import("./blog/pages/BlogIndexPage"));
const BlogCategoryPage = lazy(() => import("./blog/pages/BlogCategoryPage"));
const BlogPostPage = lazy(() => import("./blog/pages/BlogPostPage"));
const AuthorPage = lazy(() => import("./blog/pages/AuthorPage"));

/** Dispara page_view en cada navegacion -- debe vivir dentro de BrowserRouter para usar useLocation. */
function PageViewTracker() {
  usePageView();
  return null;
}

/** Guarda el código de afiliado (?a=usuario) de cualquier página para pasarlo al checkout de Whop. */
function AffiliateCapture() {
  const { search } = useLocation();
  useEffect(() => { captureAffiliateFromUrl(search); }, [search]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
        <p className="text-xs font-semibold font-mono tracking-widest text-slate-500">
          {typeof window !== "undefined" && localeFromPath(window.location.pathname) === "en" ? "LOADING..." : "CARGANDO MÓDULO..."}
        </p>
      </div>
    </div>
  );
}

/** /admin no tiene versión en inglés: desde /en se sale a la ruta real. */
function SpanishOnly({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (locale === "en") window.location.replace(`${pathname}${search}${hash}`);
  }, [locale, pathname, search, hash]);
  return locale === "en" ? <RouteFallback /> : <>{children}</>;
}

/**
 * La app privada vive solo en /app; su idioma es una preferencia (i18n/appLocale).
 * /en/app sale a /app?lang=en para abrirla en inglés.
 */
function AppEntry() {
  const locale = useLocale();
  const { search, hash } = useLocation();
  useEffect(() => {
    if (locale !== "en") return;
    const params = new URLSearchParams(search);
    params.set("lang", "en");
    window.location.replace(`/app?${params.toString()}${hash}`);
  }, [locale, search, hash]);
  return locale === "en" ? <RouteFallback /> : <AppLocaleProvider><App /></AppLocaleProvider>;
}

export function AppRoutes() {
  if (import.meta.env.VITE_MAINTENANCE_MODE === "true") {
    return <MaintenancePage />;
  }

  return (
    <>
      <PageViewTracker />
      <AffiliateCapture />
      <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            {/* Una sola landing canónica en "/": /landing y /landing-v2 redirigen ahí. */}
            <Route path="/landing" element={<Navigate to="/" replace />} />
            <Route path="/landing-v2" element={<Navigate to="/" replace />} />
            <Route path="/funciones" element={<FeaturesPage />} />
            <Route path="/funciones/finanzas" element={<FeatureFinancePage />} />
            <Route path="/funciones/crm" element={<FeatureCRMPage />} />
            <Route path="/funciones/planner" element={<FeaturePlannerPage />} />
            <Route path="/funciones/asistente-ia" element={<FeatureAIPage />} />
            <Route path="/precios" element={<PricingPage />} />
            <Route path="/contratar" element={<ContratarPage />} />
            <Route path="/profesionales" element={<ProfesionalesPage />} />
            <Route path="/formato-cuenta-de-cobro" element={<FormatoCuentaCobroPage />} />

            <Route path="/recursos/plantilla-flujo-de-caja" element={<PlantillaFlujoCajaPage />} />
            <Route path="/blog" element={<BlogIndexPage />} />
            <Route path="/blog/categoria/:slug" element={<BlogCategoryPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="/autores/:slug" element={<AuthorPage />} />
            <Route path="/privacidad" element={<Privacidad />} />
            <Route path="/terminos" element={<Terminos />} />
            <Route path="/reembolsos" element={<Reembolsos />} />
            <Route path="/subencargados" element={<Subencargados />} />
            <Route path="/seguridad" element={<Seguridad />} />
            <Route path="/talento/:slug" element={<TalentoPerfil />} />
            <Route path="/talento/:slug/:servicio" element={<TalentoPerfil />} />
            <Route path="/novedades" element={<Novedades />} />
            <Route path="/admin/*" element={<SpanishOnly><AdminCRMRoute /></SpanishOnly>} />
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="/app" element={<AppEntry />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}

export default function Router() {
  const locale = localeFromPath(window.location.pathname);
  return (
    <LocaleContext.Provider value={locale}>
      <BrowserRouter basename={locale === "en" ? "/en" : undefined}>
        <AppRoutes />
      </BrowserRouter>
    </LocaleContext.Provider>
  );
}
