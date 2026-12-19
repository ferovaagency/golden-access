import { useState, useEffect } from 'react';
import { AppData, Cliente } from '../types';
import { updateProjectClient } from '../domains/projects/projectService';
import type { ProjectCadence, ProjectDeliverable, ProjectKpi, ProjectObjective } from '../domains/projects/types';
import { useProjectPortfolio } from '../hooks/useProjectPortfolio';
import ProjectDailyKpis from './ProjectDailyKpis';
import { useToast, errMsg } from './ui/toast';
import { useTr } from '../i18n/locale';
import {
  Target,
  TrendingUp,
  Palette,
  ClipboardList,
  UserCheck,
  Plus,
  Trash2,
  Save,
  Check,
  Percent,
  FolderOpen
} from 'lucide-react';

/** Periodicidad seleccionable para objetivos y KPIs (manual: diario alimenta semanal, etc.). */
const CADENCIAS: Array<{ value: ProjectCadence; label: string; en: string }> = [
  { value: 'diario', label: 'Diario', en: 'Daily' },
  { value: 'semanal', label: 'Semanal', en: 'Weekly' },
  { value: 'mensual', label: 'Mensual', en: 'Monthly' },
  { value: 'anual', label: 'Anual', en: 'Yearly' },
];
type Tr = ReturnType<typeof useTr>;
const cadenciaLabel = (tr: Tr, value?: ProjectCadence) => { const c = CADENCIAS.find((item) => item.value === value); return c ? tr(c.label, c.en) : tr('Sin periodicidad', 'No frequency'); };
// Etiquetas de display; los valores guardados (Pendiente/En Progreso/Cumplido, Subiendo/...) no cambian.
const ESTADO_LABEL: Record<string, [string, string]> = { 'Pendiente': ['Pendiente', 'Pending'], 'En Progreso': ['En Progreso', 'In progress'], 'Cumplido': ['Cumplido', 'Done'] };
const TENDENCIA_LABEL: Record<string, [string, string]> = { 'Subiendo': ['Subiendo', 'Rising'], 'Estable': ['Estable', 'Stable'], 'Bajando': ['Bajando', 'Falling'] };

interface ProyectosAdminProps {
  projectData: Pick<AppData, 'clientes' | 'servicios' | 'ventas' | 'horas'>;
  onSaveClientes: (updated: Cliente[]) => Promise<void>;
}

export default function ProyectosAdmin({ projectData, onSaveClientes }: ProyectosAdminProps) {
  const tr = useTr();
  const { error: toastErr } = useToast();
  const projects = useProjectPortfolio(projectData);
  const activeClientes = projects.map((project) => project.client);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  
  // Brand Fields
  const [marcaConcepto, setMarcaConcepto] = useState('');
  const [responsable, setResponsable] = useState('');
  const [progreso, setProgreso] = useState(0);
  
  // Lists
  const [objectives, setObjectives] = useState<ProjectObjective[]>([]);
  const [kpis, setKpis] = useState<ProjectKpi[]>([]);
  const [deliverables, setDeliverables] = useState<ProjectDeliverable[]>([]);
  
  // Form add states
  const [newObjective, setNewObjective] = useState('');
  const [newObjectiveDate, setNewObjectiveDate] = useState('');
  const [newObjectiveCadencia, setNewObjectiveCadencia] = useState<ProjectCadence>('mensual');

  const [newKpiNombre, setNewKpiNombre] = useState('');
  const [newKpiMeta, setNewKpiMeta] = useState('');
  const [newKpiActual, setNewKpiActual] = useState('');
  const [newKpiTendencia, setNewKpiTendencia] = useState<'Subiendo' | 'Estable' | 'Bajando'>('Estable');
  const [newKpiObjectiveId, setNewKpiObjectiveId] = useState('');
  const [newKpiCadencia, setNewKpiCadencia] = useState<ProjectCadence>('mensual');

  const [newDeliverableNombre, setNewDeliverableNombre] = useState('');
  const [newDeliverableEstado, setNewDeliverableEstado] = useState<'Pendiente' | 'En Progreso' | 'Cumplido'>('Pendiente');
  const [newDeliverableFecha, setNewDeliverableFecha] = useState('');

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Auto-select first client
  useEffect(() => {
    if (activeClientes.length > 0 && !selectedClientId) {
      setSelectedClientId(activeClientes[0].id);
    }
  }, [activeClientes, selectedClientId]);

  // Load selected client project details
  useEffect(() => {
    const project = projects.find((item) => item.id === selectedClientId);
    if (project) {
      setMarcaConcepto(project.client.marca_info || '');
      setResponsable(project.client.responsable || '');
      setProgreso(project.client.progreso || 0);
      setObjectives(project.objectives);
      setKpis(project.kpis);
      setDeliverables(project.deliverables);
    } else {
      setMarcaConcepto('');
      setResponsable('');
      setProgreso(0);
      setObjectives([]);
      setKpis([]);
      setDeliverables([]);
    }
    setSuccessMsg('');
  }, [selectedClientId, projects]);

  const handleSaveProjectData = async () => {
    if (!selectedClientId) return;
    setSaving(true);
    setSuccessMsg('');
    try {
      const updated = updateProjectClient(projectData.clientes, selectedClientId, {
        marcaInfo: marcaConcepto,
        responsable,
        progreso: Number(progreso),
        objectives,
        kpis,
        deliverables,
      });
      await onSaveClientes(updated);
      setSuccessMsg(tr('¡Seguimiento de proyecto guardado y sincronizado con Sheets!', 'Project tracking saved and synced with Sheets!'));
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      toastErr(tr(`Error al guardar: ${errMsg(err)}`, `Error saving: ${errMsg(err)}`));
    } finally {
      setSaving(false);
    }
  };

  // List Updaters
  // 1. Objectives
  const addObjective = () => {
    if (!newObjective.trim()) return;
    const item: ProjectObjective = {
      id: `obj_${Date.now()}`,
      text: newObjective.trim(),
      completado: false,
      metaFecha: newObjectiveDate || undefined,
      progreso: 0,
      cadencia: newObjectiveCadencia,
    };
    setObjectives([...objectives, item]);
    setNewObjective('');
    setNewObjectiveDate('');
    setNewObjectiveCadencia('mensual');
  };

  const removeObjective = (id: string) => {
    setObjectives(objectives.filter(o => o.id !== id));
  };

  // Edición inline de un objetivo ya creado (texto, fecha meta y periodicidad).
  const updateObjectiveField = (id: string, patch: Partial<ProjectObjective>) => {
    setObjectives(objectives.map((o) => o.id === id ? { ...o, ...patch } : o));
  };

  const toggleObjective = (id: string) => {
    setObjectives(objectives.map(o => o.id === id ? { ...o, completado: !o.completado, progreso: !o.completado ? 100 : 0 } : o));
  };

  const updateObjectiveProgress = (id: string, value: number) => {
    const progress = Math.max(0, Math.min(100, value));
    setObjectives(objectives.map((objective) => objective.id === id ? { ...objective, progreso: progress, completado: progress === 100 } : objective));
  };

  // 2. KPIs
  const addKpi = () => {
    if (!newKpiNombre.trim()) return;
    if (objectives.length > 0 && !newKpiObjectiveId) {
      toastErr(tr('Selecciona el objetivo al que aporta este KPI.', 'Select the objective this KPI contributes to.'));
      return;
    }
    const initialValue = Number(newKpiActual.replace(/[^0-9.-]/g, ''));
    const item: ProjectKpi = {
      id: `kpi_${Date.now()}`,
      nombre: newKpiNombre.trim(),
      meta: newKpiMeta.trim() || 'N/A',
      actual: newKpiActual.trim() || 'N/A',
      tendencia: newKpiTendencia,
      objetivo_id: newKpiObjectiveId || undefined,
      historial: Number.isFinite(initialValue) ? [{ fecha: new Date().toISOString().slice(0, 10), valor: initialValue }] : [],
      cadencia: newKpiCadencia,
    };
    setKpis([...kpis, item]);
    setNewKpiNombre('');
    setNewKpiMeta('');
    setNewKpiActual('');
    setNewKpiTendencia('Estable');
    setNewKpiObjectiveId('');
    setNewKpiCadencia('mensual');
  };

  const removeKpi = (id: string) => {
    setKpis(kpis.filter(k => k.id !== id));
  };

  // Edición inline de un KPI ya creado (nombre, meta, objetivo y periodicidad).
  const updateKpiField = (id: string, patch: Partial<ProjectKpi>) => {
    setKpis(kpis.map((k) => k.id === id ? { ...k, ...patch } : k));
  };

  const updateKpiActual = (id: string, actual: string) => {
    setKpis((current) => current.map((kpi) => {
      if (kpi.id !== id) return kpi;
      const numeric = Number(actual.replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(numeric)) return { ...kpi, actual };
      const history = kpi.historial || [];
      const last = history[history.length - 1];
      const nextHistory = last?.valor === numeric ? history : [...history, { fecha: new Date().toISOString().slice(0, 10), valor: numeric }].slice(-24);
      const target = Number(kpi.meta.replace(/[^0-9.-]/g, ''));
      const previous = last?.valor;
      const tendencia = previous == null || numeric === previous ? 'Estable' : numeric > previous ? 'Subiendo' : 'Bajando';
      return { ...kpi, actual, historial: nextHistory, tendencia, ...(Number.isFinite(target) ? {} : {}) };
    }));
  };

  /**
   * Registro del día: escribe el valor en el historial del KPI y GUARDA de
   * inmediato.
   *
   * El resto de la pantalla se guarda al pulsar "Guardar y Sincronizar", pero un
   * registro diario que se queda en memoria hasta que alguien se acuerde de
   * pulsar un botón es un registro perdido — y era justo lo que pasaba.
   */
  const registrarKpiDelDia = async (kpiId: string, fecha: string, valor: number) => {
    if (!selectedClientId) return;
    const nextKpis = kpis.map((kpi) => {
      if (kpi.id !== kpiId) return kpi;
      const historial = (kpi.historial || []).filter((h) => h.fecha !== fecha);
      const previo = (kpi.historial || []).filter((h) => h.fecha !== fecha).slice(-1)[0]?.valor;
      const tendencia: ProjectKpi['tendencia'] = previo == null || valor === previo ? 'Estable' : valor > previo ? 'Subiendo' : 'Bajando';
      // Un valor por día: volver a registrar hoy corrige, no duplica.
      return { ...kpi, actual: String(valor), historial: [...historial, { fecha, valor }].slice(-24), tendencia };
    });
    setKpis(nextKpis);
    try {
      const updated = updateProjectClient(projectData.clientes, selectedClientId, {
        marcaInfo: marcaConcepto,
        responsable,
        progreso: Number(progreso),
        objectives,
        kpis: nextKpis,
        deliverables,
      });
      await onSaveClientes(updated);
      setSuccessMsg(tr('Registro del día guardado.', 'Daily entry saved.'));
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (err: any) {
      toastErr(tr(`No se pudo guardar el registro: ${errMsg(err)}`, `Couldn't save the entry: ${errMsg(err)}`));
    }
  };

  // 3. Deliverables (Cumplimiento de Servicio)
  const addDeliverable = () => {
    if (!newDeliverableNombre.trim()) return;
    const item: ProjectDeliverable = {
      id: `del_${Date.now()}`,
      nombre: newDeliverableNombre.trim(),
      estado: newDeliverableEstado,
      fecha: newDeliverableFecha || undefined
    };
    setDeliverables([...deliverables, item]);
    setNewDeliverableNombre('');
    setNewDeliverableFecha('');
    setNewDeliverableEstado('Pendiente');
  };

  const removeDeliverable = (id: string) => {
    setDeliverables(deliverables.filter(d => d.id !== id));
  };

  // Edición inline de un hito ya creado (nombre, fecha y estado).
  const updateDeliverableField = (id: string, patch: Partial<ProjectDeliverable>) => {
    setDeliverables(deliverables.map((d) => d.id === id ? { ...d, ...patch } : d));
  };

  const toggleDeliverableState = (id: string) => {
    setDeliverables(deliverables.map(d => {
      if (d.id === id) {
        const nextState = d.estado === 'Pendiente' ? 'En Progreso' : (d.estado === 'En Progreso' ? 'Cumplido' : 'Pendiente');
        return { ...d, estado: nextState };
      }
      return d;
    }));
  };

  const selectedClient = activeClientes.find((client) => client.id === selectedClientId);

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">
      
      {/* Tab Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-display font-medium text-blue-700">{tr('Proyectos y seguimiento de clientes', 'Projects and client tracking')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">
            {tr('Garantiza el cumplimiento de entrega, objetivos estratégicos, indicadores de rendimiento y branding de tus clientes.', 'Make sure your clients\' deliveries, strategic objectives, performance indicators and branding are on track.')}
          </p>
        </div>
        
        {/* Sync with Sheets Button */}
        {selectedClientId && (
          <button 
            type="button"
            onClick={handleSaveProjectData}
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white font-semibold font-mono tracking-wide px-4 py-2 text-xs rounded-lg flex items-center gap-2 transition cursor-pointer"
          >
            {saving ? (
              <span className="flex items-center gap-1.5">{tr('Cargando...', 'Loading...')}</span>
            ) : (
              <span className="flex items-center gap-1.5"><Save className="w-4.5 h-4.5" /> {tr('Guardar y Sincronizar', 'Save and Sync')}</span>
            )}
          </button>
        )}
      </div>

      {successMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 p-4 rounded-lg flex items-center gap-2 font-mono">
          <Check className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {selectedClient && (
        <ProjectDailyKpis
          kpis={kpis}
          onRegistrar={registrarKpiDelDia}
        />
      )}

      {selectedClient && <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{tr('Seguimiento operativo', 'Operational tracking')}</p><p className="mt-1 text-sm font-semibold text-slate-900">{tr('Indicadores de', 'Indicators for')} {selectedClient.nombre}</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">{tr(`${kpis.length} KPI${kpis.length === 1 ? '' : 's'} configurado${kpis.length === 1 ? '' : 's'}`, `${kpis.length} KPI${kpis.length === 1 ? '' : 's'} configured`)}</span></div>
        {kpis.length ? <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{kpis.map((kpi) => { const meta = Number(kpi.meta.replace(/[^0-9.-]/g, '')); const actual = Number(kpi.actual.replace(/[^0-9.-]/g, '')); const pct = Number.isFinite(meta) && meta > 0 && Number.isFinite(actual) ? Math.max(0, Math.min(100, Math.round(actual / meta * 100))) : null; return <div key={kpi.id} className="rounded-lg border border-slate-200 bg-white p-3"><div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-slate-900">{kpi.nombre}</p><span className="text-[10px] text-slate-500">{cadenciaLabel(tr, kpi.cadencia)}</span></div><p className="mt-2 text-[11px] text-slate-500">{tr('Actual', 'Current')} <b className="text-blue-700">{kpi.actual}</b> · {tr('Meta', 'Target')} {kpi.meta}</p>{pct != null && <><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} /></div><p className="mt-1 text-[10px] text-slate-500">{pct}% {tr('de la meta', 'of target')}</p></>}</div>; })}</div> : <p className="mt-3 text-xs text-slate-500">{tr('Crea el primer KPI abajo. No hay metas fijas ni códigos como “010”: cada medición parte de los indicadores de este proyecto.', 'Create the first KPI below. There are no fixed targets or codes like “010”: every measurement starts from this project\'s indicators.')}</p>}
      </section>}

      {/* Select active client view */}
      <div className="bg-white border border-slate-200 p-4 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-700">
            <FolderOpen className="w-4 h-4" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-0.5 font-bold">{tr('Cliente Seleccionado:', 'Selected client:')}</label>
            <span className="text-xs text-slate-900 font-sans font-semibold">{tr('Selecciona un cliente activo para revisar su estrategia', 'Select an active client to review their strategy')}</span>
          </div>
        </div>

        <div>
          {activeClientes.length === 0 ? (
            <div className="text-xs font-mono text-rose-600 p-1">{tr('No hay clientes activos registrados.', 'No active clients registered.')}</div>
          ) : (
            <select 
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="bg-white text-slate-900 border border-slate-200 p-2 rounded text-xs focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="" disabled>{tr('Seleccionar cliente...', 'Select client...')}</option>
              {activeClientes.map(c => (
                <option key={c.id} value={c.id} className="bg-slate-50">{c.nombre} ({c.id})</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {selectedClientId && selectedClient && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: BRAND INFO & PROGRESS TRACKER */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* 1. BRAND METADATA COMPONENT */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3.5 flex items-center gap-2">
                <Palette className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">{tr('Atributos de Marca & Proyecto', 'Brand & Project Attributes')}</h3>
              </div>
              
              <div className="p-4 space-y-4 text-xs">
                {/* Client brief */}
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Concepto Visual & Enlaces de Interés', 'Visual Concept & Useful Links')}</label>
                  <textarea 
                    rows={4}
                    placeholder={tr('Ej. Colores primarios: #1A1A1A, #E4B55F. Tipografía: Syne. Drive de activos de marca: https://drive.google.com/...', 'E.g. Primary colors: #1A1A1A, #E4B55F. Typeface: Syne. Brand assets drive: https://drive.google.com/...')}
                    value={marcaConcepto}
                    onChange={(e) => setMarcaConcepto(e.target.value)}
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-500 font-sans text-xs"
                  />
                  <span className="text-[10px] text-slate-500 leading-tight block mt-1">{tr('Design system, drives, lineamientos de diseño, contraseñas seguras o notas de identidad.', 'Design system, drives, design guidelines, secure passwords or identity notes.')}</span>
                </div>

                {/* Team Lead / Responsable */}
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Responsable (Account Manager / Lead)', 'Owner (Account Manager / Lead)')}</label>
                  <div className="relative">
                    <input 
                      type="text"
                      placeholder={tr('Ej. Carolina G. (SEO Strategist)', 'E.g. Carolina G. (SEO Strategist)')}
                      value={responsable}
                      onChange={(e) => setResponsable(e.target.value)}
                      className="w-full bg-slate-50 text-slate-900 border border-slate-200 pl-8.5 pr-3 py-2 rounded focus:outline-none focus:border-blue-500 font-sans text-xs"
                    />
                    <UserCheck className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* 2. OVERALL SERVICES COMPLIANCE PROGRESS */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Percent className="w-4 h-4 text-blue-700" />
                  <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">{tr('Progreso Contractual', 'Contract Progress')}</h3>
                </div>
                <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-300 px-2 py-0.5 rounded">
                  {progreso}%
                </span>
              </div>
              
              <div className="p-4 space-y-4 text-xs">
                <span className="text-[10px] text-slate-500 leading-snug block">
                  {tr('Arrastra para indicar el grado de avance en el periodo de prestación del servicio con el cliente:', 'Drag to set how far along the service period with the client is:')}
                </span>
                
                <div className="space-y-2">
                  <input 
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={progreso}
                    onChange={(e) => setProgreso(Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer h-2 bg-slate-50 rounded"
                  />
                  
                  <div className="flex justify-between font-mono text-[9px] text-slate-500">
                    <span>{tr('0% (Kick-off)', '0% (Kick-off)')}</span>
                    <span>{tr('50% (Entrega parcial)', '50% (Partial delivery)')}</span>
                    <span>{tr('100% (Satisfecho)', '100% (Satisfied)')}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded text-[11px] leading-relaxed text-slate-500">
                  {progreso === 100 ? (
                    <span className="text-emerald-400 font-semibold block">{tr('✓ Entregables Completados al 100%: Servicio prestado con total cumplimiento.', '✓ Deliverables 100% Complete: Service delivered in full.')}</span>
                  ) : progreso >= 70 ? (
                    <span>{tr('Fase final de entregas y control de calidad. Sincroniza al terminar para consolidar el reporte.', 'Final delivery and quality-control phase. Sync when done to consolidate the report.')}</span>
                  ) : (
                    <span>{tr('Registra más abonos e hitos semanales para actualizar el progreso global del cliente.', 'Log more payments and weekly milestones to update the client\'s overall progress.')}</span>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: GOALS, SERVICE CHECKLIST (DELIVERABLES) & KPIS */}
          <div className="lg:col-span-8 space-y-6">

            {/* 1. STRATEGIC OBJECTIVES */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-blue-700" />
                  <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">{tr('Objetivos del Cliente (Marca & SEO)', 'Client Objectives (Brand & SEO)')}</h3>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {objectives.filter(o => o.completado).length}/{objectives.length} {tr('Logrados', 'Achieved')}
                </span>
              </div>

              <div className="p-4 space-y-4">
                
                {/* Add Objective form */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Nuevo Objetivo Estratégico', 'New Strategic Objective')}</label>
                    <input
                      type="text"
                      placeholder={tr('Ej. Reposicionar palabras clave transaccionales', 'E.g. Reposition transactional keywords')}
                      value={newObjective}
                      onChange={(e) => setNewObjective(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Periodicidad', 'Frequency')}</label>
                    <select
                      value={newObjectiveCadencia}
                      onChange={(e) => setNewObjectiveCadencia(e.target.value as ProjectCadence)}
                      className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-1.5 text-xs rounded focus:outline-none focus:border-blue-500"
                    >
                      {CADENCIAS.map((c) => <option key={c.value} value={c.value}>{tr(c.label, c.en)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Fecha Meta', 'Target Date')}</label>
                    <input
                      type="date"
                      value={newObjectiveDate}
                      onChange={(e) => setNewObjectiveDate(e.target.value)}
                      className="w-full bg-slate-50 text-slate-500 border border-slate-200 p-1.5 text-xs rounded focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addObjective}
                    className="bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-700 px-4 py-2 rounded text-xs transition font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> {tr('Agregar', 'Add')}
                  </button>
                </div>

                {/* Objectives list */}
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {objectives.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 font-mono italic">
                      {tr('No hay objetivos estratégicos agregados aún para este cliente.', 'No strategic objectives added yet for this client.')}
                    </div>
                  ) : (
                    objectives.map((obj) => (
                      <div 
                        key={obj.id}
                        className={`p-3 rounded border transition flex items-center justify-between gap-3 text-xs ${
                          obj.completado 
                            ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-500' 
                            : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleObjective(obj.id)}
                            className={`mt-0.5 w-4 h-4 shrink-0 rounded flex items-center justify-center border transition ${
                              obj.completado
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 hover:border-blue-500'
                            }`}
                          >
                            {obj.completado && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>
                          <div className="flex-1 min-w-0">
                            {/* Editable después de creado */}
                            <input
                              type="text"
                              value={obj.text}
                              onChange={(event) => updateObjectiveField(obj.id, { text: event.target.value })}
                              aria-label={tr('Editar objetivo', 'Edit objective')}
                              className={`w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-1 py-0.5 text-xs focus:outline-none ${obj.completado ? 'line-through text-slate-500' : 'font-medium text-slate-900'}`}
                            />
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <select
                                value={obj.cadencia || ''}
                                onChange={(event) => updateObjectiveField(obj.id, { cadencia: (event.target.value || undefined) as ProjectCadence | undefined })}
                                aria-label={tr('Periodicidad del objetivo', 'Objective frequency')}
                                className="bg-slate-50 text-blue-700 border border-slate-200 rounded px-1.5 py-0.5 text-[9px] font-mono focus:outline-none focus:border-blue-500"
                              >
                                <option value="">{tr('Sin periodicidad', 'No frequency')}</option>
                                {CADENCIAS.map((c) => <option key={c.value} value={c.value}>{tr(c.label, c.en)}</option>)}
                              </select>
                              <input
                                type="date"
                                value={obj.metaFecha || ''}
                                onChange={(event) => updateObjectiveField(obj.id, { metaFecha: event.target.value || undefined })}
                                aria-label={tr('Fecha meta del objetivo', 'Objective target date')}
                                className="bg-slate-50 text-slate-500 border border-slate-200 rounded px-1.5 py-0.5 text-[9px] font-mono focus:outline-none focus:border-blue-500"
                              />
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <input type="range" min="0" max="100" step="5" value={obj.progreso ?? (obj.completado ? 100 : 0)} onChange={(event) => updateObjectiveProgress(obj.id, Number(event.target.value))} className="h-1.5 w-28 accent-emerald-500" aria-label={tr(`Progreso de ${obj.text}`, `Progress of ${obj.text}`)} />
                              <span className="text-[9px] font-mono text-emerald-400">{obj.progreso ?? (obj.completado ? 100 : 0)}%</span>
                            </div>
                          </div>
                        </div>

                        <button 
                          type="button"
                          onClick={() => removeObjective(obj.id)}
                          className="text-slate-500 hover:text-rose-600 p-1 transition rounded-md hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

              </div>
            </div>

            {/* 2. SERVICES COMPLIANCE / DELIVERABLES CHECKLIST */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-blue-700" />
                  <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">{tr('Prestación del Servicio (Entregables y Hitos Contractuales)', 'Service Delivery (Deliverables and Contract Milestones)')}</h3>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {deliverables.filter(d => d.estado === 'Cumplido').length}/{deliverables.length} {tr('Completados', 'Completed')}
                </span>
              </div>

              <div className="p-4 space-y-4">
                
                {/* Add Deliverable Form */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Suscripción de Entregable / Hito', 'Deliverable / Milestone')}</label>
                    <input 
                      type="text"
                      placeholder={tr('Ej. Auditoría técnica SEO inicial', 'E.g. Initial technical SEO audit')}
                      value={newDeliverableNombre}
                      onChange={(e) => setNewDeliverableNombre(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Estado', 'Status')}</label>
                    <select 
                      value={newDeliverableEstado}
                      onChange={(e) => setNewDeliverableEstado(e.target.value as any)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none"
                    >
                      <option value="Pendiente">{tr('Pendiente', 'Pending')}</option>
                      <option value="En Progreso">{tr('En Progreso', 'In progress')}</option>
                      <option value="Cumplido">{tr('Cumplido', 'Done')}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Fecha', 'Date')}</label>
                    <input 
                      type="date"
                      value={newDeliverableFecha}
                      onChange={(e) => setNewDeliverableFecha(e.target.value)}
                      className="w-full bg-slate-50 text-slate-500 border border-slate-200 p-1.5 text-xs rounded focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button 
                      type="button"
                      onClick={addDeliverable}
                      className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-700 py-2 rounded text-xs transition font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> {tr('Crear', 'Create')}
                    </button>
                  </div>
                </div>

                {/* Deliverables List */}
                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                  {deliverables.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 font-mono italic">
                      {tr('No hay hitos de prestación del servicio agregados aún para este cliente.', 'No service delivery milestones added yet for this client.')}
                    </div>
                  ) : (
                    deliverables.map((item) => (
                      <div 
                        key={item.id}
                        className="p-3 rounded border bg-slate-50 border-slate-200 text-xs flex items-center justify-between gap-3 text-slate-900"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleDeliverableState(item.id)}
                            className={`mt-0.5 shrink-0 px-2 py-0.5 rounded text-[9px] font-mono font-bold leading-normal uppercase border transition cursor-pointer ${
                              item.estado === 'Cumplido'
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                : item.estado === 'En Progreso'
                                ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                : 'bg-red-500/10 text-red-400 border-red-500/20'
                            }`}
                          >
                            {ESTADO_LABEL[item.estado] ? tr(ESTADO_LABEL[item.estado][0], ESTADO_LABEL[item.estado][1]) : item.estado}
                          </button>
                          <div className="flex-1 min-w-0">
                            {/* Editable después de creado */}
                            <input
                              type="text"
                              value={item.nombre}
                              onChange={(event) => updateDeliverableField(item.id, { nombre: event.target.value })}
                              aria-label={tr('Editar hito', 'Edit milestone')}
                              className={`w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-1 py-0.5 text-xs focus:outline-none ${item.estado === 'Cumplido' ? 'line-through text-slate-500' : 'font-medium text-slate-900'}`}
                            />
                            <input
                              type="date"
                              value={item.fecha || ''}
                              onChange={(event) => updateDeliverableField(item.id, { fecha: event.target.value || undefined })}
                              aria-label={tr('Fecha de vencimiento del hito', 'Milestone due date')}
                              className="mt-1 bg-slate-50 text-slate-500 border border-slate-200 rounded px-1.5 py-0.5 text-[9px] font-mono focus:outline-none focus:border-blue-500"
                            />
                          </div>
                        </div>

                        <button 
                          type="button"
                          onClick={() => removeDeliverable(item.id)}
                          className="text-slate-500 hover:text-rose-600 p-1 transition rounded-md hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

              </div>
            </div>

            {/* 3. PERFORMANCE KPIS TRACKER */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-3.5 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">{tr('Indicadores Clave de Rendimiento (KPIs)', 'Key Performance Indicators (KPIs)')}</h3>
              </div>

              <div className="p-4 space-y-4">
                
                {/* Add KPI form */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Nombre del KPI', 'KPI Name')}</label>
                    <input 
                      type="text"
                      placeholder={tr('Ej. Tráfico orgánico mensual', 'E.g. Monthly organic traffic')}
                      value={newKpiNombre}
                      onChange={(e) => setNewKpiNombre(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Meta', 'Target')}</label>
                    <input 
                      type="text"
                      placeholder={tr('Ej. 15,000 visitas', 'E.g. 15,000 visits')}
                      value={newKpiMeta}
                      onChange={(e) => setNewKpiMeta(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Valor Actual', 'Current Value')}</label>
                    <input 
                      type="text"
                      placeholder={tr('Ej. 11,200 visitas', 'E.g. 11,200 visits')}
                      value={newKpiActual}
                      onChange={(e) => setNewKpiActual(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Objetivo relacionado', 'Related objective')}</label>
                    <select value={newKpiObjectiveId} onChange={(event) => setNewKpiObjectiveId(event.target.value)} className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none" required={objectives.length > 0}>
                      <option value="">{objectives.length ? tr('Selecciona un objetivo', 'Select an objective') : tr('Crea primero un objetivo', 'Create an objective first')}</option>
                      {objectives.map((objective) => <option key={objective.id} value={objective.id}>{objective.text}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[9px] font-mono uppercase tracking-wider text-slate-500 mb-1">{tr('Periodicidad', 'Frequency')}</label>
                    <select value={newKpiCadencia} onChange={(event) => setNewKpiCadencia(event.target.value as ProjectCadence)} className="w-full bg-white text-slate-900 border border-slate-200 p-2 text-xs rounded focus:outline-none focus:border-blue-500">
                      {CADENCIAS.map((c) => <option key={c.value} value={c.value}>{tr(c.label, c.en)}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <button 
                      type="button"
                      onClick={addKpi}
                      className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-700 py-2 rounded text-xs transition font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> {tr('Agregar', 'Add')}
                    </button>
                  </div>
                </div>

                {/* KPIs grid/list */}
                {kpis.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500 font-mono italic border border-slate-200 rounded">
                    {tr('No hay KPIs corporativos trackeados para este cliente.', 'No corporate KPIs tracked for this client.')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {kpis.map((k) => (
                      <div key={k.id} className="bg-slate-50 border border-slate-200 p-3 rounded-lg flex flex-col justify-between">
                        <div className="flex justify-between items-start gap-2 mb-2">
                          {/* Editable después de creado */}
                          <input
                            type="text"
                            value={k.nombre}
                            onChange={(event) => updateKpiField(k.id, { nombre: event.target.value })}
                            aria-label={tr('Editar nombre del KPI', 'Edit KPI name')}
                            className="flex-1 min-w-0 bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-1 py-0.5 font-semibold text-xs text-slate-900 leading-tight focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => removeKpi(k.id)}
                            className="shrink-0 text-slate-500 hover:text-rose-600 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mb-2 grid grid-cols-2 gap-2">
                          <select
                            value={k.objetivo_id || ''}
                            onChange={(event) => updateKpiField(k.id, { objetivo_id: event.target.value || undefined })}
                            aria-label={tr('Objetivo relacionado', 'Related objective')}
                            className="w-full bg-slate-50 text-blue-300 border border-slate-200 rounded px-1.5 py-1 text-[10px] focus:outline-none focus:border-blue-500"
                          >
                            <option value="">{tr('Sin relación', 'No relation')}</option>
                            {objectives.map((objective) => <option key={objective.id} value={objective.id}>{objective.text}</option>)}
                          </select>
                          <select
                            value={k.cadencia || ''}
                            onChange={(event) => updateKpiField(k.id, { cadencia: (event.target.value || undefined) as ProjectCadence | undefined })}
                            aria-label={tr('Periodicidad del KPI', 'KPI frequency')}
                            className="w-full bg-slate-50 text-blue-700 border border-slate-200 rounded px-1.5 py-1 text-[10px] font-mono focus:outline-none focus:border-blue-500"
                          >
                            <option value="">{tr('Sin periodicidad', 'No frequency')}</option>
                            {CADENCIAS.map((c) => <option key={c.value} value={c.value}>{tr(c.label, c.en)}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs border-t border-slate-200 pt-2">
                          <div>
                            <span className="text-[10px] text-slate-500 font-mono uppercase">{tr('Actual:', 'Current:')}</span>
                            <input value={k.actual} onChange={(event) => setKpis((current) => current.map((item) => item.id === k.id ? { ...item, actual: event.target.value } : item))} onBlur={(event) => updateKpiActual(k.id, event.target.value)} className="mt-1 w-full rounded border border-slate-200 bg-slate-100 px-2 py-1 font-bold text-blue-700 outline-none focus:border-blue-500" aria-label={tr(`Valor actual de ${k.nombre}`, `Current value of ${k.nombre}`)} />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 font-mono uppercase">{tr('Meta:', 'Target:')}</span>
                            <input value={k.meta} onChange={(event) => updateKpiField(k.id, { meta: event.target.value })} className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 font-bold text-slate-900 outline-none focus:border-blue-500" aria-label={tr(`Meta de ${k.nombre}`, `Target of ${k.nombre}`)} />
                          </div>
                        </div>
                        <KpiProgress kpi={k} />
                      </div>
                    ))}
                  </div>
                )}

              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}

function numericValue(value: string): number | null {
  const number = Number(value.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(number) ? number : null;
}

function KpiProgress({ kpi }: { kpi: ProjectKpi }) {
  const tr = useTr();
  const actual = numericValue(kpi.actual);
  const target = numericValue(kpi.meta);
  const progress = actual != null && target != null && target !== 0 ? Math.max(0, Math.min(100, (actual / target) * 100)) : null;
  const history = kpi.historial || [];
  const points = history.length > 1 ? history.map((entry, index) => {
    const values = history.map((item) => item.valor);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const x = (index / Math.max(1, history.length - 1)) * 100;
    const y = max === min ? 18 : 34 - ((entry.valor - min) / (max - min)) * 30;
    return `${x},${y}`;
  }).join(' ') : '';
  return <div className="mt-3">
    {progress != null && <><div className="mb-1 flex justify-between text-[9px] font-mono text-slate-500"><span>{tr('Avance hacia la meta', 'Progress toward target')}</span><span>{progress.toFixed(0)}%</span></div><div className="h-1.5 overflow-hidden rounded bg-slate-200"><div className="h-full rounded bg-emerald-500 transition-all" style={{ width: `${progress}%` }} /></div></>}
    {points && <div className="mt-3"><svg viewBox="0 0 100 38" className="h-12 w-full" role="img" aria-label={tr(`Tendencia histórica de ${kpi.nombre}`, `Historical trend of ${kpi.nombre}`)}><polyline fill="none" stroke="#60a5fa" strokeWidth="2" points={points} vectorEffect="non-scaling-stroke" /></svg><p className="text-[9px] text-slate-500">{history.length} {tr('actualizaciones', 'updates')} · {TENDENCIA_LABEL[kpi.tendencia] ? tr(TENDENCIA_LABEL[kpi.tendencia][0], TENDENCIA_LABEL[kpi.tendencia][1]) : kpi.tendencia}</p></div>}
  </div>;
}
