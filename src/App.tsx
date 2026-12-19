import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { linkGoogleIdentity, getAccessToken, saveGoogleLinkReturnTab, consumeGoogleLinkReturnTab, consumeOAuthError } from './lib/supabase';
import { syncExpenseDocumentsToSheets } from './lib/sheetsService';
import * as financeService from './lib/financeService';
import { useAuthAndAccess } from './hooks/useAuthAndAccess';
import { getBusinessProfile, BusinessProfile } from './lib/businessProfileService';
import { resolveWorkspaceContext, rememberActiveWorkspace, type WorkspaceContext } from './lib/organizationsService';
import WorkspaceSwitcher from './components/WorkspaceSwitcher';
import HoldingOverview from './components/HoldingOverview';
import { trackActivationOnce } from './lib/analytics';
import { identifyUser, setActiveAccount } from './lib/observability';
import { setActiveAccountId } from './lib/activeAccount';
import { syncMemoria } from './lib/brainService';
import { useFeature } from './lib/features';
import PlanOnboarding from './components/PlanOnboarding';
import ProductTour from './components/ProductTour';
import IntegracionesView from './components/IntegracionesView';
import FeedbackWidget from './components/FeedbackWidget';
import { Config, AppData, Cliente, Servicio, Herramienta, OtroGasto, Venta, Hora, PagoEgreso } from './types';
import { calcularMétricasFinancieras } from './lib/calculations';
import { useFiscalProfile } from './hooks/useFiscalProfile';
import { isSupabaseConfigured, supabaseConfigurationError } from './integrations/supabase/client';
import { trackUserEvent } from './lib/userEngagementService';
import { useToast, errMsg } from './components/ui/toast';
import { LoadingState } from './components/ui/AsyncState';
import AuthScreen from './components/AuthScreen';
import UpgradeModal from './components/UpgradeModal';
import TrialBanner from './components/billing/TrialBanner';
import UpgradeNudge from './components/billing/UpgradeNudge';
import WhopCheckoutModal from './components/billing/WhopCheckoutModal';
import { openBillingPortal } from './lib/billingActions';
import { readCheckoutReturn } from './lib/whop';
import { getLimits, minimumPlanFor } from './lib/planService';
import { capturePlanIntentFromUrl, clearPlanIntent, type PlanIntent } from './lib/planIntent';
import { requestEntitlement, requestUpgrade } from './lib/planGate';
import { trackEvent } from './lib/analytics';
import type { Entitlement } from './lib/planService';
import type { CRMTab } from './components/AdminCRM';
import AISidebar from './components/AISidebar';
import CommandPalette from './components/CommandPalette';
import TopBar from './components/TopBar';
import { AppShell } from './components/layout/AppShell';
import { itemContains, itemTarget, type NavigationItem, type NavigationSection } from './components/layout/navigationTypes';
import { isFerovaUiV2Enabled } from './lib/featureFlags';
import { SeoHead } from './seo/SeoHead';
import { QuickHourLog } from './components/QuickHourLog';
import { PeriodPicker } from './components/PeriodPicker';
import { type Period } from './lib/period';
import { useLocale, useTr } from './i18n/locale';
import { localizedPlans } from './i18n/plans';

// Tab content: only one of these renders at a time (driven by activeTab), so
// each is its own lazy chunk instead of bloating the main App bundle.
const Home = lazy(() => import('./components/Home'));
const ClientesAdmin = lazy(() => import('./components/ClientesAdmin'));
const ServiciosAdmin = lazy(() => import('./components/ServiciosAdmin'));
const VentasAdmin = lazy(() => import('./components/VentasAdmin'));
const HorasAdmin = lazy(() => import('./components/HorasAdmin'));
const GastosAdmin = lazy(() => import('./components/GastosAdmin'));
const EquilibrioGlobal = lazy(() => import('./components/EquilibrioGlobal'));
const EquilibrioServicio = lazy(() => import('./components/EquilibrioServicio'));
const ImpuestosIva = lazy(() => import('./components/ImpuestosIva'));
const AlertasTributarias = lazy(() => import('./components/AlertasTributarias'));
const ConfigAdmin = lazy(() => import('./components/ConfigAdmin'));
const ProyectosAdmin = lazy(() => import('./components/ProyectosAdmin'));
const PagosEgresosAdmin = lazy(() => import('./components/PagosEgresosAdmin'));
const AdminCRM = lazy(() => import('./components/AdminCRM'));
const CustomerCRM = lazy(() => import('./components/CustomerCRM'));
const SmartPlanner = lazy(() => import('./components/SmartPlanner'));
const ReportsView = lazy(() => import('./components/ReportsView'));
const OperatingKpiDashboard = lazy(() => import('./components/OperatingKpiDashboard'));
const FinanceOperativa = lazy(() => import('./components/FinanceOperativa'));
const MarketingROI = lazy(() => import('./components/MarketingROI'));
const MemoriaPanel = lazy(() => import('./components/MemoriaPanel'));
const EncontrarTrabajo = lazy(() => import('./components/EncontrarTrabajo'));
const PlanSettings = lazy(() => import('./components/PlanSettings'));

import {
  FolderKanban,
  User as UserIcon,
  LogOut,
  Loader2,
  AlertCircle,
  Boxes,
  Grid2X2,
  LayoutDashboard,
  Menu,
  Settings,
  Calendar,
  Database,
  X,
  Sparkles,
  Lock,
} from 'lucide-react';

// noindex garantizado sin importar en que estado (loading/auth/paywall/
// onboarding/shell) este AppInner -- ver src/seo/SeoHead.tsx.
export default function App() {
  const tr = useTr();
  return (
    <>
      <SeoHead title={tr('Panel privado', 'Private dashboard')} description={tr('Área privada de Ferova One.', 'Private area of Ferova One.')} path="/app" noindex />
      <AppInner />
    </>
  );
}

function AppInner() {
  const tr = useTr();
  const locale = useLocale();
  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-900">
        <section className="w-full max-w-xl rounded-3xl border border-amber-200 bg-white p-8 shadow-xl shadow-slate-200/50">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700"><AlertCircle className="h-6 w-6" aria-hidden="true" /></div>
          <h1 className="text-xl font-bold">{tr('Configuración pendiente del despliegue', 'Deployment configuration pending')}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">{supabaseConfigurationError} {tr('Esta publicación no recibió la configuración de su proyecto de datos, por lo que Ferova One no puede conectarse todavía.', 'This deployment did not receive its data project configuration, so Ferova One cannot connect yet.')}</p>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 font-mono text-xs leading-5 text-slate-700">VITE_SUPABASE_URL<br />VITE_SUPABASE_PUBLISHABLE_KEY</p>
          <p className="mt-4 text-xs leading-5 text-slate-500">{tr('La integración de Lovable Cloud debe inyectar estos valores al publicar. Nunca uses una clave secret o service_role en el navegador.', 'The Lovable Cloud integration must inject these values when publishing. Never use a secret or service_role key in the browser.')}</p>
        </section>
      </main>
    );
  }

  const {
    user, authLoading, hasPaid, isTeam, plan, subscription, checkingPayment, modules,
    handleSignOut, refreshAccess,
  } = useAuthAndAccess();
  const { success: toastOk, error: toastErr, confirm: askConfirm } = useToast();
  const trabajoOn = useFeature('encontrar_trabajo', plan, isTeam);
  // Plan elegido en la landing (/app?plan=…&periodo=…). Se captura una sola
  // vez al montar, antes de que el gate de auth decida qué pantalla mostrar.
  const [planIntent] = useState<PlanIntent | null>(() => capturePlanIntentFromUrl());

  const [billingOpen, setBillingOpen] = useState(() => new URLSearchParams(window.location.search).get('billing') === '1');
  const openBilling = () => {
    const url = new URL(window.location.href); url.searchParams.set('billing', '1');
    window.history.replaceState(null, '', url); setBillingOpen(true);
  };
  const closeBilling = () => {
    const url = new URL(window.location.href); url.searchParams.delete('billing');
    window.history.replaceState(null, '', url); setBillingOpen(false);
  };

  // Finance data state (Supabase)
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [appData, setAppData] = useState<AppData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const { profile: fiscalProfile } = useFiscalProfile(user?.id);

  // Espacio de trabajo activo: sobre los datos de qué cuenta se opera. Cubre
  // los tres casos con la misma variable -- cuenta propia, empresa de un
  // holding que se administra, y negocio ajeno donde se es colaborador.
  // Ver docs/DISENO_ORGANIZACIONES.md.
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [workspaceResolved, setWorkspaceResolved] = useState(false);
  const [workspaceRevision, setWorkspaceRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setWorkspaceRevision((v) => v + 1);
    window.addEventListener('ferova:organizations-changed', refresh);
    return () => window.removeEventListener('ferova:organizations-changed', refresh);
  }, []);
  useEffect(() => {
    if (!user) { setWorkspace(null); setWorkspaceResolved(false); return; }
    let alive = true;
    setWorkspaceResolved(false);
    resolveWorkspaceContext()
      .then((w) => { if (alive) { setWorkspace(w); setWorkspaceResolved(true); } })
      .catch(() => { if (alive) { setWorkspace(null); setWorkspaceResolved(true); } });
    return () => { alive = false; };
  }, [user, workspaceRevision]);

  const activeWorkspace = workspace?.active ?? null;
  // Quién y sobre qué empresa, para que un error de producción se pueda
  // reproducir. No-op mientras no haya DSN de Sentry.
  useEffect(() => { identifyUser(user ? { id: user.id, email: user.email } : null); }, [user]);
  useEffect(() => { setActiveAccount(activeWorkspace?.orgId ?? null); }, [activeWorkspace]);
  // Cambiar de empresa recarga los datos del negocio: se limpia appData para
  // que el bootstrap vuelva a correr con la cuenta nueva.
  const switchWorkspace = async (key: string) => {
    if (!workspace || key === workspace.active.key) return;
    const next = workspace.options.find((o) => o.key === key);
    if (!next) return;
    try { await rememberActiveWorkspace(key, next.orgId, next.accountId); }
    catch (e) { toastErr(errMsg(e)); return; }
    setAppData(null);
    setBusinessProfile(null);
    setWorkspace({ ...workspace, active: next });
  };

  const accountId = activeWorkspace?.accountId ?? user?.id ?? '';
  // Los servicios sin props (plannerService) leen de aquí sobre qué cuenta
  // escriben; si no, escriben con el id de quien está conectado.
  useEffect(() => { setActiveAccountId(accountId || null); }, [accountId]);
  // permisos null = dueño o administrador: ve todo.
  const canView = (tab: string) => !activeWorkspace?.permisos || activeWorkspace.permisos[tab]?.view === true;
  // Para componentes que reciben el objeto `user` y consultan por user.id:
  // se opera sobre los datos de la cuenta activa, no siempre la propia.
  const effectiveUser = (user && accountId && accountId !== user.id ? { ...user, id: accountId } : user) as typeof user;

  // Google Sheets backup (optional, manual). Persisted per user in
  // localStorage -- previously it was only in-memory React state, so the
  // link the user just imported/backed up from disappeared on every reload.
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [lastSheetBackupLink, setLastSheetBackupLinkState] = useState<string | null>(null);
  useEffect(() => {
    if (!user) { setLastSheetBackupLinkState(null); return; }
    setLastSheetBackupLinkState(localStorage.getItem(`ferova.sheets.link.${user.id}`));
  }, [user]);

  const saveLastSheetBackupLink = (link: string | null) => {
    setLastSheetBackupLinkState(link);
    if (!user) return;
    if (link) localStorage.setItem(`ferova.sheets.link.${user.id}`, link);
    else localStorage.removeItem(`ferova.sheets.link.${user.id}`);
  };

  // Filter and view state
  const [period, setPeriod] = useState<Period>('Todos');
  const [activeTab, setActiveTab] = useState<string>(() => consumeGoogleLinkReturnTab() || new URLSearchParams(window.location.search).get('m') || sessionStorage.getItem('ferova.activeTab') || 'dashboard');
  // Dirección propia por módulo: ?m=<módulo> en la URL (compartible, abre en otra pestaña, botón atrás).
  const firstTabSync = useRef(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('m') === activeTab) { firstTabSync.current = false; return; }
    url.searchParams.set('m', activeTab);
    if (firstTabSync.current) window.history.replaceState(window.history.state, '', url);
    else window.history.pushState(window.history.state, '', url);
    firstTabSync.current = false;
  }, [activeTab]);
  useEffect(() => {
    const onPop = () => {
      const m = new URLSearchParams(window.location.search).get('m');
      if (m) setActiveTab(m);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [aiCollapsed, setAiCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem('ferova.ai.collapsed');
    if (window.innerWidth < 1024) return true;
    if (stored !== null) return stored === '1';
    return window.innerWidth < 1280;
  });
  const [aiWidth, setAiWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 340;
    const v = Number(localStorage.getItem('ferova.ai.width'));
    return v >= 300 && v <= 440 ? v : 340;
  });
  useEffect(() => { localStorage.setItem('ferova.ai.collapsed', aiCollapsed ? '1' : '0'); }, [aiCollapsed]);
  useEffect(() => { localStorage.setItem('ferova.ai.width', String(aiWidth)); }, [aiWidth]);
  useEffect(() => { sessionStorage.setItem('ferova.activeTab', activeTab); }, [activeTab]);
  useEffect(() => {
    if (window.innerWidth < 1280) setAiCollapsed(true);
  }, []);
  useEffect(() => {
    if (user && hasPaid) void trackUserEvent(user.id, activeTab);
  }, [activeTab, hasPaid, user]);

  // Header TRM Quick Edit
  const [headerTrm, setHeaderTrm] = useState<string>('');
  const [isEditingTrm, setIsEditingTrm] = useState(false);

  // Global Cmd/Ctrl+K opens the command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(o => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);


  // (TRM quick-edit was moved out of the shell; kept in Ajustes.)


  // Auth/access/session state lives in useAuthAndAccess (Fase 2 del roadmap).
  // Finance data is a separate concern: bootstrap it whenever we have a
  // logged-in user with paid access and haven't loaded it yet -- covers both
  // the initial login and the Paywall's onPaid transition uniformly.
  useEffect(() => {
    if (user && hasPaid && appData === null && workspaceResolved && accountId) bootstrapFinanceData(accountId);
    if (!user) setAppData(null);
  }, [user, hasPaid, workspaceResolved, accountId]);

  // Cerebro que se construye SOLO: una vez al día, sincroniza la memoria del
  // negocio desde los datos reales (perfil + clientes) en segundo plano, para
  // que el asistente recuerde el contexto aunque nadie abra la Memoria.
  useEffect(() => {
    if (!appData || !user) return;
    const key = `ferova.brainSync.${user.id}`;
    const last = Number(localStorage.getItem(key) || 0);
    if (Date.now() - last < 86_400_000) return;
    localStorage.setItem(key, String(Date.now()));
    syncMemoria().catch(() => { /* no bloquea; el asistente igual funciona */ });
  }, [appData, user]);

  // Si el cliente no tiene el módulo Financiero (plan solo "CRM y Ventas"),
  // ninguna de estas pestañas existe para él -- redirige a su módulo real.
  // Cubre tanto el tab inicial por defecto como un cambio de plan en caliente.
  const FINANCIERO_TAB_IDS = ['dashboard', 'ventas', 'pagosEgresos', 'gastos', 'equilibrioGlobal', 'equilibrioServicio', 'iva', 'alertas', 'ajustes', 'proyectos', 'horas', 'clientes', 'servicios', 'kpisOperativos', 'seguimiento', 'finCaja', 'finCobrar', 'finEstado'];
  // El seguimiento por cliente vive DENTRO de cada proyecto: el id antiguo
  // "seguimiento" redirige a Proyectos. "kpisOperativos" NO: es otro módulo
  // (metas de prospección, meta anual de MRR y pasarelas de pago con sus
  // comisiones) y al redirigirlo quedaba inalcanzable, con los datos dentro.
  useEffect(() => {
    if (activeTab === 'seguimiento') setActiveTab('kpisOperativos');
    // "home"/"inicio" (búsqueda, notificaciones) apuntan al resumen real.
    if (activeTab === 'home' || activeTab === 'inicio') setActiveTab('dashboard');
    // Finanzas operativas se dividió en tres vistas (nov 2026); el id viejo
    // (guardado en el navegador o en enlaces) abre Caja y bancos.
    if (activeTab === 'finops') setActiveTab('finCaja');
  }, [activeTab]);
  // Al pasar a una pantalla estrecha con el asistente abierto, se cierra para
  // que no tape el menú ni el contenido.
  useEffect(() => {
    const onResize = () => { if (window.innerWidth < 1024) setAiCollapsed(true); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Colaborador en una pestaña sin permiso -> primera que sí puede ver.
  // Aquí (tras declarar activeTab, antes de cualquier return) para no romper hooks.
  useEffect(() => {
    const permisos = activeWorkspace?.permisos;
    if (!permisos || !workspaceResolved) return;
    if (permisos[activeTab]?.view === true) return;
    const first = Object.keys(permisos).find((t) => permisos[t]?.view === true);
    if (first && first !== activeTab) setActiveTab(first);
  }, [activeWorkspace, workspaceResolved, activeTab]);
  useEffect(() => {
    if (!appData) return;
    if (!modules.financiero && FINANCIERO_TAB_IDS.includes(activeTab)) {
      setActiveTab(modules.crm_ventas ? 'ventas-crm' : activeTab);
    }
  }, [appData, modules.financiero, modules.crm_ventas, activeTab]);

  // Load finance data from Supabase (source of truth) on login / refresh
  const bootstrapFinanceData = async (userId: string) => {
    setSheetsLoading(true);
    setErrorMsg(null);
    try {
      const [data] = await Promise.all([
        financeService.loadFinanceData(userId),
        getBusinessProfile(userId).then(setBusinessProfile).catch((err) => {
          console.error('[App] getBusinessProfile error:', err);
        }),
      ]);
      setAppData(data);
    } catch (err: any) {
      console.error('Finance data bootstrap error:', err);
      setErrorMsg(tr(`Error al cargar tus datos financieros: ${errMsg(err)}`, `Error loading your financial data: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  // Llegó desde la landing con un plan elegido pero la cuenta ya tiene acceso
  // (prueba o suscripción): no se vuelve a pasar por el gate, así que se abre
  // el modal de planes con ese plan preseleccionado. Si es el plan que ya
  // tiene, no hay nada que hacer.
  const intentHandled = useRef(false);
  useEffect(() => {
    if (intentHandled.current || appData === null || !planIntent || !hasPaid || isTeam) return;
    intentHandled.current = true;
    clearPlanIntent();
    if (planIntent.plan === plan) return;
    const nombre = localizedPlans(locale).find((p) => p.id === planIntent.plan)?.nombre ?? planIntent.plan;
    requestUpgrade({ motivo: tr(`Elegiste ${nombre} en la página de precios`, `You picked ${nombre} on the pricing page`), planSugerido: planIntent.plan, periodo: planIntent.periodo });
  }, [appData, planIntent, hasPaid, isTeam, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vuelta desde un paso de pago fuera de la página (3DS o banco): Whop agrega
  // ?checkout=whop&status=… El acceso lo activa el webhook; aquí se avisa y se
  // vuelve a leer el plan un par de veces mientras llega.
  const checkoutReturnHandled = useRef(false);
  useEffect(() => {
    if (checkoutReturnHandled.current || !user) return;
    const result = readCheckoutReturn(window.location.search);
    if (!result) return;
    checkoutReturnHandled.current = true;
    const url = new URL(window.location.href);
    ['checkout', 'status', 'payment'].forEach((key) => url.searchParams.delete(key));
    window.history.replaceState({}, '', url.toString());
    if (result === 'failed' || result === 'canceled') { toastErr(tr('El pago no se completó. Puedes intentarlo de nuevo desde Plan y suscripción.', 'The payment was not completed. You can try again from Plan and subscription.')); return; }
    toastOk(tr('Pago recibido. Estamos activando tu plan…', 'Payment received. We are activating your plan…'));
    [4000, 10000, 20000].forEach((ms) => window.setTimeout(() => refreshAccess(), ms));
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Conecta Google Workspace (scopes de Calendar/Sheets/Drive/Gmail). El OAuth
  // redirige la página; al volver, guardamos la pestaña para regresar aquí.
  const handleConnectGoogle = async () => {
    setConnectingGoogle(true);
    try {
      saveGoogleLinkReturnTab('integraciones');
      await linkGoogleIdentity();
    } catch (err: any) {
      toastErr(tr(`No se pudo conectar Google: ${errMsg(err)}`, `Could not connect Google: ${errMsg(err)}`));
      setConnectingGoogle(false);
    }
  };

  // Si Google rechazó la autorización, vuelve con el motivo en la URL. Antes se
  // ignoraba: la persona aterrizaba sin token, sin mensaje y sin forma de saber
  // qué falló. Ahora se muestra tal cual lo dice Google, que es lo único que
  // permite arreglarlo (permiso restringido, redirect no autorizado, etc.).
  useEffect(() => {
    const fallo = consumeOAuthError();
    if (!fallo) return;
    setConnectingGoogle(false);
    toastErr(tr(`Google no autorizó la conexión (${fallo.code}). ${fallo.description || 'Sin detalle. Si dice que la app no está verificada, es la verificación de Google, no la aplicación.'}`, `Google did not authorize the connection (${fallo.code}). ${fallo.description || 'No details. If it says the app is not verified, that is Google\'s verification, not the application.'}`));
  }, []);

  // Respaldo e importación con Google Sheets/Drive quitados de Configuración
  // (dic 2026): el login de Lovable Cloud sólo pide openid/email/profile a
  // Google, así que nunca llegaba un token con permiso de Sheets o Drive. La
  // migración ahora va por Configuración > Migrar mis datos (MigrarDatosPanel).

  // --- PERSISTENCE HANDLERS ---
  const handleSaveClientes = async (updatedClientes: Cliente[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveClientes(accountId, updatedClientes);
      setAppData({ ...appData, clientes: updatedClientes });
    } catch (err: any) {
      toastErr(tr(`Error guardando clientes: ${errMsg(err)}`, `Error saving clients: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveServicios = async (updatedServicios: Servicio[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveServicios(accountId, updatedServicios);
      setAppData({ ...appData, servicios: updatedServicios });
    } catch (err: any) {
      toastErr(tr(`Error guardando servicios: ${errMsg(err)}`, `Error saving services: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveHerramientas = async (updatedHerramientas: Herramienta[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveHerramientas(accountId, updatedHerramientas);
      setAppData({ ...appData, herramientas: updatedHerramientas });
    } catch (err: any) {
      toastErr(tr(`Error guardando herramientas: ${errMsg(err)}`, `Error saving tools: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveOtrosGastos = async (updatedGastos: OtroGasto[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveOtrosGastos(accountId, updatedGastos);
      const googleToken = getAccessToken();
      if (googleToken) await syncExpenseDocumentsToSheets(googleToken, updatedGastos, appData.pagosEgresos || []);
      setAppData({ ...appData, otrosGastos: updatedGastos });
    } catch (err: any) {
      toastErr(tr(`Error guardando gastos: ${errMsg(err)}`, `Error saving expenses: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSavePagosEgresos = async (updatedPagos: PagoEgreso[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.savePagosEgresos(accountId, updatedPagos);
      const googleToken = getAccessToken();
      if (googleToken) await syncExpenseDocumentsToSheets(googleToken, appData.otrosGastos || [], updatedPagos);
      setAppData({ ...appData, pagosEgresos: updatedPagos });
    } catch (err: any) {
      toastErr(tr(`Error guardando pagos/egresos: ${errMsg(err)}`, `Error saving payments/expenses: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveVentas = async (updatedVentas: Venta[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveVentas(accountId, updatedVentas);
      setAppData({ ...appData, ventas: updatedVentas });
      // Momento de valor (Fase 8): registrar la primera venta real = ver la
      // verdad del negocio en números. Se dispara una sola vez.
      if (updatedVentas.length > 0) trackActivationOnce('primera_venta');
    } catch (err: any) {
      toastErr(tr(`Error guardando ventas: ${errMsg(err)}`, `Error saving sales: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveHoras = async (updatedHoras: Hora[]) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      await financeService.saveHoras(accountId, updatedHoras);
      setAppData({ ...appData, horas: updatedHoras });
    } catch (err: any) {
      toastErr(tr(`Error guardando horas: ${errMsg(err)}`, `Error saving hours: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSaveConfig = async (updatedConfig: Partial<Config>) => {
    if (!appData || !user) return;
    setSheetsLoading(true);
    try {
      const fullConfig = { ...appData.config, ...updatedConfig };
      await financeService.saveConfig(accountId, fullConfig);
      setAppData({ ...appData, config: fullConfig });
    } catch (err: any) {
      toastErr(tr(`Error actualizando constantes: ${errMsg(err)}`, `Error updating settings: ${errMsg(err)}`));
    } finally {
      setSheetsLoading(false);
    }
  };

  // --- UTILITIES TO FORMAT VALUES ---
  const formatCop = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(val);
  };

  const formatUsd = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2
    }).format(val);
  };

  // /admin y otras rutas ahora las maneja src/router.tsx — este componente
  // solo renderiza el shell del producto en "/".

  if (authLoading || checkingPayment) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-900">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
          <p className="text-xs font-semibold font-mono tracking-widest text-slate-500">
            {authLoading ? tr('AUTENTICANDO SESIÓN...', 'SIGNING IN...') : tr('VERIFICANDO LICENCIA...', 'VERIFYING LICENSE...')}
          </p>
        </div>
      </div>
    );
  }

  // Estado 1: No logueado
  if (!user) {
    return <AuthScreen intent={planIntent} />;
  }

  // Billing is personal and must remain reachable before the paywall, onboarding or workspace permissions.
  if (billingOpen) return (
    <main className="billing-page"><div>
      <button type="button" className="billing-back" onClick={closeBilling}>{tr('← Volver a Ferova One', '← Back to Ferova One')}</button>
      <p className="mb-5 text-sm text-slate-600">{tr('Suscripción de tu cuenta', 'Your account subscription')}: {user.email}</p>
      <Suspense fallback={<LoadingState label={tr('Cargando suscripción…', 'Loading subscription…')} />}><PlanSettings user={user} plan={plan} subscription={subscription} isTeam={isTeam} onChanged={() => refreshAccess()} /></Suspense>
    </div></main>
  );

  // Estado 2.5: pagó pero todavía no completó el onboarding de su negocio.
  // Los miembros del equipo de Ferova (isTeam) no son clientes reales, no pasan por esto.
  const isReady = appData !== null;
  if (isReady && !isTeam && !businessProfile?.onboarding_completado) {
    return (
      <>
      <div className="bg-white border-b border-blue-100 px-5 py-3 text-right"><button type="button" onClick={openBilling} className="text-sm font-semibold text-blue-700">{tr('Administrar mi suscripción', 'Manage my subscription')}</button></div>
      <PlanOnboarding
        user={user}
        plan={plan}
        modules={modules}
        profile={businessProfile}
        appData={appData}
        onSaveClientes={handleSaveClientes}
        onSaveServicios={handleSaveServicios}
        onSaveConfig={handleSaveConfig}
        onSaveOtrosGastos={handleSaveOtrosGastos}
        onSaveHerramientas={handleSaveHerramientas}
        onDone={(profile) => setBusinessProfile(profile)}
      />
      {/* "Comparar planes" del onboarding abre el mismo modal y checkout que la app. */}
      <UpgradeModal currentPlan={plan} currentPeriodo={subscription.periodo} />
      <WhopCheckoutModal user={user} onActivated={() => { refreshAccess(); toastOk(tr('Plan activado. ¡Gracias!', 'Plan activated. Thank you!')); }} />
      </>
    );
  }

  // Estado 3: Pagado => Dashboard (los datos viven en Supabase, Google es solo respaldo opcional)

  const metrics = isReady ? calcularMétricasFinancieras(appData, period, fiscalProfile) : null;

  // Módulo "CRM y Ventas" propio del cliente -- distinto del CRM interno de Ferova (abajo).
  // Depurado: el CRM/pipeline vive en "CRM y Ventas" (CustomerCRM). Aquí solo
  // quedan Citas y Bot. Pipeline de prospección, LinkedIn+Reddit y Reseñas se
  // ocultaron (código intacto en AdminCRM por si se reactivan).
  const CRM_GROWTH_TABS = modules.crm_ventas ? [
    { id: 'crm-citas', label: tr('Citas', 'Appointments'), hint: tr('Diagnósticos y Calendar', 'Diagnostics and Calendar') },
    { id: 'crm-bot', label: tr('Bot WhatsApp', 'WhatsApp bot'), hint: tr('Conocimiento y estado', 'Knowledge and status') },
  ] : [];

  // Módulos bloqueados por plan: se muestran en el menú con candado y, al
  // pulsarlos, abren el modal de upgrade en vez de desaparecer sin explicación.
  const LOCKED_TABS: Record<string, { entitlement: Entitlement; nombre: string }> = {
    'ventas-crm': { entitlement: 'crm', nombre: tr('CRM y pipeline', 'CRM and pipeline') },
    marketingRoi: { entitlement: 'marketing_roi', nombre: tr('Rentabilidad y Marketing ROI', 'Profitability and Marketing ROI') },
    reports: { entitlement: 'advanced_analytics', nombre: tr('Reportes CEO y salud del negocio', 'CEO reports and business health') },
    'locked-calendar': { entitlement: 'google_calendar', nombre: tr('Sincronización con Google Calendar', 'Google Calendar sync') },
    'locked-sheets': { entitlement: 'google_sheets', nombre: tr('Respaldo en Google Sheets', 'Google Sheets backup') },
    // Medio: lo que va más allá de saber si ganas o pierdes.
    finCaja: { entitlement: 'finance_advanced', nombre: tr('Caja y bancos', 'Cash and banks') },
    finCobrar: { entitlement: 'finance_advanced', nombre: tr('Cuentas por cobrar y por pagar', 'Accounts receivable and payable') },
    finEstado: { entitlement: 'finance_advanced', nombre: tr('Estado de resultados y presupuesto', 'Income statement and budget') },
    iva: { entitlement: 'finance_advanced', nombre: tr('IVA', 'VAT (IVA)') },
    alertas: { entitlement: 'finance_advanced', nombre: tr('Alertas DIAN y topes', 'DIAN alerts and thresholds') },
    // Memoria: abierta en todos los planes desde el 18-dic-2026 (Gratis escribe
    // notas a mano; Medio suma la revisión nocturna; Pro el historial y todos
    // los módulos). El reparto lo aplica el servidor (brain-knowledge).
    // Pro.
    kpisOperativos: { entitlement: 'advanced_analytics', nombre: tr('Metas de MRR y seguimiento', 'MRR goals and tracking') },
    holding: { entitlement: 'team_management', nombre: tr('Varias empresas (holding)', 'Multiple companies (holding)') },
  };
  const KNOWN_TABS = { has: (t: string) => t.startsWith('crm-') || t.startsWith('locked-') || ['ajustes','alertas','clientes','dashboard','finCaja','finCobrar','finEstado','equilibrioGlobal','equilibrioServicio','finops','gastos','holding','home','horas','inicio','integraciones','iva','kpisOperativos','marketingRoi','memoria','trabajo','profesionales','pagosEgresos','plan','planner','proyectos','reports','seguimiento','servicios','ventas','ventas-crm'].includes(t) };
  const lockedActive = !!LOCKED_TABS[activeTab] && !modules[LOCKED_TABS[activeTab].entitlement];
  const lockedItem = (id: string, label: string, plan: string): NavigationItem => ({ id, label: `🔒 ${label}`, hint: tr(`Disponible desde el plan ${plan}`, `Available from the ${plan} plan`), locked: true });
  /** Entrada normal si el plan la trae; si no, con candado y el plan que la desbloquea. */
  const gatedItem = (id: string, label: string, hint?: string): NavigationItem => {
    const lock = LOCKED_TABS[id];
    if (lock && !modules[lock.entitlement]) return lockedItem(id, label, minimumPlanFor({ entitlement: lock.entitlement }) === 'pro' ? 'Pro' : 'Medio');
    return { id, label, hint: hint ?? '' };
  };
  const handleNavigate = (requested: string) => {
    const tab = resolveTab(requested);
    if (tab === 'plan') { openBilling(); return; }
    if (tab === '__ai') { setAiCollapsed(false); return; }
    if (LOCKED_TABS[tab] && !modules[LOCKED_TABS[tab].entitlement]) {
      trackEvent('locked_module_click', { tab });
      requestEntitlement(LOCKED_TABS[tab].entitlement, LOCKED_TABS[tab].nombre);
      return;
    }
    // The internal SaaS console has its own protected route so it can keep
    // authorization and loading states isolated from the customer workspace.
    if (tab === 'admin') { window.location.assign('/admin'); return; }
    setActiveTab(tab);
  };

  // Menú (nov 2026): 5 secciones y 18 entradas. Las entradas con `children`
  // reúnen módulos que antes eran pestañas sueltas; cada módulo conserva su id.
  const NAVIGATION_SECTIONS: NavigationSection[] = [
    { id: 'home', label: tr('Inicio', 'Home'), icon: LayoutDashboard, items: [
      // Resumen ya trae las tareas de hoy del Planner y el diagnóstico.
      // Holding se abre desde el selector de empresa ("Todo el grupo").
      { id: 'dashboard', label: tr('Resumen', 'Summary'), hint: tr('Salud, prioridades, tareas de hoy y actividad', 'Health, priorities, today\'s tasks and activity') },
    ] },
    { id: 'projects', label: tr('Proyectos', 'Projects'), icon: FolderKanban, items: modules.core_projects || modules.planner ? [
      ...(modules.planner ? [{ id: 'planner', label: 'Planner', hint: tr('Prioridades, agenda y bloques', 'Priorities, agenda and blocks') }] : []),
      ...(modules.core_projects ? [{ id: 'proyectos', label: tr('Proyectos', 'Projects'), hint: tr('Plan y seguimiento por cliente', 'Plan and tracking per client') }] : []),
      { id: 'horas', label: tr('Horas', 'Hours'), hint: tr('Capacidad, temporizador y rentabilidad', 'Capacity, timer and profitability') },
      // Base de la rentabilidad: disponible en todos los planes.
      { id: 'g-clientes', label: tr('Clientes y servicios', 'Clients and services'), hint: tr('Cuentas activas, catálogo, precios y costos', 'Active accounts, catalog, prices and costs'), children: [
        { id: 'clientes', label: tr('Clientes', 'Clients') },
        { id: 'servicios', label: tr('Servicios', 'Services') },
      ] },
    ] : [] },
    { id: 'finance', label: tr('Finanzas', 'Finance'), icon: Boxes, items: [
      { id: 'g-fin-resumen', label: tr('Resumen', 'Summary'), hint: tr('Reportes ejecutivos, metas de MRR y pasarelas', 'Executive reports, MRR goals and payment gateways'), children: [
        ...(modules.financiero ? [gatedItem('kpisOperativos', tr('Metas y seguimiento', 'Goals and tracking'))] : []),
        modules.advanced_analytics ? { id: 'reports', label: tr('Reportes CEO', 'CEO reports') } : { id: 'reports', label: `🔒 ${tr('Reportes CEO', 'CEO reports')}`, locked: true },
      ] },
      ...(modules.financiero ? [
        { id: 'g-movimientos', label: tr('Movimientos', 'Transactions'), hint: tr('Ingresos, pagos y costos fijos', 'Income, payments and fixed costs'), children: [
          { id: 'ventas', label: tr('Ingresos', 'Income') },
          { id: 'pagosEgresos', label: tr('Pagos', 'Payments') },
          { id: 'gastos', label: tr('Costos fijos', 'Fixed costs') },
        ] },
        gatedItem('finCaja', tr('Caja y bancos', 'Cash and banks'), tr('Flujo de caja, cuentas y métodos de pago', 'Cash flow, accounts and payment methods')),
        gatedItem('finCobrar', tr('Cobrar y pagar', 'Receivables and payables'), tr('Por cobrar, por pagar y deudas', 'Receivable, payable and debts')),
        gatedItem('finEstado', tr('Estado y presupuesto', 'Statement and budget'), tr('Estado de resultados y presupuesto', 'Income statement and budget')),
        { id: 'g-rentabilidad', label: tr('Rentabilidad', 'Profitability'), hint: tr('Punto de equilibrio y margen por servicio', 'Break-even point and margin per service'), children: [
          { id: 'equilibrioGlobal', label: tr('Punto de equilibrio', 'Break-even point') },
          { id: 'equilibrioServicio', label: tr('Por servicio', 'By service') },
        ] },
        { id: 'g-impuestos', label: tr('Impuestos', 'Taxes'), hint: tr('IVA, alertas DIAN y topes', 'VAT (IVA), DIAN alerts and thresholds'), children: [
          gatedItem('iva', tr('IVA', 'VAT (IVA)')),
          gatedItem('alertas', tr('Alertas DIAN', 'DIAN alerts')),
        ] },
      ] : []),
    ] },
    { id: 'sales', label: tr('Ventas', 'Sales'), icon: Grid2X2, items: [
      { id: 'g-pipeline', label: tr('Pipeline', 'Pipeline'), hint: tr('Oportunidades y citas', 'Opportunities and appointments'), children: [
        modules.crm_ventas ? { id: 'ventas-crm', label: tr('Oportunidades', 'Opportunities') } : { id: 'ventas-crm', label: `🔒 ${tr('Oportunidades', 'Opportunities')}`, locked: true },
        ...(modules.crm_ventas ? [{ id: 'crm-citas', label: tr('Citas', 'Appointments') }] : []),
      ] },
      ...(modules.marketing_roi ? [{ id: 'marketingRoi', label: 'Marketing ROI', hint: tr('Campañas y calculadora', 'Campaigns and calculator') }] : [lockedItem('marketingRoi', 'Marketing ROI', 'Pro')]),
    ] },
    { id: 'settings', label: tr('Configuración', 'Settings'), icon: Settings, items: [
      ...(modules.financiero ? [{ id: 'ajustes', label: tr('Negocio y equipo', 'Business and team'), hint: tr('Datos, horario, empresas y colaboradores', 'Data, schedule, companies and collaborators') }] : []),
      { id: 'g-integraciones', label: tr('Integraciones', 'Integrations'), hint: tr('Google, WhatsApp, Apollo y Notion', 'Google, WhatsApp, Apollo and Notion'), children: [
        { id: 'integraciones', label: tr('Conexiones', 'Connections') },
        ...(modules.crm_ventas ? [{ id: 'crm-bot', label: tr('Bot WhatsApp', 'WhatsApp bot') }] : []),
        ...(modules.google_calendar ? [] : [{ id: 'locked-calendar', label: '🔒 Google Calendar', locked: true }]),
        ...(modules.google_sheets ? [] : [{ id: 'locked-sheets', label: '🔒 Google Sheets', locked: true }]),
      ] },
      ...(trabajoOn ? [
        { id: 'trabajo', label: tr('Mi perfil profesional', 'My professional profile'), hint: tr('Tu perfil de freelancer y las solicitudes que recibes', 'Your freelancer profile and the requests you receive') },
        { id: 'profesionales', label: tr('Buscar profesionales', 'Find professionals'), hint: tr('Pega el puesto o perfil que buscas y ve quién encaja', 'Paste the role or profile you are looking for and see who fits') },
      ] : []),
      { id: 'plan', label: tr('Plan y suscripción', 'Plan and subscription'), hint: tr('Plan, pagos y cancelación', 'Plan, payments and cancellation') },
      { id: 'memoria', label: tr('Memoria', 'Memory'), hint: tr('Cerebro del negocio: lo que sabe de ti y de tu operación', 'Business brain: what it knows about you and your operation') },
      ...(isTeam ? [{ id: 'admin', label: tr('Administración Ferova', 'Ferova administration'), hint: tr('Usuarios, planes, feedback y operaciones', 'Users, plans, feedback and operations') }] : []),
    ] },
  ];

  // Permisos de colaborador: las vistas nuevas de Finanzas operativas usan el
  // permiso de siempre ('finops').
  const permissionKey = (tab: string) => (tab === 'finCaja' || tab === 'finCobrar' || tab === 'finEstado' ? 'finops' : tab);
  const canViewTab = (tab: string) => canView(permissionKey(tab));

  const activeSectionId = NAVIGATION_SECTIONS.find((section) => section.items.some((item) => itemContains(item, activeTab)))?.id ?? 'home';
  // Recorte por permisos de colaborador (para el dueño, canView es siempre true).
  const visibleNavigationSections = NAVIGATION_SECTIONS
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) => (item.children ? { ...item, children: item.children.filter((child) => canViewTab(child.id)) } : item))
        .filter((item) => (item.children ? item.children.length > 0 : canViewTab(item.id))),
    }))
    .filter((section) => section.items.length > 0);

  // Un id de grupo (g-…) abre su primera pestaña; 'finops' (enlaces viejos,
  // ⌘K, asistente) abre Caja y bancos.
  function resolveTab(tab: string): string {
    if (tab === 'finops') return 'finCaja';
    if (!tab.startsWith('g-')) return tab;
    for (const section of visibleNavigationSections) {
      const item = section.items.find((candidate) => candidate.id === tab);
      if (item) return itemTarget(item);
    }
    return 'dashboard';
  }

  const navigateTo = (requested: string) => {
    const tab = resolveTab(requested);
    if (LOCKED_TABS[tab] && !modules[LOCKED_TABS[tab].entitlement]) { handleNavigate(tab); setIsMobileMenuOpen(false); return; }
    if (tab === 'plan') { openBilling(); setIsMobileMenuOpen(false); return; }
    if (tab === 'admin') { window.location.assign('/admin'); return; }
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };


  // Extras del header (TRM, clientes activos, link de respaldo Sheets, toggle
  // IA, feedback) -- compartidos tal cual entre el shell actual y AppShell v2.
  // El re-skin visual de estos widgets puntuales queda para cuando se migre
  // el modulo/pantalla al que pertenecen, no para la Fase 2 (shell+nav).
  const headerExtrasNode = (
    <>
      {isReady && appData && (
        <div className="hidden md:flex items-center gap-2 bg-white px-3 py-2 rounded-2xl border border-slate-200 text-xs shadow-sm">
          <span className="text-slate-500 text-xs">TRM</span>
          {isEditingTrm ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const val = Number(headerTrm);
                if (val > 0) {
                  try {
                    await handleSaveConfig({ trm: val });
                    setIsEditingTrm(false);
                  } catch (err: any) {
                    toastErr(tr(`Error de guardado TRM: ${errMsg(err)}`, `Error saving exchange rate (TRM): ${errMsg(err)}`));
                  }
                }
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="number"
                value={headerTrm}
                onChange={(e) => setHeaderTrm(e.target.value)}
                className="w-16 bg-slate-50 text-slate-900 border border-slate-200 p-0.5 px-1 rounded text-xs font-mono focus:outline-none focus:border-blue-500"
                autoFocus
              />
              <button type="submit" className="text-emerald-600 hover:text-emerald-700 font-bold px-1 cursor-pointer" title={tr('Guardar TRM', 'Save exchange rate (TRM)')}>✓</button>
              <button
                type="button"
                onClick={() => { setHeaderTrm(String(appData.config.trm)); setIsEditingTrm(false); }}
                className="text-rose-500 hover:text-rose-500/80 font-bold px-1 cursor-pointer"
                title={tr('Cancelar', 'Cancel')}
              >
                ✕
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-blue-600 font-bold">{formatCop(appData.config.trm)}</span>
              <button onClick={() => setIsEditingTrm(true)} className="text-slate-400 hover:text-slate-900 text-[9px] hover:underline cursor-pointer">[✏️]</button>
            </div>
          )}
        </div>
      )}

      {isReady && appData && <QuickHourLog clientes={appData.clientes} servicios={appData.servicios} horas={appData.horas} onSave={handleSaveHoras} />}

      {isReady && appData && (
        <div className="hidden sm:flex items-center gap-2 bg-white px-3 py-2 rounded-2xl border border-slate-200 text-xs text-slate-600 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>{tr('CLIENTES', 'CLIENTS')}: <strong className="text-slate-900">{appData.clientes.filter(c => c.activo).length}</strong></span>
        </div>
      )}

      {lastSheetBackupLink && (
        <a
          href={lastSheetBackupLink}
          target="_blank"
          rel="noreferrer"
          className="bg-slate-100 hover:bg-slate-200 transition px-3 py-1.5 rounded border border-slate-200 text-xs font-mono text-slate-500 flex items-center gap-2"
        >
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <Database className="w-3.5 h-3.5 text-emerald-500" />
          <span className="hidden sm:inline">{tr('Respaldo en Sheets', 'Sheets backup')}</span>
        </a>
      )}
    </>
  );

  const periodBarNode = isReady && appData ? (
    <div className={`bg-white/90 border-b border-slate-200 py-3 text-xs ${isFerovaUiV2Enabled() ? 'ferova-v2-theme' : ''}`}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900" role="status">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
          <p className="leading-5"><strong>{tr('Ferova aprende contigo.', 'Ferova learns with you.')}</strong> {tr('Mientras más registres horas, clientes, servicios, tareas y movimientos financieros, más precisas serán sus estimaciones de tiempo, capacidad, rentabilidad y recomendaciones.', 'The more hours, clients, services, tasks and financial transactions you log, the more accurate its estimates of time, capacity, profitability and recommendations will be.')}</p>
        </div>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PeriodPicker period={period} onChange={setPeriod} />

        {metrics && (
          <div className="hidden items-center gap-4 text-[10px] font-mono tracking-wider text-slate-500 lg:flex">
            <div><span>{tr('FACTURACIÓN', 'BILLING')}:</span> <strong className="text-slate-900">{formatCop(metrics.totalVentas)}</strong></div>
            <div className="w-px h-3 bg-slate-200" />
            <div><span>{tr('NÓMINA RETIROS', 'PAYROLL & WITHDRAWALS')}:</span> <strong className="text-slate-900">{formatCop(metrics.salarioPropuesto)}</strong></div>
            <div className="w-px h-3 bg-slate-200" />
            <div>
              <span>{tr('NETO DISPONIBLE', 'NET AVAILABLE')}:</span>{' '}
              <strong style={{ color: metrics.utilidadNeta >= 0 ? '#a8c98a' : '#c97a61' }}>{formatCop(metrics.utilidadNeta)}</strong>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  ) : null;

  const aiSidebarNode = (
    <div className={isFerovaUiV2Enabled() ? 'ferova-v2-theme' : undefined}>
      <UpgradeModal currentPlan={plan} currentPeriodo={subscription.periodo} />
      <WhopCheckoutModal user={user} onActivated={() => { refreshAccess(); toastOk(tr('Plan activado. ¡Gracias!', 'Plan activated. Thank you!')); }} />
      <AISidebar user={user} collapsed={aiCollapsed} onToggle={() => setAiCollapsed((v) => !v)} width={aiWidth} onResize={setAiWidth} metrics={metrics} currentArea={NAVIGATION_SECTIONS.find((section) => section.items.some((item) => itemContains(item, activeTab)))?.label} />
    </div>
  );

  const footerNode = (
    <footer className="bg-white border-t border-slate-200 py-6 text-center text-[10px] font-mono text-slate-400 shrink-0 uppercase tracking-widest mt-12">
      Ferova One © 2026 • {tr('Finanzas, Growth CRM y asistente con datos reales', 'Finance, Growth CRM and an assistant with real data')} • <a href="/privacidad" className="underline hover:text-slate-700">{tr('Privacidad', 'Privacy')}</a> • <a href="/terminos" className="underline hover:text-slate-700">{tr('Términos', 'Terms')}</a>
    </footer>
  );

  // El selector de empresa vivía SÓLO en el encabezado antiguo: en la interfaz
  // nueva (AppShell + TopBar) no se renderizaba en ninguna parte, así que quien
  // tenía varias empresas no tenía forma de cambiar entre ellas.
  const workspaceSwitcherNode = workspace ? (
    <WorkspaceSwitcher options={workspace.options} active={workspace.active} onSelect={switchWorkspace} onOpenGroup={workspace.holdings.length ? () => navigateTo('holding') : undefined} />
  ) : null;

  const topBarNode = <TopBar userId={user.id} onOpenPalette={() => setPaletteOpen(true)} onNavigate={handleNavigate} user={user} extras={headerExtrasNode} workspaceSwitcher={workspaceSwitcherNode} onSignOut={handleSignOut} onOpenAssistant={() => setAiCollapsed(false)} showProfile={!isFerovaUiV2Enabled()} />;

  // Contenido del modulo activo: identico switch/Suspense para ambos shells,
  // asi el rediseno de layout nunca puede tocar la logica de que se renderiza.
  // La clase ferova-v2-theme (Fase 4/5) reskinea por CSS los modulos que
  // todavia no se migraron componente a componente -- ver src/index.css.
  const mainContent = (
    <div className={isFerovaUiV2Enabled() ? 'ferova-v2-theme' : undefined}>
      {!isFerovaUiV2Enabled() && topBarNode}
      {subscription.estado === 'trial' && subscription.trial_ends_at && (
        <TrialBanner
          userId={user.id}
          trialEndsAt={subscription.trial_ends_at}
          onManage={() => { openBillingPortal('overview').catch((e) => toastErr(errMsg(e))); }}
        />
      )}
      {sheetsLoading && (
        <div className="bg-blue-50 border-b border-blue-100 text-blue-700 py-2 text-center text-xs font-semibold flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {tr('Sincronizando tus datos…', 'Syncing your data…')}
        </div>
      )}

      {/* El Planner usa todo el ancho: con dos columnas (prioridades + agenda)
          el contenedor de 72rem dejaba los títulos de las tareas en dos letras. */}
      <div className={`${activeTab === 'planner' ? 'max-w-[1380px]' : 'max-w-6xl'} mx-auto px-0 sm:px-4 lg:px-6 py-4 sm:py-8`}>
        {errorMsg && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 flex gap-3 text-sm text-red-900">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1.5 w-full">
              <p className="font-semibold">{tr('Inconveniente de sincronización', 'Sync problem')}</p>
              <p className="text-red-700 leading-relaxed">{errorMsg}</p>
              <button onClick={() => user && bootstrapFinanceData(accountId)} className="underline text-red-900 font-semibold text-xs">{tr('Reintentar', 'Retry')}</button>
            </div>
          </div>
        )}

        {!isReady && !errorMsg && (
          <div className="space-y-4 animate-pulse" aria-busy="true" aria-label={tr('Cargando tu negocio', 'Loading your business')}>
            <div className="h-24 rounded-2xl border border-[var(--line)] bg-white" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl border border-[var(--line)] bg-slate-100" />)}
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="h-64 rounded-2xl border border-[var(--line)] bg-white lg:col-span-2" />
              <div className="h-64 rounded-2xl border border-[var(--line)] bg-white" />
            </div>
            <p className="sr-only">{tr('Cargando tu negocio…', 'Loading your business…')}</p>
          </div>
        )}

        {isReady && metrics && appData && (
          <Suspense fallback={<LoadingState label={tr('Cargando módulo…', 'Loading module…')} />}>
            {lockedActive && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-12">
                <Lock className="mx-auto h-8 w-8 text-blue-600" />
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{LOCKED_TABS[activeTab].nombre}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{tr('Este módulo no está incluido en tu plan actual. Puedes cambiar de plan para activarlo o volver al resumen.', 'This module is not included in your current plan. You can change plans to activate it or go back to the summary.')}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => requestEntitlement(LOCKED_TABS[activeTab].entitlement, LOCKED_TABS[activeTab].nombre)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">{tr('Ver planes', 'See plans')}</button>
                  <button type="button" onClick={() => setActiveTab('dashboard')} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tr('Volver al resumen', 'Back to summary')}</button>
                </div>
              </div>
            )}
            {!lockedActive && !KNOWN_TABS.has(activeTab) && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm text-slate-600">{tr('No encontramos esta sección.', 'We could not find this section.')}</p>
                <button type="button" onClick={() => setActiveTab('dashboard')} className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">{tr('Ir al resumen', 'Go to summary')}</button>
              </div>
            )}
            {!lockedActive && activeTab === 'planner' && <SmartPlanner />}
            {!lockedActive && activeTab === 'holding' && <HoldingOverview formatCop={formatCop} />}
            {!lockedActive && activeTab === 'kpisOperativos' && <OperatingKpiDashboard userId={accountId} data={appData} formatCop={formatCop} />}
            {!lockedActive && activeTab === 'reports' && effectiveUser && <ReportsView user={effectiveUser} />}
            {!lockedActive && activeTab === 'finCaja' && effectiveUser && <FinanceOperativa user={effectiveUser} appData={appData} formatCop={formatCop} tabs={['flujo', 'cuentas', 'metodos']} title={tr('Caja y bancos', 'Cash and banks')} description={tr('Flujo de caja, saldos por cuenta y métodos de pago.', 'Cash flow, balances per account and payment methods.')} />}
            {!lockedActive && activeTab === 'finCobrar' && effectiveUser && <FinanceOperativa user={effectiveUser} appData={appData} formatCop={formatCop} tabs={['cobrar', 'pagar', 'deudas']} title={tr('Cobrar y pagar', 'Receivables and payables')} description={tr('Lo que te deben, lo que debes y tus deudas.', 'What you are owed, what you owe and your debts.')} />}
            {!lockedActive && activeTab === 'finEstado' && effectiveUser && <FinanceOperativa user={effectiveUser} appData={appData} formatCop={formatCop} tabs={['estado', 'presupuesto']} title={tr('Estado y presupuesto', 'Statement and budget')} description={tr('Estado de resultados del período y presupuesto.', 'Income statement for the period and budget.')} />}
            {!lockedActive && activeTab === 'marketingRoi' && effectiveUser && <MarketingROI user={effectiveUser} ventas={appData.ventas} config={appData.config} formatCop={formatCop} />}
            {activeTab === 'dashboard' && (
              <Home
                data={appData}
                metrics={metrics}
                period={period}
                formatCop={formatCop}
                onNavigate={setActiveTab}
              />
            )}
            {activeTab === 'ventas' && (
              <VentasAdmin userId={accountId} period={period} ventas={appData.ventas} clientes={appData.clientes} servicios={appData.servicios} config={appData.config} onSaveVentas={handleSaveVentas} formatCop={formatCop} formatUsd={formatUsd} />
            )}
            {activeTab === 'horas' && (
              <HorasAdmin horas={appData.horas} clientes={appData.clientes} servicios={appData.servicios} ventas={appData.ventas} config={appData.config} metrics={metrics} period={period} onSaveHoras={handleSaveHoras} onSaveConfig={handleSaveConfig} formatCop={formatCop} />
            )}
            {activeTab === 'clientes' && (
              <ClientesAdmin clientes={appData.clientes} ventas={appData.ventas} horas={appData.horas} config={appData.config} onSaveClientes={handleSaveClientes} formatCop={formatCop} formatUsd={formatUsd} />
            )}
            {activeTab === 'proyectos' && (
              <ProyectosAdmin
                projectData={appData}
                onSaveClientes={handleSaveClientes}
              />
            )}
            {activeTab === 'pagosEgresos' && (
              <PagosEgresosAdmin period={period} pagosEgresos={appData.pagosEgresos || []} config={appData.config} onSavePagosEgresos={handleSavePagosEgresos} userId={accountId} />
            )}
            {activeTab === 'gastos' && (
              <GastosAdmin herramientas={appData.herramientas} otrosGastos={appData.otrosGastos} servicios={appData.servicios} clientes={appData.clientes} config={appData.config} fiscalProfile={fiscalProfile} onSaveHerramientas={handleSaveHerramientas} onSaveOtrosGastos={handleSaveOtrosGastos} onSaveConfig={handleSaveConfig} formatCop={formatCop} formatUsd={formatUsd} />
            )}
            {activeTab === 'equilibrioGlobal' && <EquilibrioGlobal metrics={metrics} formatCop={formatCop} />}
            {activeTab === 'equilibrioServicio' && (
              <EquilibrioServicio servicios={appData.servicios} herramientas={appData.herramientas} clientes={appData.clientes} ventas={appData.ventas} config={appData.config} period={period} formatCop={formatCop} />
            )}
            {!lockedActive && activeTab === 'iva' && <ImpuestosIva data={appData} metrics={metrics} formatCop={formatCop} />}
            {!lockedActive && activeTab === 'alertas' && <AlertasTributarias data={appData} fiscal={fiscalProfile} formatCop={formatCop} />}
            {activeTab === 'servicios' && (
              <ServiciosAdmin servicios={appData.servicios} ventas={appData.ventas} horas={appData.horas} config={appData.config} onSaveServicios={handleSaveServicios} formatCop={formatCop} />
            )}
            {activeTab === 'ajustes' && (
              <ConfigAdmin userId={accountId} businessProfile={businessProfile} onBusinessProfileUpdated={setBusinessProfile} config={appData.config} ventas={appData.ventas} clientes={appData.clientes} horas={appData.horas} servicios={appData.servicios} onSaveConfig={handleSaveConfig} onSaveClientes={handleSaveClientes} onSaveServicios={handleSaveServicios} formatCop={formatCop} />
            )}
            {activeTab === 'ventas-crm' && modules.crm_ventas && <CustomerCRM user={user} />}
            {activeTab === 'integraciones' && (
              <IntegracionesView
                hasGoogleToken={!!getAccessToken()}
                connectingGoogle={connectingGoogle}
                isTeam={isTeam}
                onConnectGoogle={handleConnectGoogle}
                onNavigate={handleNavigate}
              />
            )}
            {!lockedActive && activeTab === 'memoria' && <MemoriaPanel />}
            {trabajoOn && activeTab === 'trabajo' && <EncontrarTrabajo userId={user.id} email={user.email ?? ''} modo="perfil" />}
            {trabajoOn && activeTab === 'profesionales' && <EncontrarTrabajo userId={user.id} email={user.email ?? ''} modo="buscar" />}
            {activeTab === 'plan' && <PlanSettings user={user} plan={plan} subscription={subscription} isTeam={isTeam} onChanged={() => refreshAccess()} />}
            {modules.crm_ventas && activeTab.startsWith('crm-') && (
              // Las pestañas de crecimiento (Pipeline, Citas, LinkedIn+Reddit,
              // Bot WhatsApp, Reseñas) son del módulo del cliente: cada cuenta
              // opera sobre sus propias filas vía RLS. Antes estaban atadas a
              // isTeam y quedaban en blanco para clientes de pago con el módulo.
              <AdminCRM user={user} embedded tab={activeTab.replace('crm-', '') as CRMTab} onTabChange={(t) => setActiveTab(`crm-${t}`)} />
            )}
          </Suspense>
        )}
      </div>
    </div>
  );

  const overlaysNode = (
    <>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={handleNavigate}
        isTeam={isTeam}
        hasFinance={!!modules.financiero}
        onOpenAI={() => setAiCollapsed(false)}
        onOpenNotifications={() => handleNavigate('dashboard')}
        searchEntries={appData ? [
          ...appData.clientes.map((cliente) => ({ id: `cliente-${cliente.id}`, label: cliente.nombre, hint: tr('Cliente', 'Client'), tab: 'clientes', keywords: `${cliente.tipo} ${cliente.activo ? 'activo active' : 'inactivo inactive'}` })),
          ...appData.servicios.map((servicio) => ({ id: `servicio-${servicio.id}`, label: servicio.nombre, hint: tr('Servicio', 'Service'), tab: 'servicios', keywords: servicio.descripcion || '' })),
        ] : []}
      />
      <ProductTour userId={user.id} modules={modules} onNavigate={handleNavigate} />
      <UpgradeNudge
        userId={user.id}
        plan={plan}
        isTeam={isTeam}
        enPrueba={subscription.estado === 'trial'}
        activeTab={activeTab}
        usage={{ clientesActivos: appData ? appData.clientes.filter((cliente) => cliente.activo).length : 0, limiteClientes: getLimits(plan, isTeam).proyectos_activos }}
      />
    </>
  );

  // Rediseno Ferova One v2 (docs/DESIGN_SYSTEM_V2.md, Fase 2): mismo
  // activeTab/modules/handlers de arriba, solo cambia el layout que los
  // envuelve. Apagado por defecto via VITE_FEROVA_UI_V2.
  if (isFerovaUiV2Enabled()) {
    return (
      <>
        <AppShell
          sections={visibleNavigationSections}
          activeSectionId={activeSectionId}
          activeTab={activeTab}
          onNavigateTab={navigateTo}
          user={user}
          onSignOut={handleSignOut}
          headerExtras={headerExtrasNode}
          topBar={topBarNode}
          periodBar={periodBarNode}
          aiSidebar={aiSidebarNode}
          footer={footerNode}
          mobileMenuOpen={isMobileMenuOpen}
          onToggleMobileMenu={() => setIsMobileMenuOpen((v) => !v)}
          onCloseMobileMenu={() => setIsMobileMenuOpen(false)}
        >
          {mainContent}
        </AppShell>
        {/* Sin botón en la cabecera: se abre desde "Ayuda" de la barra lateral. */}
        <FeedbackWidget user={user} showTrigger={false} />
        {overlaysNode}
      </>
    );
  }

  return (
    <div className="ferova-light-theme min-h-screen bg-slate-50 flex flex-col text-slate-800 font-sans">

      {/* 1. Header component */}
      <header className="sticky top-0 bg-white/90 backdrop-blur-xl border-b border-slate-200 relative z-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">

          <div className="flex min-w-0 items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-sm font-bold uppercase">
              F
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="max-w-36 truncate text-base font-bold font-display tracking-tight text-slate-900 sm:max-w-64">Ferova One</h1>
                <span className="hidden text-[10px] bg-blue-50 border border-blue-100 font-medium text-blue-700 px-2 py-0.5 rounded-full sm:inline">
                  {tr('Finanzas + Growth', 'Finance + Growth')}
                </span>
              </div>
              <span className="hidden text-xs text-slate-500 mt-0.5 sm:block">
                {tr('Tu sistema operativo de negocio', 'Your business operating system')}
              </span>
            </div>

            {workspace && (
              <WorkspaceSwitcher
                options={workspace.options}
                active={workspace.active}
                onSelect={switchWorkspace}
              />
            )}
          </div>

          <div className="flex items-center gap-4">
            {headerExtrasNode}
            <FeedbackWidget user={user} />

              <div className="flex items-center gap-2.5 bg-white p-1.5 pr-3.5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="w-7 h-7 bg-blue-50 rounded-xl border border-blue-100 flex items-center justify-center">
                <UserIcon className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <button type="button" onClick={openBilling} className="text-xs text-blue-700" aria-label={tr('Administrar mi suscripción', 'Manage my subscription')}>{tr('Mi suscripción', 'My subscription')}</button>
              <div className="hidden md:block text-left text-[10px] leading-tight">
                <span className="font-semibold text-slate-900 block">{(user.user_metadata as any)?.full_name || (user.user_metadata as any)?.name || 'Mafe'}</span>
                <span className="text-slate-400 block font-mono text-[9px] max-w-40 truncate">{user.email}</span>
              </div>

              <button
                onClick={handleSignOut}
                className="bg-slate-50/60 p-1.5 rounded border border-slate-200 text-slate-400 hover:text-rose-500 cursor-pointer transition ml-1"
                title={tr('Cerrar sesión', 'Sign out')}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mobile menu trigger */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden bg-white border border-slate-200 p-2 rounded text-slate-500"
              aria-label={isMobileMenuOpen ? tr('Cerrar menú', 'Close menu') : tr('Abrir menú', 'Open menu')}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

          </div>

        </div>
      </header>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm lg:hidden" onClick={() => setIsMobileMenuOpen(false)}>
          <aside className="h-full w-[min(88vw,360px)] overflow-y-auto bg-white p-4 shadow-2xl" onClick={(event) => event.stopPropagation()} aria-label={tr('Navegación móvil', 'Mobile navigation')}>
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Ferova One</p>
                <p className="max-w-48 truncate text-xs text-slate-500">{businessProfile?.nombre_negocio || tr('Tu negocio', 'Your business')} · {tr('Menú', 'Menu')}</p>
              </div>
              <button onClick={() => setIsMobileMenuOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600" aria-label={tr('Cerrar menú', 'Close menu')}><X className="h-5 w-5" /></button>
            </div>
            <nav className="space-y-3">
              {visibleNavigationSections.map((section) => {
                const Icon = section.icon;
                const isActive = section.id === activeSectionId;
                return (
                  <section key={section.id} className="rounded-2xl border border-slate-100 p-2">
                    <button onClick={() => navigateTo(section.items[0].id)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold ${isActive ? 'bg-slate-950 text-white' : 'text-slate-700 hover:bg-slate-50'}`}>
                      <Icon className="h-4 w-4" /> {section.label}
                    </button>
                    {isActive && <div className="space-y-1 pt-2">{section.items.map((item, index) => (
                      <React.Fragment key={item.id}>
                        {item.group && section.items.findIndex((candidate) => candidate.group === item.group) === index && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 first:pt-1">{item.group}</p>}
                        <button onClick={() => navigateTo(item.id)} className={`min-h-11 w-full rounded-xl px-3 py-2 text-left ${itemContains(item, activeTab) ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
                          <span className="block text-xs font-semibold">{item.label}</span>
                          <span className="block text-[11px] opacity-70">{item.hint}</span>
                        </button>
                      </React.Fragment>
                    ))}</div>}
                  </section>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Sync Banner */}
      {sheetsLoading && (
        <div className="bg-blue-50 border-b border-blue-100 text-blue-700 py-2 text-center text-xs font-semibold flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>{tr('Sincronizando tus datos…', 'Syncing your data…')}</span>
        </div>
      )}

      {/* 2. Global Period Selection Rail */}
      {periodBarNode}

      {/* 3. Main layout tabs container */}
       <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">

        {/* Top-level navigation: every existing page lives inside one of five sections. */}
        <aside className="hidden shrink-0 lg:block lg:w-72">
          <nav className="space-y-2 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/30">
            {visibleNavigationSections.map((section) => {
              const Icon = section.icon;
              const isActive = section.id === activeSectionId;
              return (
                <div key={section.id} className="rounded-2xl">
                  <button onClick={() => navigateTo(section.items[0].id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${isActive ? 'bg-slate-950 text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'}`}>
                    <Icon className="h-4 w-4" />
                    {section.label}
                  </button>
                  {isActive && (
                    <div className="space-y-1 px-2 pb-2 pt-2">
                      {section.items.map((item, index) => (
                        <React.Fragment key={item.id}>
                          {item.group && section.items.findIndex((candidate) => candidate.group === item.group) === index && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 first:pt-1">{item.group}</p>}
                          <button onClick={() => navigateTo(item.id)} className={`w-full rounded-lg px-3 py-2 text-left transition ${itemContains(item, activeTab) ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}>
                            <span className="block text-xs font-semibold">{item.label}</span>
                            <span className="block pt-0.5 text-[11px] font-normal opacity-70">{item.hint}</span>
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        {mainContent}
      </main>

        {aiSidebarNode}

      </div>

      {/* 4. Footer */}
      {footerNode}

      {overlaysNode}
    </div>
  );
}


