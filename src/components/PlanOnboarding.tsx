import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, HelpCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { BusinessProfile } from '../lib/businessProfileService';
import { upsertBusinessProfile } from '../lib/businessProfileService';
import { FREE_PLAN_SUMMARY, getPlanCatalog, PLAN_RANK, type ModuleFlags, type PlanId } from '../lib/planService';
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

const planNames: Record<string, string> = {
  free: 'Gratis', medio: 'Intermedio', pro: 'Full', basico: 'Intermedio', intermedio: 'Intermedio', full: 'Full',
  projects: 'Proyectos', finance: 'Finanzas', financiero: 'Finanzas', planner: 'Planner', crm: 'Ventas', crm_ventas: 'Ventas', completo: 'Todo incluido', custom: 'Personalizado',
};

const INDUSTRIAS = ['Marketing digital', 'Desarrollo de software', 'Ecommerce', 'Consultoría', 'Diseño / Creativo', 'Educación', 'Salud', 'Inmobiliaria'];
const TIPOS_NEGOCIO = ['Freelance / independiente', 'Agencia', 'Consultoría', 'SaaS', 'Ecommerce', 'Servicios profesionales'];
const EQUIPOS = ['Solo yo', '2–5 personas', '6–20 personas', 'Más de 20'];
const COSTOS_SUGERIDOS = ['Herramientas / software', 'Arriendo', 'Contador', 'Internet y celular', 'Suscripciones', 'Colaborador'];

const STEPS = ['Tu empresa', 'Tus servicios', 'Clientes', 'Costos fijos', 'Metas y presupuesto'] as const;

const fmt = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 0 });
const periodoActual = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/**
 * Qué trae el plan con el que entra la persona y, en una línea, qué suma el
 * siguiente. Sin presión: el enlace abre el modal de planes, que se cierra
 * y deja seguir el onboarding.
 */
function PlanIncludes({ plan }: { plan: PlanId }) {
  const [medio, pro] = getPlanCatalog();
  const nivel = PLAN_RANK[plan] ?? 3;
  if (nivel >= 3) return null;
  const actual = nivel === 0 ? FREE_PLAN_SUMMARY.incluye : medio.incluye;
  const siguiente = nivel === 0
    ? { plan: 'medio' as const, texto: 'Con Intermedio sumas caja y bancos, cobros, impuestos (IVA y DIAN), presupuesto, Google y proyectos sin tope de 3.' }
    : { plan: 'pro' as const, texto: `Con Full sumas WhatsApp, Marketing ROI, reportes CEO y varias empresas.` };
  return (
    <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs leading-5 text-slate-300">
      <p className="font-semibold text-white">Tu plan incluye</p>
      <ul className="mt-2 space-y-1">
        {actual.slice(0, 4).map((item) => <li key={item} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" /> {item}</li>)}
      </ul>
      <p className="mt-3 text-slate-400">{siguiente.texto}</p>
      <button type="button" onClick={() => requestUpgrade({ motivo: 'Comparar planes', planSugerido: siguiente.plan })} className="mt-2 font-semibold text-blue-300 hover:text-blue-200">Comparar planes</button>
      {nivel === 0 && <p className="mt-1 text-[11px] text-slate-500">Puedes seguir gratis: nada de lo que cargues se pierde si cambias después.</p>}
    </div>
  );
}

/** Pequeña ayuda expandible: "¿qué es esto y para qué sirve?", sin saturar el formulario. */
function HelpNote({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1">
      <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800">
        <HelpCircle className="h-3 w-3" /> {open ? 'Ocultar explicación' : '¿Qué es esto?'}
      </button>
      {open && <p className="mt-1 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-5 text-blue-800">{children}</p>}
    </div>
  );
}

/** Opciones rápidas para elegir con un clic, más un campo libre por si ninguna encaja. */
function ChipPicker({ label, help, options, value, onChange, required }: { label: string; help: React.ReactNode; options: string[]; value: string; onChange: (v: string) => void; required?: boolean }) {
  const isCustom = value !== '' && !options.includes(value);
  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}{required && <span className="text-red-500"> *</span>}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button key={opt} type="button" onClick={() => onChange(opt)} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${value === opt ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {opt}
          </button>
        ))}
      </div>
      <input className={`${inputClass} mt-2`} placeholder="Otro (escribe el tuyo)" value={isCustom ? value : ''} onChange={(e) => onChange(e.target.value)} />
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
      toastOk(`Servicio "${nuevo.nombre}" creado.`);
    } catch (err: any) {
      toastErr(`No se pudo guardar el servicio: ${errMsg(err)}`);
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
      toastOk(`Cliente "${nuevo.nombre}" creado.`);
    } catch (err: any) {
      // El tope de clientes del plan (planGate) también cae aquí con su mensaje.
      toastErr(`No se pudo guardar el cliente: ${errMsg(err)}`);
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
      toastErr(`No se pudo guardar el costo: ${errMsg(err)}`);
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
        catch (err: any) { toastErr(`El presupuesto no se pudo crear: ${errMsg(err)}. Puedes hacerlo luego en Finanzas operativas.`); }
      }
      const saved = await upsertBusinessProfile(user.id, { ...form, onboarding_completado: true });
      localStorage.removeItem(`ferova.product-tour.${user.id}`);
      if (lineas) toastOk(`Presupuesto de ${periodoActual()} creado con ${lineas} línea(s).`);
      onDone(saved);
    } catch (error: any) {
      toastErr(`No pudimos guardar la configuración: ${error?.message || error}`);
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
            <h1 className="mt-2 text-2xl font-bold">Cinco pasos y tus números quedan vivos</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">Plan {planNames[plan] || plan}. Lo que agregues se guarda al momento; los pasos 2 a 4 puedes completarlos después.</p>
            <ol className="mt-8 space-y-4 text-sm">
              {STEPS.map((label, index) => <li key={label} className={`flex items-center gap-3 ${step >= index ? 'text-white' : 'text-slate-500'}`}>{step > index ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <Circle className="h-5 w-5" />} <span><span className="mr-1 text-slate-500">{index + 1}.</span>{label}</span></li>)}
            </ol>
            <PlanIncludes plan={plan} />
          </aside>
          <section className="p-5 sm:p-8 lg:p-10">
            {step === 0 && <div>
              <h2 className="text-xl font-bold">Tu empresa</h2>
              <p className="mt-1 text-sm text-slate-500">Le da identidad a la app desde el primer minuto y le da contexto al asistente. Son datos tuyos, no adivinados.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Nombre comercial<span className="text-red-500"> *</span></span><input className={inputClass} value={form.nombre_negocio} onChange={(e) => setForm({ ...form, nombre_negocio: e.target.value })} /></label>
                  <HelpNote>El nombre con el que te conocen tus clientes. Aparece en reportes y en la cabecera de la app.</HelpNote>
                </div>
                <ChipPicker label="Industria o sector" required value={form.industria} onChange={(v) => setForm({ ...form, industria: v })} options={INDUSTRIAS} help="A qué te dedicas. La IA lo usa para dar contexto más preciso en sugerencias y respuestas." />
                <ChipPicker label="Modelo de negocio" required value={form.tipo_negocio} onChange={(v) => setForm({ ...form, tipo_negocio: v })} options={TIPOS_NEGOCIO} help="Freelance, agencia, consultoría… Ajusta cómo se calculan métricas como el equilibrio por servicio." />
                <ChipPicker label="Tamaño del equipo" required value={form.tamano_equipo} onChange={(v) => setForm({ ...form, tamano_equipo: v })} options={EQUIPOS} help="Cuántas personas trabajan contigo. Solo informativo por ahora." />
                <div><label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Ciudad</span><input className={inputClass} value={form.ciudad} onChange={(e) => setForm({ ...form, ciudad: e.target.value })} /></label></div>
                <div><label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Teléfono de contacto</span><input className={inputClass} value={form.telefono_contacto} onChange={(e) => setForm({ ...form, telefono_contacto: e.target.value })} /></label></div>
              </div>
            </div>}

            {step === 1 && <div>
              <h2 className="text-xl font-bold">Tus servicios</h2>
              <p className="mt-1 text-sm text-slate-500">Lo que vendes. Empieza por tu servicio estrella; puedes agregar los demás ahora o después.</p>
              <HelpNote>El precio es lo que cobras hoy por una unidad (un mes, un proyecto). El costo es lo que te cuesta entregarla (tu tiempo, insumos, herramientas). Con los dos, Ferova One calcula el margen real por servicio.</HelpNote>
              {servicios.length > 0 && <ul className="mt-4 space-y-1.5">{servicios.map((s) => <Added key={s.id}>{s.nombre}{s.precio_habitual ? ` · precio ${fmt(s.precio_habitual)}` : ''}{s.costo_unitario ? ` · costo ${fmt(s.costo_unitario)}` : ''}</Added>)}</ul>}
              <div className="mt-4 grid gap-2.5 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                <input className={`${inputClass} sm:col-span-2`} placeholder="Nombre del servicio (ej. SEO mensual, Desarrollo web)" value={srv.nombre} onChange={(e) => setSrv({ ...srv, nombre: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder="Precio sugerido (COP)" value={srv.precio} onChange={(e) => setSrv({ ...srv, precio: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder="Costo de entregarlo (COP)" value={srv.costo} onChange={(e) => setSrv({ ...srv, costo: e.target.value })} />
                <input className={inputClass} type="number" min="0" placeholder="Horas estimadas por entrega (opcional)" value={srv.horas} onChange={(e) => setSrv({ ...srv, horas: e.target.value })} />
                <button type="button" onClick={addServicio} disabled={!srv.nombre.trim() || savingSrv} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> {savingSrv ? 'Guardando…' : servicios.length ? 'Agregar otro servicio' : 'Agregar servicio'}</button>
              </div>
            </div>}

            {step === 2 && <div>
              <h2 className="text-xl font-bold">¿Ya tienes clientes activos?</h2>
              <p className="mt-1 text-sm text-slate-500">Si los cargas ahora, tus horas y ventas quedan asociadas desde el primer día. Si empiezas de cero, sigue sin trabas.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={() => setTieneClientes(true)} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${tieneClientes === true ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>Sí, los cargo ahora</button>
                <button type="button" onClick={() => { setTieneClientes(false); setStep(3); }} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${tieneClientes === false ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>Aún no tengo clientes / lo haré después</button>
              </div>
              {tieneClientes && <>
                {clientes.length > 0 && <ul className="mt-4 space-y-1.5">{clientes.map((c) => <Added key={c.id}>{c.nombre} · {c.tipo}</Added>)}</ul>}
                <div className="mt-4 grid gap-2.5 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                  <input className={`${inputClass} sm:col-span-2`} placeholder="Nombre del cliente" value={cli.nombre} onChange={(e) => setCli({ ...cli, nombre: e.target.value })} />
                  <div className="flex gap-2">
                    {(['Nacional', 'Internacional'] as const).map((t) => <button key={t} type="button" onClick={() => setCli({ ...cli, tipo: t })} className={`flex-1 rounded-lg border px-2 py-2 text-xs font-semibold ${cli.tipo === t ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}>{t}</button>)}
                  </div>
                  <input className={inputClass} placeholder="Objetivo principal (opcional)" value={cli.objetivo} onChange={(e) => setCli({ ...cli, objetivo: e.target.value })} />
                  <button type="button" onClick={addCliente} disabled={!cli.nombre.trim() || savingCli} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:col-span-2"><Plus className="h-3.5 w-3.5" /> {savingCli ? 'Guardando…' : clientes.length ? 'Agregar otro cliente' : 'Agregar cliente'}</button>
                </div>
                <HelpNote>Nacional / Internacional decide si por defecto se marca como declarante de IVA. "Objetivo" es la meta del proyecto con ese cliente (ej. "duplicar tráfico orgánico en 3 meses").</HelpNote>
              </>}
            </div>}

            {step === 3 && <div>
              <h2 className="text-xl font-bold">Costos fijos</h2>
              <p className="mt-1 text-sm text-slate-500">Lo que pagas cada mes sin importar cuánto vendas. Con esto y el costo de tus servicios ya sale tu punto de equilibrio real.</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {COSTOS_SUGERIDOS.map((n) => <button key={n} type="button" onClick={() => setCosto({ ...costo, nombre: n })} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:bg-slate-50">{n}</button>)}
              </div>
              {totalItems > 0 && (
                <ul className="mt-4 space-y-1.5">
                  {costos.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      <span className="flex flex-wrap items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> {c.nombre} · {c.moneda} {fmt(c.monto)} / mes <Tag>Global</Tag></span>
                      <button type="button" onClick={() => removeCosto(c.id)} className="text-emerald-700 hover:text-red-600" aria-label="Quitar"><Trash2 className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                  {herramientas.map((h) => {
                    const ids = h.servicios_ids ? h.servicios_ids.split(',').filter(Boolean) : [];
                    return (
                      <li key={h.id} className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {h.nombre} · {h.moneda} {fmt(h.monto)} {h.tipo_cobro === 'porCliente' ? '/ cliente / mes' : '/ mes'}
                          <Tag>{h.tipo_cobro === 'porCliente' ? `Por cliente · ×${clientesActivos}` : 'Global'}</Tag>
                          {ids.length > 0 && <Tag>{ids.map(nombreServicio).join(', ')}</Tag>}
                        </span>
                        <button type="button" onClick={() => removeCosto(h.id)} className="text-emerald-700 hover:text-red-600" aria-label="Quitar"><Trash2 className="h-3.5 w-3.5" /></button>
                      </li>
                    );
                  })}
                  <li className="px-3 pt-1 text-xs font-semibold text-slate-700">Total fijo: COP {fmt(Math.round(totalCostos))} / mes{herramientas.some((h) => h.tipo_cobro === 'porCliente') ? ` (con ${clientesActivos} cliente(s) activo(s))` : ''}</li>
                </ul>
              )}
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 p-4">
                <div className="grid gap-2.5 sm:grid-cols-[1fr_150px_90px]">
                  <input className={inputClass} placeholder="Ej. Arriendo, SEMrush, Contador" value={costo.nombre} onChange={(e) => setCosto({ ...costo, nombre: e.target.value })} />
                  <input className={inputClass} type="number" min="0" placeholder="Monto mensual" value={costo.monto} onChange={(e) => setCosto({ ...costo, monto: e.target.value })} />
                  <select className={inputClass} value={costo.moneda} onChange={(e) => setCosto({ ...costo, moneda: e.target.value as 'COP' | 'USD' })}><option value="COP">COP</option><option value="USD">USD</option></select>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">¿Cómo se cobra?</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Chip active={costo.alcance === 'global'} onClick={() => setCosto({ ...costo, alcance: 'global' })}>Global · un solo pago al mes</Chip>
                    <Chip active={costo.alcance === 'porCliente'} onClick={() => setCosto({ ...costo, alcance: 'porCliente' })}>Por cliente · se multiplica por tus clientes activos</Chip>
                  </div>
                  <HelpNote>"Por cliente" es para lo que pagas por cada cuenta (una licencia por cliente, un hosting por sitio). El total sale de multiplicar el monto por los clientes activos.</HelpNote>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">¿Qué servicios lo usan? <span className="font-normal text-slate-400">(opcional)</span></p>
                  {servicios.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-400">Sin servicios en el paso 2. Puedes volver y agregarlos, o enlazarlos después en Finanzas → Gastos.</p>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {servicios.map((s) => <Chip key={s.id} active={costo.servicios.includes(s.id)} onClick={() => toggleServicioCosto(s.id)}>{s.nombre}</Chip>)}
                    </div>
                  )}
                  <HelpNote>Si lo enlazas, el costo se reparte en partes iguales entre esos servicios y entra en el margen real de cada uno. Si no, cuenta como costo general del negocio.</HelpNote>
                </div>
                <button type="button" onClick={addCosto} disabled={!costo.nombre.trim() || !costo.monto.trim() || savingCosto} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> {savingCosto ? '…' : 'Agregar costo'}</button>
              </div>
            </div>}

            {step === 4 && <div>
              <h2 className="text-xl font-bold">Metas y presupuesto inicial</h2>
              <p className="mt-1 text-sm text-slate-500">Dos números y Ferova One calcula tu punto de equilibrio y te deja el presupuesto del mes ya vivo.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Sueldo base deseado (COP / mes)</span><input className={inputClass} type="number" min="0" value={salario} onChange={(e) => setSalario(e.target.value)} placeholder="Lo que quieres poder pagarte" /></label>
                  <HelpNote>Lo que quieres poder pagarte cada mes. Entra al equilibrio como un costo más: si no te pagas, el negocio no está en equilibrio.</HelpNote>
                </div>
                <div>
                  <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Meta de ventas (COP / mes)</span><input className={inputClass} type="number" min="0" value={metaVentas} onChange={(e) => setMetaVentas(e.target.value)} placeholder="Cuánto necesitas o proyectas facturar" /></label>
                  <HelpNote>Cuánto necesitas facturar al mes para cubrir costos fijos y sueldo. Si no lo sabes, pon lo que facturas hoy: el equilibrio te dirá si alcanza.</HelpNote>
                </div>
              </div>
              {modules.finance_advanced && (
                <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <input type="checkbox" checked={crearPresupuesto} onChange={(e) => setCrearPresupuesto(e.target.checked)} className="mt-1 h-4 w-4 accent-amber-500" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">¿Quieres que Ferova cree tu presupuesto mensual inicial?</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">
                      Con los {totalItems} costo(s) fijo(s) del paso anterior{Number(salario) > 0 ? ' y tu sueldo' : ''}, se crea el presupuesto de {periodoActual()} en Finanzas operativas: {totalItems + (Number(salario) > 0 ? 1 : 0)} línea(s), COP {fmt(Math.round(totalCostos + (Number(salario) || 0)))} en total. Lo editas cuando quieras.
                    </span>
                  </span>
                </label>
              )}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">Resumen</p>
                <ul className="mt-2 space-y-1 text-xs">
                  <li>· {form.nombre_negocio || 'Tu empresa'} · {form.tipo_negocio || 'modelo sin definir'}</li>
                  <li>· {servicios.length} servicio(s) · {clientes.length} cliente(s) · {totalItems} costo(s) fijo(s) por COP {fmt(Math.round(totalCostos))} / mes</li>
                  <li>· Al entrar, el Copiloto te muestra el tablero en un recorrido de 5 estaciones. Puedes saltarlo.</li>
                </ul>
              </div>
            </div>}

            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50 disabled:opacity-0"><ArrowLeft className="h-4 w-4" />Atrás</button>
              {step < lastStep ? (
                <div className="flex items-center gap-3">
                  {step > 0 && step !== 2 && <span className="text-xs text-slate-400">Puedes completarlo después</span>}
                  <button type="button" onClick={() => setStep((value) => value + 1)} disabled={!canContinue} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">
                    Continuar<ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={finish} disabled={saving || !identityValid} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Guardando…' : 'Entrar a Ferova One'}</button>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
