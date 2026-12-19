import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, HelpCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { BusinessProfile } from '../lib/businessProfileService';
import { upsertBusinessProfile } from '../lib/businessProfileService';
import { PLAN_RANK, type ModuleFlags, type PlanId } from '../lib/planService';
import { useLocale, useTr } from '../i18n/locale';
import { localizedFreePlan, localizedPlans } from '../i18n/plans';
import { requestUpgrade } from '../lib/planGate';
import { upsertBudgetLine } from '../lib/budgetService';
import type { AppData, Cliente, Config, Herramienta, OtroGasto, Servicio } from '../types';
import { convertToCop } from '../lib/calculations';
import { useToast, errMsg } from './ui/toast';

// Onboarding en 5 pasos, en el orden que reduce carga: identidad → oferta →
// clientes (opcional) → costos fijos → metas y presupuesto inicial.
//   1. Empresa: identidad y contexto para la IA.
//   2. Servicios: la oferta (varios, "agregar otro").
//   3. Clientes: pregunta explícita; quien empieza de cero pasa sin fricción.
//   4. Costos fijos: con el costo de los servicios ya se calcula el equilibrio.
//   5. Metas + presupuesto: sueldo deseado y cuota de ventas; con el
//      interruptor activo se siembra el presupuesto del mes en curso
//      (finance_budget_monthly) con los costos del paso 4 y el sueldo.
// Lo que se agrega se guarda al momento (no se pierde si se cierra la pestaña).

interface Props {
  user: User;
  plan: PlanId;
  modules: ModuleFlags;
  profile: BusinessProfile | null;
  appData: AppData;
  onSaveClientes: (updated: Cliente[]) => Promise<void>;
  onSaveServicios: (updated: Servicio[]) => Promise<void>;
  onSaveConfig: (updated: Partial<Config>) => Promise<void>;
  onSaveOtrosGastos: (updated: OtroGasto[]) => Promise<void>;
  onSaveHerramientas: (updated: Herramienta[]) => Promise<void>;
  onDone: (profile: BusinessProfile) => void;
}

const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

const planNames: Record<string, [string, string]> = {
  free: ['Gratis', 'Free'], medio: ['Medio', 'Medio'], pro: ['Pro', 'Pro'], basico: ['Básico', 'Basic'], intermedio: ['Intermedio', 'Intermediate'], full: ['Full', 'Full'],
  projects: ['Proyectos', 'Projects'], finance: ['Finanzas', 'Finance'], financiero: ['Finanzas', 'Finance'], planner: ['Planner', 'Planner'], crm: ['Ventas', 'Sales'], crm_ventas: ['Ventas', 'Sales'], completo: ['Todo incluido', 'All included'], custom: ['Personalizado', 'Custom'],
};

const INDUSTRIAS = ['Marketing digital', 'Desarrollo de software', 'Ecommerce', 'Consultoría', 'Diseño / Creativo', 'Educación', 'Salud', 'Inmobiliaria'];
const TIPOS_NEGOCIO = ['Freelance / independiente', 'Agencia', 'Consultoría', 'SaaS', 'Ecommerce', 'Servicios profesionales'];
const EQUIPOS = ['Solo yo', '2–5 personas', '6–20 personas', 'Más de 20'];
const COSTOS_SUGERIDOS = ['Herramientas / software', 'Arriendo', 'Contador', 'Internet y celular', 'Suscripciones', 'Colaborador'];

// Valores guardados en el perfil (español); sólo se traduce lo que se muestra.
const OPCION_EN: Record<string, string> = {
  'Marketing digital': 'Digital marketing', 'Desarrollo de software': 'Software development', 'Ecommerce': 'Ecommerce', 'Consultoría': 'Consulting',
  'Diseño / Creativo': 'Design / Creative', 'Educación': 'Education', 'Salud': 'Health', 'Inmobiliaria': 'Real estate',
  'Freelance / independiente': 'Freelance / independent', 'Agencia': 'Agency', 'SaaS': 'SaaS', 'Servicios profesionales': 'Professional services',
  'Solo yo': 'Just me', '2–5 personas': '2–5 people', '6–20 personas': '6–20 people', 'Más de 20': 'More than 20',
  'Herramientas / software': 'Tools / software', 'Arriendo': 'Rent', 'Contador': 'Accountant', 'Internet y celular': 'Internet and phone', 'Suscripciones': 'Subscriptions', 'Colaborador': 'Contractor',
  Nacional: 'Domestic', Internacional: 'International',
};
const opcionLabel = (value: string, locale: 'es' | 'en') => (locale === 'en' ? OPCION_EN[value] ?? value : value);

const getSteps = (tr: ReturnType<typeof useTr>) => [tr('Tu empresa', 'Your company'), tr('Tus servicios', 'Your services'), tr('Clientes', 'Clients'), tr('Costos fijos', 'Fixed costs'), tr('Metas y presupuesto', 'Goals and budget')];

const fmt = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 0 });
const periodoActual = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/**
 * Qué trae el plan con el que entra la persona y, en una línea, qué suma el
 * siguiente. Sin presión: el enlace abre el modal de planes, que se cierra
 * y deja seguir el onboarding.
 */
function PlanIncludes({ plan }: { plan: PlanId }) {
  const tr = useTr();
  const locale = useLocale();
  const [medio] = localizedPlans(locale);
  const FREE_PLAN_SUMMARY = localizedFreePlan(locale);
  const nivel = PLAN_RANK[plan] ?? 3;
  if (nivel >= 3) return null;
  const actual = nivel === 0 ? FREE_PLAN_SUMMARY.incluye : medio.incluye;
  const siguiente = nivel === 0
    ? { plan: 'medio' as const, texto: tr('Con Medio sumas caja y bancos, cobros, impuestos (IVA y DIAN), presupuesto y Google.', 'With Medio you add cash and banks, collections, taxes (VAT (IVA) and DIAN), budget and Google.') }
    : { plan: 'pro' as const, texto: tr('Con Pro sumas CRM, WhatsApp, reportes CEO y varias empresas. Pro trae 7 días de prueba.', 'With Pro you add CRM, WhatsApp, CEO reports and multiple companies. Pro includes a 7-day trial.') };
  return (
    <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs leading-5 text-slate-300">
      <p className="font-semibold text-white">{tr('Tu plan incluye', 'Your plan includes')}</p>
      <ul className="mt-2 space-y-1">
        {actual.slice(0, 4).map((item) => <li key={item} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" /> {item}</li>)}
      </ul>
      <p className="mt-3 text-slate-400">{siguiente.texto}</p>
      <button type="button" onClick={() => requestUpgrade({ motivo: tr('Comparar planes', 'Compare plans'), planSugerido: siguiente.plan })} className="mt-2 font-semibold text-blue-300 hover:text-blue-200">{tr('Comparar planes', 'Compare plans')}</button>
      {nivel === 0 && <p className="mt-1 text-[11px] text-slate-500">{tr('Puedes seguir gratis: nada de lo que cargues se pierde si cambias después.', 'You can stay free: nothing you load is lost if you switch later.')}</p>}
    </div>
  );
}

/** Pequeña ayuda expandible: "¿qué es esto y para qué sirve?", sin saturar el formulario. */
function HelpNote({ children }: { children: React.ReactNode }) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1">
      <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800">
        <HelpCircle className="h-3 w-3" /> {open ? tr('Ocultar explicación', 'Hide explanation') : tr('¿Qué es esto?', 'What is this?')}
      </button>
      {open && <p className="mt-1 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-5 text-blue-800">{children}</p>}
    </div>
  );
}

/** Opciones rápidas para elegir con un clic, más un campo libre por si ninguna encaja. */
function ChipPicker({ label, help, options, value, onChange, required }: { label: string; help: React.ReactNode; options: string[]; value: string; onChange: (v: string) => void; required?: boolean }) {
  const tr = useTr();
  const locale = useLocale();
  const isCustom = value !== '' && !options.includes(value);
  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}{required && <span className="text-red-500"> *</span>}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button key={opt} type="button" onClick={() => onChange(opt)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${value === opt ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {opcionLabel(opt, locale)}
          </button>
        ))}
      </div>
      <input className={`${inputClass} mt-2`} placeholder={tr('Otro (escribe el tuyo)', 'Other (write your own)')} value={isCustom ? value : ''} onChange={(e) => onChange(e.target.value)} />
      <HelpNote>{help}</HelpNote>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{children}</button>;
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700">{children}</span>;
}

function Added({ children }: { children: React.ReactNode }) {
  return <li className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"><span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> {children}</span></li>;
}

export default function PlanOnboarding({ user, plan, modules, profile, appData, onSaveClientes, onSaveServicios, onSaveConfig, onSaveOtrosGastos, onSaveHerramientas, onDone }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const STEPS = getSteps(tr);
  const { success: toastOk, error: toastErr } = useToast();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nombre_negocio: profile?.nombre_negocio || '',
    industria: profile?.industria || '',
    tipo_negocio: profile?.tipo_negocio || '',
    tamano_equipo: profile?.tamano_equipo || '',
    ciudad: profile?.ciudad || '',
    telefono_contacto: profile?.telefono_contacto || '',
  });

  // Paso 2 · servicios (varios)
  const [servicios, setServicios] = useState<Servicio[]>(appData.servicios);
  const [srv, setSrv] = useState({ nombre: '', precio: '', costo: '', horas: '' });
  const [savingSrv, setSavingSrv] = useState(false);

  // Paso 3 · clientes (opcional)
  const [tieneClientes, setTieneClientes] = useState<boolean | null>(appData.clientes.length ? true : null);
  const [clientes, setClientes] = useState<Cliente[]>(appData.clientes);
  const [cli, setCli] = useState<{ nombre: string; tipo: 'Nacional' | 'Internacional'; objetivo: string }>({ nombre: '', tipo: 'Nacional', objetivo: '' });
  const [savingCli, setSavingCli] = useState(false);

  // Paso 4 · costos fijos (varios)
  // Un costo con alcance "por cliente" o ligado a servicios se guarda como
  // Herramienta (así el motor lo prorratea por cliente y por servicio); el
  // resto va a OtroGasto. Aquí se muestran juntos como una sola lista.
  const [costos, setCostos] = useState<OtroGasto[]>(appData.otrosGastos);
  const [herramientas, setHerramientas] = useState<Herramienta[]>(appData.herramientas);
  const [costo, setCosto] = useState<{ nombre: string; monto: string; moneda: 'COP' | 'USD'; alcance: 'global' | 'porCliente'; servicios: string[] }>({ nombre: '', monto: '', moneda: 'COP', alcance: 'global', servicios: [] });
  const [savingCosto, setSavingCosto] = useState(false);

  // Paso 5 · metas + presupuesto
  const [salario, setSalario] = useState(String(appData.config.salario_propuesto || ''));
  const [metaVentas, setMetaVentas] = useState(String(appData.config.meta_ventas_mensual || ''));
  const [crearPresupuesto, setCrearPresupuesto] = useState(true);

  const identityValid = !!(form.nombre_negocio.trim() && form.industria.trim() && form.tipo_negocio.trim() && form.tamano_equipo.trim());
  const lastStep = STEPS.length - 1;
  const trm = appData.config.trm || 4000;
  const clientesActivos = Math.max(1, clientes.filter((c) => c.activo !== false).length);
  const costoMensualCop = (h: Herramienta) => convertToCop(h.monto, h.moneda, trm) * (h.tipo_cobro === 'porCliente' ? clientesActivos : 1);
  const totalCostos = costos.reduce((sum, c) => sum + convertToCop(c.monto, c.moneda, trm), 0) + herramientas.reduce((sum, h) => sum + costoMensualCop(h), 0);
  const totalItems = costos.length + herramientas.length;

  const addServicio = async () => {
    if (!srv.nombre.trim()) return;
    setSavingSrv(true);
    try {
      const nuevo: Servicio = {
        id: `srv_${Date.now().toString().slice(-6)}`,
        nombre: srv.nombre.trim(),
        tipo: 'servicio',
        costo_unitario: Number(srv.costo) || 0,
        costo_entrega_estimado: Number(srv.costo) || null,
        precio_habitual: Number(srv.precio) || null,
        precio_habitual_moneda: 'COP',
        descripcion: srv.horas ? `Entrega estimada: ${srv.horas} h` : undefined,
      };
      const lista = [...servicios, nuevo];
      await onSaveServicios(lista);
      setServicios(lista);
      setSrv({ nombre: '', precio: '', costo: '', horas: '' });
      toastOk(tr(`Servicio "${nuevo.nombre}" creado.`, `Service "${nuevo.nombre}" created.`));
    } catch (err: any) {
      toastErr(tr(`No se pudo guardar el servicio: ${errMsg(err)}`, `Could not save the service: ${errMsg(err)}`));
    } finally {
      setSavingSrv(false);
    }
  };

  const addCliente = async () => {
    if (!cli.nombre.trim()) return;
    setSavingCli(true);
    try {
      const nuevo: Cliente = {
        id: `cli_${Date.now().toString().slice(-6)}`,
        nombre: cli.nombre.trim(),
        tipo: cli.tipo,
        declarante: cli.tipo === 'Nacional',
        activo: true,
        fecha_creacion: new Date().toISOString().slice(0, 10),
        objetivos: cli.objetivo.trim() || undefined,
      };
      const lista = [...clientes, nuevo];
      await onSaveClientes(lista);
      setClientes(lista);
      setCli({ nombre: '', tipo: 'Nacional', objetivo: '' });
      toastOk(tr(`Cliente "${nuevo.nombre}" creado.`, `Client "${nuevo.nombre}" created.`));
    } catch (err: any) {
      // El tope de clientes del plan (planGate) también cae aquí con su mensaje.
      toastErr(tr(`No se pudo guardar el cliente: ${errMsg(err)}`, `Could not save the client: ${errMsg(err)}`));
    } finally {
      setSavingCli(false);
    }
  };

  const addCosto = async () => {
    if (!costo.nombre.trim() || !costo.monto.trim()) return;
    setSavingCosto(true);
    try {
      const monto = Number(costo.monto) || 0;
      const suffix = Date.now().toString().slice(-6);
      if (costo.alcance === 'porCliente' || costo.servicios.length > 0) {
        const nueva: Herramienta = { id: `tool_${suffix}`, nombre: costo.nombre.trim(), monto, moneda: costo.moneda, tipo_cobro: costo.alcance, servicios_ids: costo.servicios.join(','), notas: 'Creado en el onboarding' };
        const lista = [...herramientas, nueva];
        await onSaveHerramientas(lista);
        setHerramientas(lista);
      } else {
        const nuevo: OtroGasto = { id: `gasto_${suffix}`, nombre: costo.nombre.trim(), monto, moneda: costo.moneda, categoria: 'Operativo' };
        const lista = [...costos, nuevo];
        await onSaveOtrosGastos(lista);
        setCostos(lista);
      }
      setCosto({ nombre: '', monto: '', moneda: costo.moneda, alcance: 'global', servicios: [] });
    } catch (err: any) {
      toastErr(tr(`No se pudo guardar el costo: ${errMsg(err)}`, `Could not save the cost: ${errMsg(err)}`));
    } finally {
      setSavingCosto(false);
    }
  };

  const removeCosto = async (id: string) => {
    try {
      if (herramientas.some((h) => h.id === id)) {
        const lista = herramientas.filter((h) => h.id !== id);
        await onSaveHerramientas(lista); setHerramientas(lista);
      } else {
        const lista = costos.filter((c) => c.id !== id);
        await onSaveOtrosGastos(lista); setCostos(lista);
      }
    } catch (err: any) { toastErr(errMsg(err)); }
  };

  const toggleServicioCosto = (id: string) => setCosto((c) => ({ ...c, servicios: c.servicios.includes(id) ? c.servicios.filter((x) => x !== id) : [...c.servicios, id] }));
  const nombreServicio = (id: string) => servicios.find((s) => s.id === id)?.nombre || id;

  /** Presupuesto del mes en curso: una línea por costo fijo + sueldo propio. */
  const sembrarPresupuesto = async () => {
    const periodo = periodoActual();
    const lineas = new Map<string, number>();
    for (const c of costos) lineas.set(c.nombre, (lineas.get(c.nombre) || 0) + convertToCop(c.monto, c.moneda, trm));
    for (const h of herramientas) lineas.set(h.nombre, (lineas.get(h.nombre) || 0) + costoMensualCop(h));
    const sueldo = Number(salario) || 0;
    if (sueldo > 0) lineas.set('Sueldo propio', sueldo);
    let n = 0;
    for (const [categoria, monto] of lineas) {
      await upsertBudgetLine(user.id, { periodo, categoria, monto_presupuestado: Math.round(monto), moneda: 'COP', origen: 'auto', notas: 'Creado en el onboarding' });
      n += 1;
    }
    return n;
  };

  const finish = async () => {
    if (!identityValid) return;
    setSaving(true);
    try {
      if (modules.finance && (salario.trim() || metaVentas.trim())) {
        await onSaveConfig({ salario_propuesto: Number(salario) || 0, meta_ventas_mensual: Number(metaVentas) || 0 });
      }
      let lineas = 0;
      if (modules.finance_advanced && crearPresupuesto) {
        try { lineas = await sembrarPresupuesto(); }
        catch (err: any) { toastErr(tr(`El presupuesto no se pudo crear: ${errMsg(err)}. Puedes hacerlo luego en Finanzas operativas.`, `The budget could not be created: ${errMsg(err)}. You can do it later in Operating finance.`)); }
      }
      const saved = await upsertBusinessProfile(user.id, { ...form, onboarding_completado: true });
      localStorage.removeItem(`ferova.product-tour.${user.id}`);
      if (lineas) toastOk(tr(`Presupuesto de ${periodoActual()} creado con ${lineas} línea(s).`, `Budget for ${periodoActual()} created with ${lineas} line(s).`));
      onDone(saved);
    } catch (error: any) {
      toastErr(tr(`No pudimos guardar la configuración: ${error?.message || error}`, `We could not save your setup: ${error?.message || error}`));
    } finally {
      setSaving(false);
    }
  };

  const canContinue = step === 0 ? identityValid : step === 2 ? tieneClientes !== null : true;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">
        <div className="grid lg:grid-cols-[300px_1fr]">
          <aside className="bg-slate-950 p-6 text-white sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600"><Sparkles className="h-5 w-5" /></div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-blue-300">Ferova One</p>
            <h1 className="mt-2 text-2xl font-bold">{tr('Cinco pasos y tus números quedan vivos', 'Five steps and your numbers come alive')}</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">{tr('Plan', 'Plan')} {planNames[plan] ? tr(...planNames[plan]) : plan}. {tr('Lo que agregues se guarda al momento; los pasos 2 a 4 puedes completarlos después.', 'Whatever you add is saved right away; you can complete steps 2 to 4 later.')}</p>
            <ol className="mt-8 space-y-4 text-sm">
              {STEPS.map((label, index) => <li key={label} className={`flex items-center gap-3 ${step >= index ? 'text-white' : 'text-slate-500'}`}>{step > index ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <Circle className="h-5 w-5" />} <span><span className="mr-1 text-slate-500">{index + 1}.</span>{label}</span></li>)}
            </ol>
            <PlanIncludes plan={plan} />
          </aside>
          <section className="p-5 sm:p-8 lg:p-10">
            {step === 0 && <div>
              <h2 className="text-xl font-bold">{tr('Tu empresa', 'Your company')}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr('Le da identidad a la app desde el primer minuto y le da contexto al asistente. Son datos tuyos, no adivinados.', 'It gives the app your identity from the first minute and gives the assistant context. This is your data, not guesses.')}</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{tr('Nombre comercial', 'Business name')}<span className="text-red-500"> *</span></span><input className={inputClass} value={form.nombre_negocio} onChange={(e) => setForm({ ...form, nombre_negocio: e.target.value })} /></label>
                  <HelpNote>{tr('El nombre con el que te conocen tus clientes. Aparece en reportes y en la cabecera de la app.', 'The name your clients know you by. It appears in reports and in the app header.')}</HelpNote>
                </div>
                <ChipPicker label={tr('Industria o sector', 'Industry or sector')} required value={form.industria} onChange={(v) => setForm({ ...form, industria: v })} options={INDUSTRIAS} help={tr('A qué te dedicas. La IA lo usa para dar contexto más preciso en sugerencias y respuestas.', 'What you do. The AI uses it to give more precise context in suggestions and answers.')} />
                <ChipPicker label={tr('Modelo de negocio', 'Business model')} required value={form.tipo_negocio} onChange={(v) => setForm({ ...form, tipo_negocio: v })} options={TIPOS_NEGOCIO} help={tr('Freelance, agencia, consultoría… Ajusta cómo se calculan métricas como el equilibrio por servicio.', 'Freelance, agency, consulting… It adjusts how metrics such as break-even per service are calculated.')} />
                <ChipPicker label={tr('Tamaño del equipo', 'Team size')} required value={form.tamano_equipo} onChange={(v) => setForm({ ...form, tamano_equipo: v })} options={EQUIPOS} help={tr('Cuántas personas trabajan contigo. Solo informativo por ahora.', 'How many people work with you. Informational only for now.')} />
                <div><label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{tr('Ciudad', 'City')}</span><input className={inputClass} value={form.ciudad} onChange={(e) => setForm({ ...form, ciudad: e.target.value })} /></label></div>
                <div><label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{tr('Teléfono de contacto', 'Contact phone')}</span><input className={inputClass} value={form.telefono_contacto} onChange={(e) => setForm({ ...form, telefono_contacto: e.target.value })} /></label></div>
              </div>
            </div>}

            {step === 1 && <div>
              <h2 className="text-xl font-bold">{tr('Tus servicios', 'Your services')}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr('Lo que vendes. Empieza por tu servicio estrella; puedes agregar los demás ahora o después.', 'What you sell. Start with your star service; you can add the rest now or later.')}</p>
              <HelpNote>{tr('El precio es lo que cobras hoy por una unidad (un mes, un proyecto). El costo es lo que te cuesta entregarla (tu tiempo, insumos, herramientas). Con los dos, Ferova One calcula el margen real por servicio.', 'The price is what you charge today for one unit (a month, a project). The cost is what it costs you to deliver it (your time, supplies, tools). With both, Ferova One calculates the real margin per service.')}</HelpNote>
              {servicios.length > 0 && <ul className="mt-4 space-y-1.5">{servicios.map((s) => <Added key={s.id}>{s.nombre}{s.precio_habitual ? ` · ${tr('precio', 'price')} ${fmt(s.precio_habitual)}` : ''}{s.costo_unitario ? ` · ${tr('costo', 'cost')} ${fmt(s.costo_unitario)}` : ''}</Added>)}</ul>}
              <div className="mt-4 grid gap-2.5 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                <input className={`${inputClass} sm:col-span-2`} placeholder={tr('Nombre del servicio (ej. SEO mensual, Desarrollo web)', 'Service name (e.g. Monthly SEO, Web development)')} value={srv.nombre} onChange={(e) => setSrv({ ...srv, nombre: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder={tr('Precio sugerido (COP)', 'Suggested price (COP)')} value={srv.precio} onChange={(e) => setSrv({ ...srv, precio: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder={tr('Costo de entregarlo (COP)', 'Cost to deliver it (COP)')} value={srv.costo} onChange={(e) => setSrv({ ...srv, costo: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder={tr('Horas estimadas por entrega (opcional)', 'Estimated hours per delivery (optional)')} value={srv.horas} onChange={(e) => setSrv({ ...srv, horas: e.target.value })} />
                <button type="button" onClick={addServicio} disabled={!srv.nombre.trim() || savingSrv} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> {savingSrv ? tr('Guardando…', 'Saving…') : servicios.length ? tr('Agregar otro servicio', 'Add another service') : tr('Agregar servicio', 'Add service')}</button>
              </div>
            </div>}

            {step === 2 && <div>
              <h2 className="text-xl font-bold">{tr('¿Ya tienes clientes activos?', 'Do you already have active clients?')}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr('Si los cargas ahora, tus horas y ventas quedan asociadas desde el primer día. Si empiezas de cero, sigue sin trabas.', 'If you load them now, your hours and sales are linked from day one. If you are starting from zero, keep going, no obstacles.')}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={() => setTieneClientes(true)} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${tieneClientes === true ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{tr('Sí, los cargo ahora', 'Yes, I will add them now')}</button>
                <button type="button" onClick={() => { setTieneClientes(false); setStep(3); }} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${tieneClientes === false ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{tr('Aún no tengo clientes / lo haré después', 'I have no clients yet / I will do it later')}</button>
              </div>
              {tieneClientes && <>
                {clientes.length > 0 && <ul className="mt-4 space-y-1.5">{clientes.map((c) => <Added key={c.id}>{c.nombre} · {opcionLabel(c.tipo, locale)}</Added>)}</ul>}
                <div className="mt-4 grid gap-2.5 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                  <input className={`${inputClass} sm:col-span-2`} placeholder={tr('Nombre del cliente', 'Client name')} value={cli.nombre} onChange={(e) => setCli({ ...cli, nombre: e.target.value })} />
                  <div className="flex gap-2">
                    {(['Nacional', 'Internacional'] as const).map((t) => <button key={t} type="button" onClick={() => setCli({ ...cli, tipo: t })} className={`flex-1 rounded-lg border px-2 py-2 text-xs font-semibold ${cli.tipo === t ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}>{opcionLabel(t, locale)}</button>)}
                  </div>
                  <input className={inputClass} placeholder={tr('Objetivo principal (opcional)', 'Main goal (optional)')} value={cli.objetivo} onChange={(e) => setCli({ ...cli, objetivo: e.target.value })} />
                  <button type="button" onClick={addCliente} disabled={!cli.nombre.trim() || savingCli} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:col-span-2"><Plus className="h-3.5 w-3.5" /> {savingCli ? tr('Guardando…', 'Saving…') : clientes.length ? tr('Agregar otro cliente', 'Add another client') : tr('Agregar cliente', 'Add client')}</button>
                </div>
                <HelpNote>{tr('Nacional / Internacional decide si por defecto se marca como declarante de IVA. "Objetivo" es la meta del proyecto con ese cliente (ej. "duplicar tráfico orgánico en 3 meses").', 'Domestic / International decides whether the client is marked by default as a VAT (IVA) filer. "Goal" is the project goal with that client (e.g. "double organic traffic in 3 months").')}</HelpNote>
              </>}
            </div>}

            {step === 3 && <div>
              <h2 className="text-xl font-bold">{tr('Costos fijos', 'Fixed costs')}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr('Lo que pagas cada mes sin importar cuánto vendas. Con esto y el costo de tus servicios ya sale tu punto de equilibrio real.', 'What you pay every month no matter how much you sell. With this and the cost of your services, your real break-even point is ready.')}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {COSTOS_SUGERIDOS.map((n) => <button key={n} type="button" onClick={() => setCosto({ ...costo, nombre: n })} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:bg-slate-50">{opcionLabel(n, locale)}</button>)}
              </div>
              {totalItems > 0 && (
                <ul className="mt-4 space-y-1.5">
                  {costos.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      <span className="flex flex-wrap items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> {c.nombre} · {c.moneda} {fmt(c.monto)} {tr('/ mes', '/ month')} <Tag>{tr('Global', 'Global')}</Tag></span>
                      <button type="button" onClick={() => removeCosto(c.id)} className="text-emerald-700 hover:text-red-600" aria-label={tr('Quitar', 'Remove')}><Trash2 className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                  {herramientas.map((h) => {
                    const ids = h.servicios_ids ? h.servicios_ids.split(',').filter(Boolean) : [];
                    return (
                      <li key={h.id} className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {h.nombre} · {h.moneda} {fmt(h.monto)} {h.tipo_cobro === 'porCliente' ? tr('/ cliente / mes', '/ client / month') : tr('/ mes', '/ month')}
                          <Tag>{h.tipo_cobro === 'porCliente' ? tr(`Por cliente · ×${clientesActivos}`, `Per client · ×${clientesActivos}`) : tr('Global', 'Global')}</Tag>
                          {ids.length > 0 && <Tag>{ids.map(nombreServicio).join(', ')}</Tag>}
                        </span>
                        <button type="button" onClick={() => removeCosto(h.id)} className="text-emerald-700 hover:text-red-600" aria-label={tr('Quitar', 'Remove')}><Trash2 className="h-3.5 w-3.5" /></button>
                      </li>
                    );
                  })}
                  <li className="px-3 pt-1 text-xs font-semibold text-slate-700">{tr('Total fijo', 'Fixed total')}: COP {fmt(Math.round(totalCostos))} {tr('/ mes', '/ month')}{herramientas.some((h) => h.tipo_cobro === 'porCliente') ? tr(` (con ${clientesActivos} cliente(s) activo(s))`, ` (with ${clientesActivos} active client(s))`) : ''}</li>
                </ul>
              )}
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 p-4">
                <div className="grid gap-2.5 sm:grid-cols-[1fr_150px_90px]">
                  <input className={inputClass} placeholder={tr('Ej. Arriendo, SEMrush, Contador', 'E.g. Rent, SEMrush, Accountant')} value={costo.nombre} onChange={(e) => setCosto({ ...costo, nombre: e.target.value })} />
                  <input className={inputClass} type="number" min="0" placeholder={tr('Monto mensual', 'Monthly amount')} value={costo.monto} onChange={(e) => setCosto({ ...costo, monto: e.target.value })} />
                  <select className={inputClass} value={costo.moneda} onChange={(e) => setCosto({ ...costo, moneda: e.target.value as 'COP' | 'USD' })}><option value="COP">COP</option><option value="USD">USD</option></select>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">{tr('¿Cómo se cobra?', 'How is it charged?')}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Chip active={costo.alcance === 'global'} onClick={() => setCosto({ ...costo, alcance: 'global' })}>{tr('Global · un solo pago al mes', 'Global · one payment a month')}</Chip>
                    <Chip active={costo.alcance === 'porCliente'} onClick={() => setCosto({ ...costo, alcance: 'porCliente' })}>{tr('Por cliente · se multiplica por tus clientes activos', 'Per client · multiplied by your active clients')}</Chip>
                  </div>
                  <HelpNote>{tr('"Por cliente" es para lo que pagas por cada cuenta (una licencia por cliente, un hosting por sitio). El total sale de multiplicar el monto por los clientes activos.', '"Per client" is for what you pay for each account (one license per client, one hosting plan per site). The total is the amount multiplied by active clients.')}</HelpNote>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">{tr('¿Qué servicios lo usan?', 'Which services use it?')} <span className="font-normal text-slate-400">{tr('(opcional)', '(optional)')}</span></p>
                  {servicios.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-400">{tr('Sin servicios en el paso 2. Puedes volver y agregarlos, o enlazarlos después en Finanzas → Gastos.', 'No services in step 2. You can go back and add them, or link them later in Finance → Expenses.')}</p>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {servicios.map((s) => <Chip key={s.id} active={costo.servicios.includes(s.id)} onClick={() => toggleServicioCosto(s.id)}>{s.nombre}</Chip>)}
                    </div>
                  )}
                  <HelpNote>{tr('Si lo enlazas, el costo se reparte en partes iguales entre esos servicios y entra en el margen real de cada uno. Si no, cuenta como costo general del negocio.', 'If you link it, the cost is split equally among those services and counts toward each one\'s real margin. If not, it counts as a general business cost.')}</HelpNote>
                </div>
                <button type="button" onClick={addCosto} disabled={!costo.nombre.trim() || !costo.monto.trim() || savingCosto} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> {savingCosto ? '…' : tr('Agregar costo', 'Add cost')}</button>
              </div>
            </div>}

            {step === 4 && <div>
              <h2 className="text-xl font-bold">{tr('Metas y presupuesto inicial', 'Goals and initial budget')}</h2>
              <p className="mt-1 text-sm text-slate-500">{tr('Dos números y Ferova One calcula tu punto de equilibrio y te deja el presupuesto del mes ya vivo.', 'Two numbers and Ferova One calculates your break-even point and leaves this month\'s budget ready to go.')}</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{tr('Sueldo base deseado (COP / mes)', 'Desired base salary (COP / month)')}</span><input className={inputClass} type="number" min="0" value={salario} onChange={(e) => setSalario(e.target.value)} placeholder={tr('Lo que quieres poder pagarte', 'What you want to be able to pay yourself')} /></label>
                  <HelpNote>{tr('Lo que quieres poder pagarte cada mes. Entra al equilibrio como un costo más: si no te pagas, el negocio no está en equilibrio.', 'What you want to be able to pay yourself each month. It counts toward break-even as one more cost: if you do not pay yourself, the business is not at break-even.')}</HelpNote>
                </div>
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{tr('Meta de ventas (COP / mes)', 'Sales goal (COP / month)')}</span><input className={inputClass} type="number" min="0" value={metaVentas} onChange={(e) => setMetaVentas(e.target.value)} placeholder={tr('Cuánto necesitas o proyectas facturar', 'How much you need or expect to bill')} /></label>
                  <HelpNote>{tr('Cuánto necesitas facturar al mes para cubrir costos fijos y sueldo. Si no lo sabes, pon lo que facturas hoy: el equilibrio te dirá si alcanza.', 'How much you need to bill each month to cover fixed costs and salary. If you do not know, enter what you bill today: the break-even will tell you if it is enough.')}</HelpNote>
                </div>
              </div>
              {modules.finance_advanced && (
                <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <input type="checkbox" checked={crearPresupuesto} onChange={(e) => setCrearPresupuesto(e.target.checked)} className="mt-1 h-4 w-4 accent-amber-500" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">{tr('¿Quieres que Ferova cree tu presupuesto mensual inicial?', 'Do you want Ferova to create your initial monthly budget?')}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">
                      {tr(
                        `Con los ${totalItems} costo(s) fijo(s) del paso anterior${Number(salario) > 0 ? ' y tu sueldo' : ''}, se crea el presupuesto de ${periodoActual()} en Finanzas operativas: ${totalItems + (Number(salario) > 0 ? 1 : 0)} línea(s), COP ${fmt(Math.round(totalCostos + (Number(salario) || 0)))} en total. Lo editas cuando quieras.`,
                        `With the ${totalItems} fixed cost(s) from the previous step${Number(salario) > 0 ? ' and your salary' : ''}, the budget for ${periodoActual()} is created in Operating finance: ${totalItems + (Number(salario) > 0 ? 1 : 0)} line(s), COP ${fmt(Math.round(totalCostos + (Number(salario) || 0)))} in total. You can edit it anytime.`,
                      )}
                    </span>
                  </span>
                </label>
              )}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{tr('Resumen', 'Summary')}</p>
                <ul className="mt-2 space-y-1 text-xs">
                  <li>· {form.nombre_negocio || tr('Tu empresa', 'Your company')} · {form.tipo_negocio ? opcionLabel(form.tipo_negocio, locale) : tr('modelo sin definir', 'model not defined')}</li>
                  <li>· {tr(`${servicios.length} servicio(s) · ${clientes.length} cliente(s) · ${totalItems} costo(s) fijo(s) por COP ${fmt(Math.round(totalCostos))} / mes`, `${servicios.length} service(s) · ${clientes.length} client(s) · ${totalItems} fixed cost(s) for COP ${fmt(Math.round(totalCostos))} / month`)}</li>
                  <li>· {tr('Al entrar, el Copiloto te muestra el tablero en un recorrido de 5 estaciones. Puedes saltarlo.', 'When you enter, the Copilot walks you through the dashboard in a 5-stop tour. You can skip it.')}</li>
                </ul>
              </div>
            </div>}

            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-0"><ArrowLeft className="h-4 w-4" />{tr('Atrás', 'Back')}</button>
              {step < lastStep ? (
                <div className="flex items-center gap-3">
                  {step > 0 && step !== 2 && <span className="text-xs text-slate-400">{tr('Puedes completarlo después', 'You can complete it later')}</span>}
                  <button type="button" onClick={() => setStep((value) => value + 1)} disabled={!canContinue} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">
                    {tr('Continuar', 'Continue')}<ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={finish} disabled={saving || !identityValid} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? tr('Guardando…', 'Saving…') : tr('Entrar a Ferova One', 'Enter Ferova One')}</button>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
