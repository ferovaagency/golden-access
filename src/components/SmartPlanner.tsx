import React, { useEffect, useState } from 'react';
import { Sparkles, Wand2, Loader2, Check, Play, Pause, Clock, Trash2, ChevronLeft, ChevronRight, Sunrise, AlertTriangle, Lightbulb, TrendingUp, Info, Lock, Edit2, X, CalendarDays, Columns3, List, LayoutGrid, SlidersHorizontal, Network } from 'lucide-react';
import { usePlanner } from '../hooks/usePlanner';
import { plannerService, type PlannerBlock, type PlannerCategory, type PlannerDraft, type PlannerEnergy, type PlannerTask, type TareaDeEmpresa, type AccountPerson } from '../lib/plannerService';
import { DayClientProgress } from './planner/DayClientProgress';
import PlannerBoard, { STATUS_LABEL } from './planner/PlannerBoard';
import { importFromContent } from '../lib/notionImport';
import { comparePlannerTasks, plannerDaysToDeadline, plannerPriorityScore } from '../lib/plannerScheduling';
import { AiDisclosure } from './AiDisclosure';
import { useTr, useLocale } from '../i18n/locale';
import { intlLocale } from '../i18n/appLocale';

type PlannerViewMode = 'day' | 'week' | 'month' | 'list' | 'kanban' | 'empresas';

const categoryMeta: Record<PlannerCategory, { label: string; en: string; tone: string }> = {
  deep_work: { label: 'Deep Work', en: 'Deep Work', tone: 'bg-violet-50 text-violet-700 border-violet-200' },
  meetings: { label: 'Reuniones', en: 'Meetings', tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  admin: { label: 'Admin', en: 'Admin', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
  creative: { label: 'Creativo', en: 'Creative', tone: 'bg-pink-50 text-pink-700 border-pink-200' },
  calls: { label: 'Llamadas', en: 'Calls', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  learning: { label: 'Aprender', en: 'Learning', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  personal: { label: 'Personal', en: 'Personal', tone: 'bg-teal-50 text-teal-700 border-teal-200' },
  breaks: { label: 'Descanso', en: 'Break', tone: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
};

const scoreOptions = [[1, 'Muy bajo', 'Very low'], [2, 'Bajo', 'Low'], [3, 'Medio', 'Medium'], [4, 'Alto', 'High'], [5, 'Muy alto', 'Very high']] as const;
const clientTones = ['bg-violet-100 text-violet-700 border-violet-200', 'bg-sky-100 text-sky-700 border-sky-200', 'bg-emerald-100 text-emerald-700 border-emerald-200', 'bg-pink-100 text-pink-700 border-pink-200', 'bg-amber-100 text-amber-800 border-amber-200'];
function clientTone(id?: string | null) { return clientTones[Math.abs(Array.from(id || '').reduce((sum, char) => sum + char.charCodeAt(0), 0)) % clientTones.length]; }

function fmtTime(iso: string, timeZone?: string) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', ...(timeZone ? { timeZone } : {}) }); }

function localHm(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(iso))
    .reduce<Record<string, string>>((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${parts.hour}:${parts.minute}`;
}

function isoDateInTimeZone(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(iso))
    .reduce<Record<string, string>>((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}


// La lógica de importación (parseo de CSV/HTML de Notion, mapeo de columnas por
// datos y match difuso de clientes) vive en ../lib/notionImport.

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function SmartPlanner() {
  const tr = useTr();
  const locale = useLocale();
  const intl = intlLocale(locale);
  const p = usePlanner();
  const [plannerView, setPlannerView] = useState<PlannerViewMode>(() => (localStorage.getItem('ferova.planner.view') as PlannerViewMode) || 'day');
  const [compactCalendar, setCompactCalendar] = useState(() => localStorage.getItem('ferova.planner.compact') === '1');
  const [dump, setDump] = useState('');
  const [importing, setImporting] = useState(false);
  const [importInfo, setImportInfo] = useState<string | null>(null);
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:00');
  const [blockRepeatDays, setBlockRepeatDays] = useState<number[]>([]);
  const [blockRepeatUntil, setBlockRepeatUntil] = useState('');
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskTime, setTaskTime] = useState('');
  const [taskEstimatedMinutes, setTaskEstimatedMinutes] = useState(30);
  const [taskActualMinutes, setTaskActualMinutes] = useState<number | ''>('');
  const [taskProtected, setTaskProtected] = useState(false);
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskPriority, setTaskPriority] = useState<PlannerTask['priority']>('medium');
  const [taskFinancialImpact, setTaskFinancialImpact] = useState(3);
  const [taskClientImpact, setTaskClientImpact] = useState(3);
  const [taskRiskScore, setTaskRiskScore] = useState(3);
  const [taskExecutionEase, setTaskExecutionEase] = useState(3);
  const [taskDependencies, setTaskDependencies] = useState<string[]>([]);
  const [taskCategory, setTaskCategory] = useState<PlannerCategory>('admin');
  const [taskClientId, setTaskClientId] = useState('');
  const [taskServiceId, setTaskServiceId] = useState('');
  const [taskRepeatDays, setTaskRepeatDays] = useState<number[]>([]);
  const [taskRepeatUntil, setTaskRepeatUntil] = useState('');
  const [taskSyncGoogle, setTaskSyncGoogle] = useState(false);
  const [taskSaveNotice, setTaskSaveNotice] = useState<string | null>(null);
  // Captura natural en dos pasos: primero se interpreta (sin escribir nada) y
  // la persona confirma o corrige cliente, fecha y duración; después se crea.
  const [drafts, setDrafts] = useState<PlannerDraft[] | null>(null);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);

  useEffect(() => { localStorage.setItem('ferova.planner.view', plannerView); }, [plannerView]);

  // Personas con acceso a esta cuenta (para asignar) y si hay más de una
  // empresa alcanzable (para ofrecer la vista consolidada).
  const [personas, setPersonas] = useState<AccountPerson[]>([]);
  const [hayVariasEmpresas, setHayVariasEmpresas] = useState(false);
  useEffect(() => {
    let vivo = true;
    plannerService.listAccountPeople().then((gente) => { if (vivo) setPersonas(gente); }).catch(() => {});
    plannerService.listTasksAllCompanies()
      .then((tareas) => { if (vivo) setHayVariasEmpresas(new Set(tareas.map((t) => t.account_id)).size > 1); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  useEffect(() => { localStorage.setItem('ferova.planner.compact', compactCalendar ? '1' : '0'); }, [compactCalendar]);

  // Interpreta texto (pegado o de archivo) en tandas de 18 para no toparse con
  // el límite del clasificador, acumulando los borradores para confirmar.
  const runBulkImport = async (raw: string, opts: { html?: boolean; csv?: boolean } = {}) => {
    const result = importFromContent(raw, p.clients, opts);
    setImporting(true);
    setDrafts(null);
    setImportInfo(null);
    try {
      // CSV/tabla: los borradores se construyen exactos (título, vencimiento y
      // cliente) sin pasar por la IA.
      if (result.drafts) {
        if (!result.drafts.length) { setImportInfo(tr('No encontré tareas por importar (quizá todas estaban hechas/canceladas).', 'I found no tasks to import (maybe they were all done or canceled).')); setTimeout(() => setImportInfo(null), 4000); return; }
        setDrafts(result.drafts);
        setImportInfo(result.omitidas
          ? tr(`Listo: ${result.drafts.length} tareas para revisar. Omití ${result.omitidas} ya hechas o canceladas.`, `Done: ${result.drafts.length} tasks to review. I skipped ${result.omitidas} already done or canceled.`)
          : tr(`Listo: ${result.drafts.length} tareas para revisar.`, `Done: ${result.drafts.length} tasks to review.`));
        return;
      }
      // Lista/markdown/texto: se interpretan con IA en tandas de 18.
      const lines = (result.lines || []).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) { setImportInfo(tr('No encontré tareas en el contenido.', 'I found no tasks in the content.')); setTimeout(() => setImportInfo(null), 4000); return; }
      const batches = chunk(lines, 18);
      const all: PlannerDraft[] = [];
      for (let i = 0; i < batches.length; i++) {
        setImportInfo(tr(`Interpretando ${Math.min((i + 1) * 18, lines.length)} de ${lines.length}…`, `Interpreting ${Math.min((i + 1) * 18, lines.length)} of ${lines.length}…`));
        const text = batches[i].join('\n').trim();
        if (!text) continue;
        const detected = await p.previewCapture(text);
        all.push(...detected);
      }
      setImportInfo(null);
      if (all.length) setDrafts(all);
    } catch (err: any) {
      setImportInfo(tr(`No se pudo interpretar: ${err?.message || err}`, `Couldn't interpret: ${err?.message || err}`));
      setTimeout(() => setImportInfo(null), 4000);
    } finally {
      setImporting(false);
    }
  };

  const submitDump = async () => {
    const text = dump.trim();
    if (!text) return;
    await runBulkImport(text);
  };

  const patchDraft = (index: number, patch: Partial<PlannerDraft>) => {
    setDrafts((prev) => prev?.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)) ?? prev);
  };

  const confirmDrafts = async () => {
    if (!drafts?.length) return;
    // Si el guardado falla, se conservan los borradores: descartarlos borraba
    // el trabajo de revisión y dejaba la pantalla vacía sin explicación.
    const saved = await p.commitCapture(drafts);
    if (!saved) return;
    setDrafts(null);
    setDump('');
  };

  /** Cierra la tarea y deja visible el estimado vs. real y el registro de Horas. */
  // Aprendizaje de tiempos: si la tarea se completa sin haber corrido el
  // cronómetro, se pregunta cuánto tomó de verdad. Antes se asumía el estimado
  // y el "factor realidad" nunca aprendía nada de esas tareas.
  const [askingMinutes, setAskingMinutes] = useState<{ id: string; title: string; estimated: number; value: string } | null>(null);
  const handleComplete = async (id: string) => {
    const task = p.tasks.find((t) => t.id === id);
    const medido = Number(task?.actual_minutes ?? 0) > 0 || !!task?.started_at;
    if (task && !medido) {
      setAskingMinutes({ id, title: task.title, estimated: task.estimated_minutes || 30, value: String(task.estimated_minutes || 30) });
      return;
    }
    await finishComplete(id);
  };
  const finishComplete = async (id: string, actualMinutes?: number) => {
    const result = await p.completeTask(id, actualMinutes);
    if (!result) return;
    const parts: string[] = [];
    if (result.estimatedMinutes != null) parts.push(tr(`estimado ${result.estimatedMinutes} min`, `estimated ${result.estimatedMinutes} min`));
    if (result.actualMinutes != null) parts.push(tr(`real ${result.actualMinutes} min`, `actual ${result.actualMinutes} min`));
    if (result.hourLogged) {
      parts.push(result.missingService
        ? tr(`registrado en Horas (${result.hourDate}) sin servicio: asignalo en Horas`, `logged in Hours (${result.hourDate}) without a service: assign one in Hours`)
        : tr(`registrado en Horas (${result.hourDate})`, `logged in Hours (${result.hourDate})`));
    } else if (result.actualMinutes != null) {
      parts.push(tr('sin cliente asociado: no se registró en Horas', 'no client linked: not logged in Hours'));
    }
    setCompletionNotice(parts.length ? tr(`Tarea completada · ${parts.join(' · ')}`, `Task completed · ${parts.join(' · ')}`) : tr('Tarea completada.', 'Task completed.'));
    window.setTimeout(() => setCompletionNotice(null), 9000);
  };

  const createProtectedBlock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!blockTitle.trim() || blockEnd <= blockStart) return;
    await p.createBlock({
      title: blockTitle,
      starts_at: `${p.date}T${blockStart}:00`,
      ends_at: `${p.date}T${blockEnd}:00`,
      category: 'meetings',
      protected: true,
      recurrence_days: blockRepeatDays,
      recurrence_until: blockRepeatDays.length ? (blockRepeatUntil || null) : null,
    });
    setBlockTitle('');
    setBlockRepeatDays([]);
    setBlockRepeatUntil('');
    setShowBlockForm(false);
  };

  const openTaskEditor = (task: PlannerTask) => {
    const linkedBlock = p.blocks.find((block) => block.task_ids?.includes(task.id));
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskDescription(task.description || '');
    setTaskDate((linkedBlock?.starts_at || task.scheduled_for || p.date).slice(0, 10));
    setTaskTime(linkedBlock ? new Date(linkedBlock.starts_at).toLocaleTimeString('en-GB', { timeZone: p.timeZone, hour: '2-digit', minute: '2-digit', hour12: false }) : '');
    setTaskEstimatedMinutes(task.estimated_minutes);
    setTaskActualMinutes(task.actual_minutes ?? '');
    setTaskProtected(linkedBlock?.protected ?? false);
    setTaskDeadline(task.deadline?.slice(0, 10) || '');
    setTaskPriority(task.priority);
    setTaskFinancialImpact(task.financial_impact ?? 3);
    setTaskClientImpact(task.client_impact ?? 3);
    setTaskRiskScore(task.risk_score ?? 3);
    setTaskExecutionEase(task.execution_ease ?? 3);
    setTaskDependencies(task.dependency_task_ids || []);
    setTaskCategory(task.category);
    setTaskClientId(task.client_ref || '');
    setTaskServiceId(task.service_ref || '');
    setTaskRepeatDays(task.recurrence_days || []);
    setTaskRepeatUntil(task.recurrence_until || '');
    setTaskSyncGoogle(task.sync_to_google_calendar || false);
  };

  const saveTaskEditor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingTask || !taskTitle.trim() || taskEstimatedMinutes < 5) return;
    if (taskRepeatDays.length && (!taskDate || !taskTime)) {
      setTaskSaveNotice(tr('Para repetir una tarea, elige la fecha inicial y una hora. Así se reservan sus ocurrencias en la agenda.', 'To repeat a task, pick a start date and a time. That way its occurrences are reserved in your schedule.'));
      return;
    }
    const result = await p.updateTask(editingTask.id, {
      title: taskTitle,
      category: taskCategory,
      priority: taskPriority,
      financial_impact: taskFinancialImpact,
      client_impact: taskClientImpact,
      risk_score: taskRiskScore,
      execution_ease: taskExecutionEase,
      dependency_task_ids: taskDependencies,
      client_ref: taskClientId || null,
      service_ref: taskServiceId || null,
      deadline: taskDeadline || null,
      estimated_minutes: taskEstimatedMinutes,
      actual_minutes: taskActualMinutes === '' ? null : Number(taskActualMinutes),
      scheduled_for: taskDate || null,
      schedule_time: taskTime || null,
      protected: taskProtected,
      recurrence_days: taskRepeatDays,
      recurrence_until: taskRepeatDays.length ? (taskRepeatUntil || null) : null,
      sync_to_google_calendar: taskSyncGoogle,
    });
    // Detalles/contexto para la IA se guardan directo en la tarea.
    if ((taskDescription || '') !== (editingTask.description || '')) {
      try { await p.updateTaskDescription(editingTask.id, taskDescription.trim() || null); } catch { /* no bloquea el guardado principal */ }
    }
    if (taskSyncGoogle) setTaskSaveNotice(result?.message || tr('Tarea guardada.', 'Task saved.'));
    setEditingTask(null);
  };

  const openTasks = p.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled');

  // --- Anti-procrastinación: la tarea que más mueve la aguja hoy (Pareto) ---
  // Mismo orden que la agenda automática: una sola fórmula (plannerScheduling),
  // calculada contra HOY (no contra el día que se esté mirando en el calendario).
  const hoy = isoDateInTimeZone(new Date().toISOString(), p.timeZone);
  const rankedTasks = [...openTasks].sort((a, b) => comparePlannerTasks(a, b, hoy));
  // Pueden ser varias: nada impide tener dos cosas en curso, y ocultarlo hacía
  // creer que iniciar la segunda no había funcionado.
  const inProgressTasks = openTasks.filter((t) => t.status === 'in_progress');
  const topTask = inProgressTasks[0] || rankedTasks[0] || null;

  // --- Factor realidad: aprende cuánto te toman DE VERDAD las tareas, por
  // categoría, con el historial de tiempo real medido (actual_minutes). ---
  const realityByCategory: Record<string, { realSum: number; estSum: number; n: number }> = {};
  for (const t of p.tasks) {
    if (t.status === 'done' && t.actual_minutes && t.actual_minutes > 0) {
      const c = t.category || 'admin';
      realityByCategory[c] = realityByCategory[c] || { realSum: 0, estSum: 0, n: 0 };
      realityByCategory[c].realSum += t.actual_minutes;
      realityByCategory[c].estSum += (t.estimated_minutes || t.actual_minutes);
      realityByCategory[c].n += 1;
    }
  }
  // Minutos "según tu historial" para una tarea (null si aún no hay suficiente).
  const learnedMinutes = (t: PlannerTask): number | null => {
    const r = realityByCategory[t.category || 'admin'];
    if (!r || r.n < 2) return null;
    const factor = r.estSum > 0 ? r.realSum / r.estSum : 1;
    return Math.round((t.estimated_minutes || 30) * factor);
  };
  const completedToday = p.tasks.filter((t) => t.status === 'done' && (t.completed_at || '').slice(0, 10) === p.date);

  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold">Smart Planner</p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight mt-1">{tr('Tu día, bajo control.', 'Your day, under control.')}</h1>
          <p className="text-sm text-slate-500 mt-1">{tr('Vacía tu mente. El sistema clasifica, prioriza y arma bloques por energía.', 'Empty your mind. The system sorts, prioritizes and builds blocks by energy.')}</p>
        </div>
        <div className="flex items-center gap-2">
          {p.calendar && (
            <button
              type="button"
              onClick={() => void p.checkCalendar()}
              title={p.calendar.detalle || (p.calendar.estado === 'conectado' ? tr(`Google Calendar conectado: ${p.calendar.eventos} evento(s) este día se respetan al organizar.`, `Google Calendar connected: ${p.calendar.eventos} event(s) this day are respected when organizing.`) : '')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${p.calendar.estado === 'conectado' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : p.calendar.estado === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-white text-slate-500'}`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {p.calendar.estado === 'conectado' ? `Calendar · ${p.calendar.eventos}` : p.calendar.estado === 'error' ? tr('Calendar sin leer', 'Calendar unreadable') : tr('Calendar no conectado', 'Calendar not connected')}
            </button>
          )}
          <input
            type="date"
            value={p.date}
            onChange={(e) => p.setDate(e.target.value)}
            className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm outline-none focus:border-blue-300"
          />
          <button
            onClick={p.planDay}
            disabled={p.busy === 'plan' || openTasks.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {p.busy === 'plan' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            {tr('Organizar agenda automáticamente', 'Organize schedule automatically')}
          </button>
        </div>
      </header>

      {p.rescheduledCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {p.rescheduledCount === 1
            ? tr('1 tarea pendiente se incorporó automáticamente al siguiente espacio disponible.', '1 pending task was automatically moved to the next available slot.')
            : tr(`${p.rescheduledCount} tareas pendientes se incorporaron automáticamente a los siguientes espacios disponibles.`, `${p.rescheduledCount} pending tasks were automatically moved to the next available slots.`)}
        </div>
      )}

      {p.planNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2" role="status">
          <Check className="h-3.5 w-3.5 shrink-0" />
          {p.planNotice} {tr('La vista se movió al primer día con trabajo programado.', 'The view moved to the first day with scheduled work.')}
        </div>
      )}

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" aria-label={tr('Vista del planner', 'Planner view')}>
          {([
            ['day', tr('Día', 'Day'), Sunrise],
            ['list', tr('Lista', 'List'), List],
            ['kanban', 'Kanban', LayoutGrid],
            ['week', tr('Semana', 'Week'), Columns3],
            ['month', tr('Calendario', 'Calendar'), CalendarDays],
            // Sólo tiene sentido con más de una empresa alcanzable: en una
            // cuenta suelta sería una pestaña que repite lo mismo.
            ...(hayVariasEmpresas ? [['empresas', tr('Todas las empresas', 'All companies'), Network] as const] : []),
          ] as const).map(([value, label, Icon]) => <button key={value} type="button" onClick={() => setPlannerView(value)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold ${plannerView === value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}><Icon className="h-4 w-4" />{label}</button>)}
        </div>
        {(plannerView === 'week' || plannerView === 'month') && (
          <label className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600"><SlidersHorizontal className="h-4 w-4 text-slate-400" /><input type="checkbox" checked={compactCalendar} onChange={(event) => setCompactCalendar(event.target.checked)} /> {tr('Vista compacta', 'Compact view')}</label>
        )}
      </section>

      <AiDisclosure />

      {p.error && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{p.error}</div>}

      {(plannerView === 'week' || plannerView === 'month') && <PlannerCalendar view={plannerView} date={p.date} tasks={openTasks} clients={p.clients} compact={compactCalendar} timeZone={p.timeZone} onChangeDate={p.setDate} onSelectDate={(date) => { p.setDate(date); setPlannerView('day'); }} onEdit={openTaskEditor} />}

      {plannerView === 'empresas' && <PlannerTodasLasEmpresas />}

      {(plannerView === 'list' || plannerView === 'kanban') && (
        <PlannerBoard
          mode={plannerView}
          tasks={p.tasks}
          clients={p.clients}
          onEdit={openTaskEditor}
          onStart={p.startTask}
          onComplete={handleComplete}
          onPostpone={p.postponeTask}
          onDelete={p.deleteTask}
          onSetStatus={p.setStatus}
        />
      )}

      {topTask && (
        <section className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700">
            <Sparkles className="h-3.5 w-3.5" /> {tr('Empieza por esto', 'Start with this')}
            {inProgressTasks.length > 1 && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-blue-700 ring-1 ring-blue-200">
                {tr(`${inProgressTasks.length} en curso — las demás, abajo con su cronómetro`, `${inProgressTasks.length} in progress — the others are below with their timer`)}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-lg font-semibold text-slate-900">{topTask.title}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {topTask.client_ref && <span className="inline-flex items-center gap-1 font-medium">● {p.clients.find((c) => c.id === topTask.client_ref)?.nombre || tr('Cliente', 'Client')}</span>}
                {topTask.deadline && (() => {
                  const d = Math.ceil((new Date(topTask.deadline).getTime() - Date.now()) / 86_400_000);
                  return <span className={`inline-flex items-center gap-1 font-semibold ${d <= 1 ? 'text-red-600' : d <= 3 ? 'text-amber-600' : 'text-slate-500'}`}>⏰ {d <= 0 ? tr('Vence hoy', 'Due today') : d === 1 ? tr('Vence mañana', 'Due tomorrow') : tr(`Entrega en ${d} días`, `Due in ${d} days`)}</span>;
                })()}
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {learnedMinutes(topTask) ? tr(`~${learnedMinutes(topTask)} min (según tu historial)`, `~${learnedMinutes(topTask)} min (based on your history)`) : `~${topTask.estimated_minutes} min`}</span>
              </div>
              {learnedMinutes(topTask) && learnedMinutes(topTask)! > (topTask.estimated_minutes || 0) && (
                <p className="mt-1.5 text-[11px] text-amber-700">{tr('Ojo: tareas así te toman más de lo que crees — bloquea el tiempo real y arranca ya.', 'Heads up: tasks like this take longer than you think — block the real time and start now.')}</p>
              )}
            </div>
            <div className="shrink-0">
              {topTask.status === 'in_progress' && topTask.started_at ? (
                <div className="flex items-center gap-2">
                  <LiveTimer startedAt={topTask.started_at} estimatedMinutes={topTask.estimated_minutes} acumuladoMin={topTask.actual_minutes} />
                  <button onClick={() => p.pauseTask(topTask.id)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tr('Pausar', 'Pause')}</button>
                  <button onClick={() => handleComplete(topTask.id)} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">{tr('Finalizar', 'Finish')}</button>
                </div>
              ) : (
                <button onClick={() => p.startTask(topTask.id)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
                  {/* Con tiempo acumulado no es "iniciar": es continuar donde se
                      dejó, y decirlo evita el miedo a perder lo ya trabajado. */}
                  ▶ {topTask.status === 'in_progress' && (topTask.actual_minutes ?? 0) > 0 ? tr(`Continuar (${topTask.actual_minutes} min)`, `Continue (${topTask.actual_minutes} min)`) : tr('Iniciar ahora', 'Start now')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {plannerView === 'day' && <DayClientProgress tasks={p.tasks} clients={p.clients} date={p.date} />}

      {plannerView === 'day' && <DayAgendaSummary blocks={p.blocks} tasks={p.tasks} clients={p.clients} timeZone={p.timeZone} onComplete={handleComplete} onEdit={openTaskEditor} onEditBlock={p.updateBlock} onDeleteBlock={p.deleteBlock} />}

      {askingMinutes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3" role="dialog" aria-modal="true" aria-label={tr('Tiempo real de la tarea', 'Actual task time')} onClick={(e) => { if (e.target === e.currentTarget) setAskingMinutes(null); }}>
          <form
            onSubmit={async (e) => { e.preventDefault(); const minutes = Math.max(1, Math.round(Number(askingMinutes.value) || askingMinutes.estimated)); const id = askingMinutes.id; setAskingMinutes(null); await finishComplete(id, minutes); }}
            className="w-full max-w-sm rounded-2xl border border-blue-200 bg-white p-4 shadow-2xl"
          >
            <p className="text-sm font-semibold text-slate-900">{tr('¿Cuánto te tomó de verdad?', 'How long did it really take?')}</p>
            <p className="mt-1 text-xs text-slate-500 line-clamp-2">{askingMinutes.title}</p>
            <p className="mt-1 text-[11px] text-slate-400">{tr(`Estimado: ${askingMinutes.estimated} min. Con el dato real el planner aprende cuánto te toman las tareas y lo registra en Horas.`, `Estimated: ${askingMinutes.estimated} min. With the real number the planner learns how long your tasks take and logs it in Hours.`)}</p>
            <div className="mt-3 flex items-center gap-2">
              <input type="number" min={1} max={1440} autoFocus value={askingMinutes.value} onChange={(e) => setAskingMinutes({ ...askingMinutes, value: e.target.value })} className="w-28 rounded-lg border border-blue-200 px-2.5 py-2 text-sm" />
              <span className="text-xs text-slate-500">min</span>
              <div className="ml-auto flex gap-1">
                {[0.5, 1, 1.5, 2].map((factor) => <button key={factor} type="button" onClick={() => setAskingMinutes({ ...askingMinutes, value: String(Math.round(askingMinutes.estimated * factor)) })} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50">{factor === 1 ? tr('igual', 'same') : `×${factor}`}</button>)}
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setAskingMinutes(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tr('Cancelar', 'Cancel')}</button>
              <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">{tr('Finalizar y registrar', 'Finish and log')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Brain Dump */}
      <section className="rounded-2xl border border-[var(--line)] bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Brain dump</h2>
          <span className="text-xs text-slate-400">{tr('Escribe o pega lo que tengas que hacer. La IA detecta cliente, fecha, duración y prioridad, y cada tarea queda también en tu base de Notion.', 'Write or paste what you need to do. The AI detects client, date, duration and priority, and each task is also saved in your Notion database.')}</span>
        </div>
        <textarea
          value={dump}
          onChange={(e) => setDump(e.target.value)}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void submitDump(); }}
          placeholder={tr('Una tarea por línea, o un párrafo. Ej.:\n- Llamar a Juan mañana\n- Pagar impuestos el viernes\n- Crear landing para producto X', 'One task per line, or a paragraph. E.g.:\n- Call Juan tomorrow\n- Pay taxes on Friday\n- Build a landing page for product X')}
          className="mt-3 block w-full resize-none rounded-xl border border-[var(--line)] bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-300 focus:bg-white min-h-28"
        />
        {importInfo && <p className="mt-2 text-[11px] text-blue-700">{importInfo}</p>}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">{tr('⌘/Ctrl+Enter para interpretar.', '⌘/Ctrl+Enter to interpret.')}</span>
          <button
            onClick={submitDump}
            disabled={!dump.trim() || p.busy === 'classify' || importing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {p.busy === 'classify' || importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {tr('Interpretar', 'Interpret')}
          </button>
        </div>

        {/* Confirmación previa: nada se guarda hasta que la persona acepta. */}
        {drafts && drafts.length > 0 && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
            <p className="text-[11px] font-semibold text-blue-900">{tr(`Revisá lo detectado antes de crear las tareas (${drafts.length})`, `Review what was detected before creating the tasks (${drafts.length})`)}</p>
            <ul className="mt-2 space-y-2">
              {drafts.map((draft, index) => (
                <li key={`${draft.line}-${index}`} className="rounded-lg border border-blue-100 bg-white p-2.5">
                  <input
                    value={draft.title}
                    onChange={(event) => patchDraft(index, { title: event.target.value })}
                    aria-label={tr('Título de la tarea', 'Task title')}
                    className="block w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-blue-400"
                  />
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="text-[10px] font-medium text-slate-500">{tr('Cliente', 'Client')}
                      <select
                        value={draft.client_ref || ''}
                        onChange={(event) => patchDraft(index, { client_ref: event.target.value || null })}
                        className="mt-0.5 block rounded-md border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-blue-400"
                      >
                        <option value="">{tr('Sin cliente', 'No client')}</option>
                        {p.clients.map((client) => <option key={client.id} value={client.id}>{client.nombre}</option>)}
                      </select>
                    </label>
                    <label className="text-[10px] font-medium text-slate-500">{tr('Servicio', 'Service')}
                      <select
                        value={draft.service_ref || ''}
                        onChange={(event) => {
                          const serviceRef = event.target.value || null;
                          // El historial del servicio es el mejor predictor de
                          // duración: al elegirlo se propone lo que ha tomado de verdad.
                          const learned = serviceRef ? p.serviceAvgMinutes[serviceRef] : undefined;
                          patchDraft(index, { service_ref: serviceRef, ...(learned ? { detected_duration_min: learned } : {}) });
                        }}
                        className="mt-0.5 block rounded-md border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-blue-400"
                        title={tr('Con el servicio, la duración sale de lo que te ha tomado de verdad ese tipo de trabajo', 'With the service, the duration comes from how long that type of work has really taken you')}
                      >
                        <option value="">{tr('Sin servicio', 'No service')}</option>
                        {p.services.map((service) => <option key={service.id} value={service.id}>{service.nombre}{p.serviceAvgMinutes[service.id] ? ` · ~${p.serviceAvgMinutes[service.id]} min` : ''}</option>)}
                      </select>
                    </label>
                    <label className="text-[10px] font-medium text-slate-500">{tr('Fecha de entrega', 'Due date')}
                      <input
                        type="date"
                        value={draft.scheduled_for?.slice(0, 10) || draft.detected_deadline?.slice(0, 10) || ''}
                        onChange={(event) => patchDraft(index, { scheduled_for: event.target.value || null, detected_deadline: event.target.value || null })}
                        className="mt-0.5 block rounded-md border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-blue-400"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-slate-500">{tr('Duración (min)', 'Duration (min)')}
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={draft.detected_duration_min}
                        onChange={(event) => patchDraft(index, { detected_duration_min: Number(event.target.value) })}
                        className="mt-0.5 block w-24 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-blue-400"
                      />
                    </label>
                    <button
                      onClick={() => setDrafts((prev) => (prev?.filter((_, i) => i !== index) ?? null))}
                      className="ml-auto rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600"
                    >
                      {tr('Descartar', 'Discard')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button onClick={() => setDrafts(null)} className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-white">{tr('Cancelar', 'Cancel')}</button>
              <button
                onClick={confirmDrafts}
                disabled={p.busy === 'classify'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {p.busy === 'classify' && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {tr('Confirmar y crear', 'Confirm and create')}
              </button>
            </div>
          </div>
        )}
      </section>

      {completionNotice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {completionNotice}
        </div>
      )}

      {/* Híbrido: Prioridades (izquierda) + Agenda del día (derecha), lado a lado en pantallas grandes */}
      {/* Las prioridades necesitan ancho para leer el título completo: 3/5 del
          espacio para ellas y 2/5 para la agenda del día. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
      {/* Timeline of blocks */}
      {plannerView === 'day' && <section className="lg:order-2">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500">{tr('Tu agenda del ', 'Your schedule for ')}{new Date(p.date + 'T00:00').toLocaleDateString(intl, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-slate-400">{p.blocks.length} {tr('bloques', 'blocks')}</span>
            <button onClick={() => setShowBlockForm((value) => !value)} className="text-xs font-semibold text-blue-700 hover:text-blue-900">{showBlockForm ? tr('Cancelar', 'Cancel') : tr('+ Bloque protegido', '+ Protected block')}</button>
          </div>
        </div>
        <p className="mb-3 text-[11px] text-slate-400">{tr('Esto sí es horario: cada bloque tiene una hora fija. "Organizar agenda automáticamente" puede moverlos, excepto los marcados ', 'This one is a real schedule: each block has a fixed time. "Organize schedule automatically" can move them, except those marked ')}<span className="inline-flex items-center gap-0.5 text-amber-700"><Lock className="h-2.5 w-2.5" />{tr('Protegido', 'Protected')}</span>.</p>
        {showBlockForm && (
          <form onSubmit={createProtectedBlock} className="mb-3 grid gap-2 rounded-2xl border border-blue-200 bg-blue-50 p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
            <label className="text-xs text-slate-600">{tr('Evento o compromiso', 'Event or commitment')}
              <input value={blockTitle} onChange={(event) => setBlockTitle(event.target.value)} required placeholder={tr('Ej. reunión con cliente', 'E.g. client meeting')} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" />
            </label>
            <label className="text-xs text-slate-600">{tr('Inicio', 'Start')}
              <input type="time" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} required className="mt-1 block rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" />
            </label>
            <label className="text-xs text-slate-600">{tr('Fin', 'End')}
              <input type="time" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} required className="mt-1 block rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" />
            </label>
            <fieldset className="sm:col-span-4 rounded-lg border border-blue-200 bg-white p-3">
              <legend className="px-1 text-xs text-slate-600">{tr('Repetir', 'Repeat')}</legend>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-slate-500">{tr('Días:', 'Days:')}</span>
                {[[tr('D', 'S'), 0], [tr('L', 'M'), 1], [tr('M', 'T'), 2], [tr('X', 'W'), 3], [tr('J', 'T'), 4], [tr('V', 'F'), 5], [tr('S', 'S'), 6]].map(([label, day]) => (
                  <button
                    type="button"
                    key={String(day)}
                    onClick={() => setBlockRepeatDays((prev) => prev.includes(Number(day)) ? prev.filter((v) => v !== Number(day)) : [...prev, Number(day)].sort())}
                    className={`h-8 w-8 rounded-full text-xs font-semibold ${blockRepeatDays.includes(Number(day)) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                  >{label}</button>
                ))}
                <label className="ml-2 text-xs text-slate-600">{tr('Hasta', 'Until')}
                  <input type="date" disabled={!blockRepeatDays.length} value={blockRepeatUntil} onChange={(event) => setBlockRepeatUntil(event.target.value)} className="ml-2 rounded border border-blue-200 px-2 py-1 disabled:opacity-50" />
                </label>
              </div>
              <p className="mt-2 text-[10px] text-slate-500">
                {blockRepeatDays.length
                  ? tr(`Se crea el bloque cada semana en los días elegidos, a la misma hora, ${blockRepeatUntil ? `hasta ${blockRepeatUntil}` : 'por los próximos 90 días'}.`, `The block is created every week on the chosen days, at the same time, ${blockRepeatUntil ? `until ${blockRepeatUntil}` : 'for the next 90 days'}.`)
                  : tr('Sin días marcados = bloque único para el día seleccionado.', 'No days selected = single block for the selected day.')}
              </p>
            </fieldset>
            <button type="submit" disabled={p.busy === 'block' || blockEnd <= blockStart} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50">{p.busy === 'block' ? tr('Guardando…', 'Saving…') : tr('Proteger', 'Protect')}</button>
            <p className="sm:col-span-4 text-[11px] text-blue-800">{tr('Este bloque queda protegido: el planificador no lo moverá al reorganizar tu día.', 'This block is protected: the planner won\'t move it when reorganizing your day.')}</p>
          </form>
        )}
        {p.blocks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white p-6 text-center text-sm text-slate-500">
            {tr('Sin bloques aún. Presiona ', 'No blocks yet. Press ')}<span className="font-semibold text-slate-700">{tr('Organizar agenda automáticamente', 'Organize schedule automatically')}</span>{tr(' para que el planificador arme el horario.', ' so the planner builds your schedule.')}
          </div>
        ) : (
          <ul className="space-y-2">
            {p.blocks.map((b) => <BlockRow key={b.id} block={b} tasks={p.tasks} clients={p.clients} timeZone={p.timeZone} onComplete={handleComplete} onEdit={openTaskEditor} onEditBlock={p.updateBlock} onDeleteBlock={p.deleteBlock} />)}
          </ul>
        )}
      </section>}

      {/* Tasks queue */}
      <section className="lg:order-1">
        <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500">{tr('Prioridades', 'Priorities')} · {tr('Pareto 80/20', 'Pareto 80/20')} · {openTasks.length}</h2><span className="text-[11px] text-slate-400">{tr('Ordenadas por impacto, no por orden de llegada: ataca primero las de arriba — son el 20% que mueve el 80% de la aguja.', 'Sorted by impact, not by arrival order: tackle the ones at the top first — they are the 20% that moves 80% of the needle.')}</span></div>
        {taskSaveNotice && <div className="mb-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">{taskSaveNotice}</div>}
        {editingTask && (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-3" role="dialog" aria-modal="true" aria-label={tr('Detalle de la tarea', 'Task details')} onClick={(e) => { if (e.target === e.currentTarget) setEditingTask(null); }}>
          <form onSubmit={saveTaskEditor} className="my-6 w-full max-w-3xl rounded-2xl border border-blue-200 bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{editingTask.title}</p><p className="text-[11px] text-slate-600">
              {tr('Ábrela para interactuar: inicia/finaliza, dale contexto a la IA y ajusta lo que necesites.', 'Open it to interact: start/finish, give the AI context and adjust whatever you need.')}
              {/* Quién la creó: con varias personas en la empresa, saberlo evita
                  tener que preguntar por chat de dónde salió una tarea. */}
              {editingTask.created_by && personas.length > 1 && (
                <span className="ml-1 text-slate-500">· {tr('Creada por', 'Created by')} {personas.find((persona) => persona.user_id === editingTask.created_by)?.email ?? tr('otra persona', 'someone else')}</span>
              )}
            </p></div><button type="button" onClick={() => setEditingTask(null)} className="text-slate-500 hover:text-slate-900" aria-label={tr('Cerrar', 'Close')}><X className="h-4 w-4" /></button></div>
            {/* Acciones rápidas */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {editingTask.status === 'in_progress' && editingTask.started_at
                ? <>
                    <LiveTimer startedAt={editingTask.started_at} estimatedMinutes={editingTask.estimated_minutes} acumuladoMin={editingTask.actual_minutes} />
                    <button type="button" onClick={async () => { await p.pauseTask(editingTask.id); setEditingTask(null); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tr('Pausar', 'Pause')}</button>
                    <button type="button" onClick={async () => { await handleComplete(editingTask.id); setEditingTask(null); }} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">{tr('Finalizar y registrar tiempo', 'Finish and log time')}</button>
                  </>
                : <button type="button" onClick={async () => { await p.startTask(editingTask.id); setEditingTask(null); }} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    ▶ {editingTask.status === 'in_progress' && (editingTask.actual_minutes ?? 0) > 0 ? tr(`Continuar (llevas ${editingTask.actual_minutes} min)`, `Continue (${editingTask.actual_minutes} min so far)`) : tr('Iniciar ahora', 'Start now')}
                  </button>}
              <button type="button" onClick={async () => { await p.postponeTask(editingTask.id); setEditingTask(null); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tr('Posponer a mañana', 'Postpone to tomorrow')}</button>
              {/* Responsable: con varias personas en la misma empresa, una tarea
                  sin dueño no es de nadie. Sólo aparece si hay a quién asignar. */}
              {personas.length > 1 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">{tr('Responsable', 'Owner')}
                  <select
                    value={editingTask.responsable_user_id ?? ''}
                    onChange={async (event) => {
                      const valor = event.target.value || null;
                      setEditingTask({ ...editingTask, responsable_user_id: valor });
                      await p.setResponsable(editingTask.id, valor);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">{tr('Sin asignar', 'Unassigned')}</option>
                    {personas.map((persona) => <option key={persona.user_id} value={persona.user_id}>{persona.email}</option>)}
                  </select>
                </label>
              )}
              {/* El estado sólo se podía cambiar arrastrando en el kanban, que
                  no existe en pantalla táctil. Aquí es un control normal. */}
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">{tr('Estado', 'Status')}
                <select
                  value={editingTask.status}
                  onChange={async (event) => {
                    const status = event.target.value as PlannerTask['status'];
                    setEditingTask({ ...editingTask, status });
                    await p.setStatus(editingTask.id, status);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{tr(label[0], label[1])}</option>)}
                </select>
              </label>
              <button type="button" onClick={async () => { const id = editingTask.id; setEditingTask(null); await p.deleteTask(id); }} className="ml-auto rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">{tr('Eliminar', 'Delete')}</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="sm:col-span-2 lg:col-span-4 text-xs text-slate-600">{tr('Tarea', 'Task')}<input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /></label>
              <label className="sm:col-span-2 lg:col-span-4 text-xs text-slate-600">{tr('Detalles / contexto para la IA', 'Details / context for the AI')}<textarea value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} rows={3} placeholder={tr("Qué implica la tarea, links, criterios de 'listo', a quién entregar… entre más contexto, mejor te ayuda el asistente.", "What the task involves, links, 'done' criteria, who to hand it to… the more context, the better the assistant helps.")} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /></label>
              <label className="text-xs text-slate-600">{tr('Programar desde', 'Schedule from')}<input type="date" value={taskDate} onChange={(event) => setTaskDate(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /><span className="mt-1 block text-[10px] text-slate-400">{tr('Déjala vacía para que la IA la ubique lo antes posible.', 'Leave it empty so the AI places it as soon as possible.')}</span></label>
              <label className="text-xs text-slate-600">{tr('Hora fija (opcional)', 'Fixed time (optional)')}<input type="time" value={taskTime} onChange={(event) => setTaskTime(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /><span className="mt-1 block text-[10px] text-slate-400">{tr('Con hora, no se moverá sola.', 'With a time, it won\'t move on its own.')}</span></label>
              <label className="text-xs text-slate-600">{tr('Fecha de entrega', 'Due date')}<input type="date" value={taskDeadline} onChange={(event) => setTaskDeadline(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /></label>
              <label className="text-xs text-slate-600">{tr('Prioridad', 'Priority')}<select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as PlannerTask['priority'])} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm"><option value="low">{tr('Baja', 'Low')}</option><option value="medium">{tr('Media', 'Medium')}</option><option value="high">{tr('Alta', 'High')}</option><option value="urgent">{tr('Urgente', 'Urgent')}</option></select></label>
              <label className="text-xs text-slate-600">{tr('Impacto financiero', 'Financial impact')}<select value={taskFinancialImpact} onChange={(event) => setTaskFinancialImpact(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{scoreOptions.map(([value, label, en]) => <option key={value} value={value}>{value} · {tr(label, en)}</option>)}</select></label>
              <label className="text-xs text-slate-600">{tr('Impacto cliente', 'Client impact')}<select value={taskClientImpact} onChange={(event) => setTaskClientImpact(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{scoreOptions.map(([value, label, en]) => <option key={value} value={value}>{value} · {tr(label, en)}</option>)}</select></label>
              <label className="text-xs text-slate-600">{tr('Riesgo al aplazar', 'Risk of postponing')}<select value={taskRiskScore} onChange={(event) => setTaskRiskScore(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{scoreOptions.map(([value, label, en]) => <option key={value} value={value}>{value} · {tr(label, en)}</option>)}</select></label>
              <label className="text-xs text-slate-600">{tr('Facilidad de ejecución', 'Ease of execution')}<select value={taskExecutionEase} onChange={(event) => setTaskExecutionEase(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{scoreOptions.map(([value, label, en]) => <option key={value} value={value}>{value} · {tr(label, en)}</option>)}</select></label>
              <label className="sm:col-span-2 text-xs text-slate-600">{tr('Depende de (solo se agenda al completar estas tareas)', 'Depends on (only scheduled once these tasks are completed)')}<select multiple value={taskDependencies} onChange={(event) => setTaskDependencies(Array.from(event.target.selectedOptions, (option) => option.value))} className="mt-1 block min-h-20 w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{openTasks.filter((task) => task.id !== editingTask.id).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><span className="mt-1 block text-[10px] text-slate-400">{tr('Usa Ctrl/Cmd para seleccionar varias.', 'Use Ctrl/Cmd to select several.')}</span></label>
              <label className="text-xs text-slate-600">{tr('Categoría', 'Category')}<select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value as PlannerCategory)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm">{Object.entries(categoryMeta).map(([value, meta]) => <option key={value} value={value}>{tr(meta.label, meta.en)}</option>)}</select></label>
              <label className="text-xs text-slate-600">{tr('Cliente', 'Client')}<select value={taskClientId} onChange={(event) => setTaskClientId(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm"><option value="">{tr('Sin cliente', 'No client')}</option>{p.clients.map((client) => <option key={client.id} value={client.id}>{client.nombre}</option>)}</select></label>
              <label className="text-xs text-slate-600">{tr('Servicio para horas', 'Service for hours')}<select value={taskServiceId} onChange={(event) => setTaskServiceId(event.target.value)} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm"><option value="">{tr('No registrar al terminar', 'Don\'t log when finished')}</option>{p.services.map((service) => <option key={service.id} value={service.id}>{service.nombre}</option>)}</select><span className="mt-1 block text-[10px] text-slate-400">{tr('Con cliente y servicio, el cronómetro crea la hora automáticamente al completar.', 'With a client and service, the timer creates the hour entry automatically on completion.')}</span></label>
              <label className="text-xs text-slate-600">{tr('Duración estimada (min)', 'Estimated duration (min)')}<input type="number" min="5" step="5" value={taskEstimatedMinutes} onChange={(event) => setTaskEstimatedMinutes(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /></label>
              <label className="text-xs text-slate-600">{tr('Tiempo dedicado (min)', 'Time spent (min)')}<input type="number" min="0" step="5" value={taskActualMinutes} onChange={(event) => setTaskActualMinutes(event.target.value === '' ? '' : Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm outline-none focus:border-blue-500" /></label>
              <label className="flex items-end gap-2 pb-2 text-xs text-slate-700"><input type="checkbox" checked={taskProtected} disabled={!taskTime} onChange={(event) => setTaskProtected(event.target.checked)} className="h-4 w-4 rounded border-blue-300 text-blue-600" /><span>{tr('Bloque protegido', 'Protected block')}</span></label>
              <fieldset className="sm:col-span-2 lg:col-span-4 rounded-lg border border-blue-200 bg-white p-3"><legend className="px-1 text-xs text-slate-600">{tr('Repetir semanalmente', 'Repeat weekly')}</legend><p className="mb-2 text-[10px] text-slate-500">{tr('Elige los días. Se crearán bloques protegidos desde “Programar desde” hasta la fecha final (o durante los próximos 90 días).', 'Pick the days. Protected blocks will be created from “Schedule from” until the end date (or for the next 90 days).')}</p><div className="flex flex-wrap gap-2">{[[tr('D', 'S'),0],[tr('L', 'M'),1],[tr('M', 'T'),2],[tr('X', 'W'),3],[tr('J', 'T'),4],[tr('V', 'F'),5],[tr('S', 'S'),6]].map(([label, day]) => <button type="button" key={String(day)} onClick={() => setTaskRepeatDays((days) => days.includes(Number(day)) ? days.filter((value) => value !== Number(day)) : [...days, Number(day)].sort())} className={`h-8 w-8 rounded-full text-xs font-semibold ${taskRepeatDays.includes(Number(day)) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{label}</button>)}<label className="ml-2 text-xs text-slate-600">{tr('Hasta', 'Until')}<input type="date" disabled={!taskRepeatDays.length} value={taskRepeatUntil} onChange={(event) => setTaskRepeatUntil(event.target.value)} className="ml-2 rounded border border-blue-200 px-2 py-1" /></label><label className="ml-auto flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={taskSyncGoogle} disabled={!taskDate || !taskTime} onChange={(event) => setTaskSyncGoogle(event.target.checked)} /> {tr('Sincronizar con Google Calendar', 'Sync with Google Calendar')}</label></div></fieldset>
              <div className="flex items-end gap-2"><button type="submit" disabled={p.busy === 'task'} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50">{p.busy === 'task' ? tr('Guardando…', 'Saving…') : tr('Guardar tarea', 'Save task')}</button><button type="button" onClick={() => setEditingTask(null)} className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tr('Cancelar', 'Cancel')}</button></div>
            </div>
          </form>
          </div>
        )}
        {openTasks.length === 0 ? (
          <p className="text-xs text-slate-400 italic">{tr('Bandeja vacía.', 'Inbox empty.')}</p>
        ) : (
          <ul className="space-y-1.5">
            {rankedTasks.map((t) => <TaskRow key={t.id} task={t} today={hoy} clientName={p.clients.find((client) => client.id === t.client_ref)?.nombre} isProtected={p.blocks.some((block) => block.task_ids?.includes(t.id) && block.protected)} onEdit={openTaskEditor} onStart={p.startTask} onPause={p.pauseTask} onComplete={handleComplete} onPostpone={async (id) => { await p.postponeTask(id); setTaskSaveNotice(tr('Tarea reprogramada para mañana.', 'Task rescheduled for tomorrow.')); setTimeout(() => setTaskSaveNotice(null), 2500); }} onDelete={p.deleteTask} />)}
          </ul>
        )}
      </section>
      </div>

      {completedToday.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">{tr('Completado hoy', 'Completed today')} · {completedToday.length}</h2>
          <ul className="space-y-1">
            {completedToday.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-sm text-slate-400 line-through px-2">
                <Check className="h-3.5 w-3.5 text-emerald-500" /> {t.title}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function DayAgendaSummary({ blocks, tasks, clients, timeZone, onComplete, onEdit, onEditBlock, onDeleteBlock }: { blocks: PlannerBlock[]; tasks: PlannerTask[]; clients: Array<{ id: string; nombre: string }>; timeZone: string; onComplete: (id: string) => void; onEdit?: (task: PlannerTask) => void; onEditBlock?: (id: string, input: BlockEditInput) => Promise<void>; onDeleteBlock?: (id: string, scope: 'one' | 'series') => Promise<unknown> }) {
  const tr = useTr();
  return <section className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-blue-950">{tr('Agenda de hoy', 'Today\'s schedule')}</h2><p className="mt-0.5 text-[11px] text-blue-800">{tr('Tus tareas ya asignadas aparecen aquí en su hora; el detalle completo continúa más abajo.', 'Your already assigned tasks appear here at their time; the full detail continues below.')}</p></div><span className="rounded-full bg-white px-2 py-1 text-xs font-semibold text-blue-700">{blocks.length} {tr('bloques', 'blocks')}</span></div>
    {blocks.length ? <ul className="mt-3 space-y-2">{blocks.map((block) => <BlockRow key={block.id} block={block} tasks={tasks} clients={clients} timeZone={timeZone} onComplete={onComplete} onEdit={onEdit} onEditBlock={onEditBlock} onDeleteBlock={onDeleteBlock} />)}</ul> : <p className="mt-3 rounded-xl border border-dashed border-blue-200 bg-white px-3 py-3 text-xs text-slate-500">{tr('Aún no hay tareas con horario. Usa “Organizar agenda automáticamente” para asignarlas.', 'There are no scheduled tasks yet. Use “Organize schedule automatically” to assign them.')}</p>}
  </section>;
}

function PlannerCalendar({ view, date, tasks, clients, compact, timeZone, onChangeDate, onSelectDate, onEdit }: {
  view: 'week' | 'month'; date: string; tasks: PlannerTask[]; clients: Array<{ id: string; nombre: string }>;
  compact: boolean; timeZone: string; onChangeDate: (date: string) => void; onSelectDate: (date: string) => void; onEdit: (task: PlannerTask) => void;
}) {
  const tr = useTr();
  const intl = intlLocale(useLocale());
  const selected = new Date(`${date}T00:00:00`);
  const mondayOffset = (selected.getDay() + 6) % 7;
  const weekStart = addDays(selected, -mondayOffset);
  const monthStart = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const monthGridStart = addDays(monthStart, -((monthStart.getDay() + 6) % 7));
  const days = view === 'week' ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)) : Array.from({ length: 42 }, (_, index) => addDays(monthGridStart, index));
  const [rangeBlocks, setRangeBlocks] = useState<PlannerBlock[]>([]);
  const [detailDate, setDetailDate] = useState<string | null>(null);
  const rangeStart = toDateKey(days[0]);
  const rangeEnd = toDateKey(addDays(days[days.length - 1], 1));
  // Tasks receive a new `scheduled_for` value after every automatic rebuild.
  // Reload the matching blocks at the same time; otherwise the calendar keeps
  // rendering the pre-rebuild range until the whole page is refreshed.
  useEffect(() => { void plannerService.listBlocksRange(rangeStart, rangeEnd).then(setRangeBlocks); }, [rangeStart, rangeEnd, tasks]);
  const tasksFor = (key: string) => tasks.filter((task) => {
    if ((task.scheduled_for || task.deadline || '').slice(0, 10) === key) return true;
    return rangeBlocks.some((block) => isoDateInTimeZone(block.starts_at, timeZone) === key && block.task_ids?.includes(task.id));
  });
  const timeFor = (task: PlannerTask, key: string) => rangeBlocks.find((block) => isoDateInTimeZone(block.starts_at, timeZone) === key && block.task_ids?.includes(task.id))?.starts_at;
  const detailTasks = detailDate ? tasksFor(detailDate) : [];
  const moveRange = (direction: -1 | 1) => {
    const target = new Date(selected);
    if (view === 'week') target.setDate(target.getDate() + (direction * 7));
    else {
      target.setDate(1);
      target.setMonth(target.getMonth() + direction);
    }
    onChangeDate(toDateKey(target));
  };

  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><h2 className="text-sm font-semibold text-slate-900">{view === 'week' ? tr('Vista semanal', 'Weekly view') : selected.toLocaleDateString(intl, { month: 'long', year: 'numeric' })}</h2><p className="text-[11px] text-slate-500">{tr('Navega por semanas o meses y selecciona un día para abrir su agenda.', 'Browse by week or month and select a day to open its schedule.')}</p></div><div className="flex items-center gap-1"><button type="button" onClick={() => moveRange(-1)} aria-label={view === 'week' ? tr('Semana anterior', 'Previous week') : tr('Mes anterior', 'Previous month')} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><ChevronLeft className="h-4 w-4" /></button><button type="button" onClick={() => moveRange(1)} aria-label={view === 'week' ? tr('Semana siguiente', 'Next week') : tr('Mes siguiente', 'Next month')} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><ChevronRight className="h-4 w-4" /></button></div></div>
    <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">{[tr('Lun', 'Mon'), tr('Mar', 'Tue'), tr('Mié', 'Wed'), tr('Jue', 'Thu'), tr('Vie', 'Fri'), tr('Sáb', 'Sat'), tr('Dom', 'Sun')].map((label) => <div key={label} className="px-1 py-2 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</div>)}</div>
    <div className="grid grid-cols-7">
      {days.map((day) => {
        const key = toDateKey(day);
        const dayTasks = tasksFor(key);
        const outsideMonth = view === 'month' && day.getMonth() !== selected.getMonth();
        return <div key={key} className={`min-w-0 border-b border-r border-slate-100 p-1.5 ${compact ? 'min-h-24' : 'min-h-32'} ${outsideMonth ? 'bg-slate-50/70' : 'bg-white'}`}>
          <button type="button" onClick={() => onSelectDate(key)} className={`mb-1 grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${key === date ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'}`} aria-label={tr(`Abrir agenda del ${key}`, `Open schedule for ${key}`)}>{day.getDate()}</button>
          <div className="space-y-1">{dayTasks.slice(0, compact ? 2 : 4).map((task) => {
            const client = clients.find((item) => item.id === task.client_ref);
            const time = timeFor(task, key);
            return <button key={task.id} type="button" onClick={() => onEdit(task)} title={`${task.title}${client ? ` · ${client.nombre}` : ''}`} className={`block w-full break-words rounded-md border px-1.5 py-1 text-left text-[10px] font-medium leading-tight ${client ? clientTone(task.client_ref) : categoryMeta[task.category].tone}`}>{time ? <span className="mr-1 opacity-70">{fmtTime(time, timeZone)}</span> : null}<span className="line-clamp-2">{task.title}</span></button>;
          })}{dayTasks.length > 0 && <button type="button" onClick={() => setDetailDate(key)} className="w-full rounded-md bg-slate-100 px-1.5 py-1 text-left text-[9px] font-semibold text-blue-700 hover:bg-blue-50">{tr('Ver agenda', 'View schedule')} ({dayTasks.length})</button>}</div>
        </div>;
      })}
    </div>
    {detailDate && <div className="fixed inset-0 z-50 flex items-end bg-slate-950/35 p-3 sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label={tr('Tareas del día', 'Tasks of the day')}>
      <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{tr('Tareas programadas', 'Scheduled tasks')}</p><p className="mt-0.5 text-xs text-slate-500">{new Date(`${detailDate}T12:00:00`).toLocaleDateString(intl, { weekday: 'long', day: 'numeric', month: 'long' })} · {detailTasks.length} {tr('tareas', 'tasks')}</p></div><button type="button" onClick={() => setDetailDate(null)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={tr('Cerrar', 'Close')}><X className="h-4 w-4" /></button></div>
        <ul className="mt-4 space-y-2">{detailTasks.map((task) => { const client = clients.find((item) => item.id === task.client_ref); const time = timeFor(task, detailDate); return <li key={task.id}><button type="button" onClick={() => { setDetailDate(null); onEdit(task); }} className="w-full rounded-xl border border-slate-200 p-3 text-left hover:border-blue-300 hover:bg-blue-50"><div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-slate-900">{task.title}</span>{time && <span className="shrink-0 text-xs font-semibold text-blue-700">{fmtTime(time, timeZone)}</span>}</div><p className="mt-1 text-xs text-slate-500">{client?.nombre || tr(categoryMeta[task.category].label, categoryMeta[task.category].en)} · {task.estimated_minutes} min</p></button></li>; })}</ul>
      </div>
    </div>}
  </section>;
}

type BlockEditInput = { title: string; date: string; start_time: string; end_time: string; protected: boolean; notes?: string | null };

function BlockRow({ block, tasks, clients, timeZone, onComplete, onEdit, onEditBlock, onDeleteBlock }: { block: PlannerBlock; tasks: PlannerTask[]; clients: Array<{ id: string; nombre: string }>; timeZone?: string; onComplete: (id: string) => void; onEdit?: (task: PlannerTask) => void; onEditBlock?: (id: string, input: BlockEditInput) => Promise<void>; onDeleteBlock?: (id: string, scope: 'one' | 'series') => Promise<unknown> }) {
  const tr = useTr();
  const meta = categoryMeta[block.category];
  const linked = tasks.filter((t) => block.task_ids?.includes(t.id));
  // Sólo los bloques creados a mano (reuniones, horas protegidas) se editan o
  // borran aquí. Los bloques de tareas se manejan desde la tarea; los de
  // Google Calendar, desde Google.
  // Editable/eliminable: todo bloque que no sea una colocación automática
  // sin proteger (esas se rehacen con "Organizar agenda"). Incluye los
  // bloques manuales, los de tarea con hora fija y los de tareas recurrentes.
  const editable = (block.protected || ['manual', 'task', 'recurrence'].includes(block.source)) && !!onEditBlock && !!onDeleteBlock;
  const zone = timeZone || 'America/Bogota';
  const isRecurring = (block.recurrence_days?.length ?? 0) > 0 || block.source === 'recurrence';
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [title, setTitle] = useState(block.title);
  const [start, setStart] = useState(() => localHm(block.starts_at, zone));
  const [end, setEnd] = useState(() => localHm(block.ends_at, zone));
  const [isProtected, setIsProtected] = useState(block.protected);
  const [saving, setSaving] = useState(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || end <= start || !onEditBlock) return;
    setSaving(true);
    try {
      await onEditBlock(block.id, { title, date: isoDateInTimeZone(block.starts_at, zone), start_time: start, end_time: end, protected: isProtected, notes: block.notes });
      setEditing(false);
    } finally { setSaving(false); }
  };
  if (editing) {
    return (
      <li className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
        <form onSubmit={save} className="space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="block w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-sm" placeholder={tr('Título del bloque', 'Block title')} />
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <label>{tr('Desde', 'From')} <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="ml-1 rounded-lg border border-blue-200 bg-white px-2 py-1.5 text-sm" /></label>
            <label>{tr('Hasta', 'To')} <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="ml-1 rounded-lg border border-blue-200 bg-white px-2 py-1.5 text-sm" /></label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={isProtected} onChange={(e) => setIsProtected(e.target.checked)} /> {tr('Protegido (no se mueve al reorganizar)', 'Protected (doesn\'t move when reorganizing)')}</label>
          </div>
          {isRecurring && <p className="text-[11px] text-slate-500">{tr('Esto cambia sólo la ocurrencia de este día, no toda la serie.', 'This only changes this day\'s occurrence, not the whole series.')}</p>}
          <div className="flex items-center gap-2">
            <button type="submit" disabled={saving || !title.trim() || end <= start} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{tr('Guardar', 'Save')}</button>
            <button type="button" onClick={() => { setEditing(false); setTitle(block.title); setStart(localHm(block.starts_at, zone)); setEnd(localHm(block.ends_at, zone)); setIsProtected(block.protected); }} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tr('Cancelar', 'Cancel')}</button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="group rounded-2xl border border-[var(--line)] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex flex-col items-center min-w-[56px] pt-0.5">
            <span className="text-sm font-semibold text-slate-900">{fmtTime(block.starts_at, timeZone)}</span>
            <span className="text-[10px] text-slate-400">{fmtTime(block.ends_at, timeZone)}</span>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.tone}`}>{tr(meta.label, meta.en)}</span>
              <p className="text-sm font-semibold text-slate-900">{block.title}</p>
              {linked[0]?.client_ref && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${clientTone(linked[0].client_ref)}`}>● {clients.find((client) => client.id === linked[0].client_ref)?.nombre || tr('Cliente', 'Client')}</span>}
              {block.protected && (
                <span title={tr('Bloque protegido: no se moverá al reorganizar el día.', 'Protected block: it won\'t move when the day is reorganized.')} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] border-amber-200 bg-amber-50 text-amber-700">
                  <Lock className="h-3 w-3" /> {tr('Protegido', 'Protected')}
                </span>
              )}
            </div>
            {block.notes && <p className="text-xs text-slate-500 mt-1 italic">{block.notes}</p>}
            {confirmingDelete && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-800">
                <span>{isRecurring ? tr('¿Eliminar este bloque?', 'Delete this block?') : tr('¿Eliminar el bloque?', 'Delete the block?')}{linked.length ? tr(' La tarea no se borra: vuelve a la lista sin hora fija.', ' The task isn\'t deleted: it goes back to the list without a fixed time.') : ''}</span>
                <button type="button" onClick={async () => { await onDeleteBlock?.(block.id, 'one'); setConfirmingDelete(false); }} className="rounded-md bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700">{isRecurring ? tr('Sólo este día', 'Only this day') : tr('Eliminar', 'Delete')}</button>
                {isRecurring && <button type="button" onClick={async () => { await onDeleteBlock?.(block.id, 'series'); setConfirmingDelete(false); }} className="rounded-md border border-red-300 bg-white px-2 py-1 font-semibold text-red-700 hover:bg-red-100">{tr('Este y los siguientes', 'This and following')}</button>}
                <button type="button" onClick={() => setConfirmingDelete(false)} className="rounded-md px-2 py-1 font-semibold text-slate-600 hover:bg-white">{tr('Cancelar', 'Cancel')}</button>
              </div>
            )}
            {linked.length > 0 && (
              <ul className="mt-2 space-y-1">
                {linked.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-xs text-slate-600">
                    <button onClick={() => onComplete(t.id)} title={tr('Completar', 'Complete')} className="grid h-4 w-4 shrink-0 place-items-center rounded border border-slate-300 hover:border-emerald-400 hover:bg-emerald-50"><Check className="h-2.5 w-2.5 text-transparent hover:text-emerald-500" /></button>
                    <button type="button" onClick={() => onEdit?.(t)} className="min-w-0 flex-1 truncate text-left hover:text-blue-700" title={tr('Abrir tarea', 'Open task')}>{t.title}</button>
                    <span className="shrink-0 text-slate-300">· {t.estimated_minutes}m</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {editable && !confirmingDelete && (
          <div className="flex shrink-0 items-center gap-1 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
            <button type="button" onClick={() => setEditing(true)} aria-label={tr('Editar bloque', 'Edit block')} title={tr('Editar bloque', 'Edit block')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"><Edit2 className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => setConfirmingDelete(true)} aria-label={tr('Eliminar bloque', 'Delete block')} title={tr('Eliminar bloque', 'Delete block')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Cronómetro real de la tarea en curso. Antes sólo se mostraba la hora de
 * inicio, así que el tiempo transcurrido había que calcularlo mentalmente.
 */
function LiveTimer({ startedAt, estimatedMinutes, acumuladoMin }: { startedAt: string; estimatedMinutes: number; acumuladoMin?: number | null }) {
  const tr = useTr();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  // El cronómetro muestra el TOTAL de la tarea (tramos anteriores + el actual),
  // que es el número que la persona espera después de una pausa.
  const elapsedSeconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
    + Math.max(0, Math.round((acumuladoMin ?? 0) * 60));
  const hh = Math.floor(elapsedSeconds / 3600);
  const mm = Math.floor((elapsedSeconds % 3600) / 60);
  const ss = elapsedSeconds % 60;
  const overrun = elapsedSeconds / 60 > estimatedMinutes;
  return (
    <span
      title={tr(`Estimado ${estimatedMinutes} min`, `Estimated ${estimatedMinutes} min`)}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${overrun ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}
    >
      <Clock className="h-3 w-3" aria-hidden />
      {hh > 0 ? `${hh}:` : ''}{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
      <span className="font-sans font-normal opacity-70">/ {tr('est.', 'est.')} {estimatedMinutes}m</span>
    </span>
  );
}

/**
 * Las tareas abiertas de todas las empresas alcanzables, agrupadas por empresa.
 *
 * Los datos vienen de una función de base (`planner_tasks_todas_las_empresas`)
 * y no de una consulta normal: desde el navegador la RLS devuelve sólo la
 * cuenta activa, a propósito, porque el resto de la aplicación asume que lo que
 * llega es "lo mío". Ésta es la excepción explícita — y por eso cada tarea
 * viene con el nombre de su empresa, para que no se vean mezcladas sin saber
 * de quién son.
 */
function PlannerTodasLasEmpresas() {
  const tr = useTr();
  const [tareas, setTareas] = useState<TareaDeEmpresa[] | null>(null);
  useEffect(() => { plannerService.listTasksAllCompanies().then(setTareas).catch(() => setTareas([])); }, []);

  if (tareas === null) {
    return <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-white p-5 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {tr('Cargando las tareas de todas las empresas…', 'Loading tasks from all companies…')}</div>;
  }
  if (!tareas.length) {
    return <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white p-6 text-center text-sm text-slate-500">{tr('No hay tareas abiertas en ninguna empresa.', 'There are no open tasks in any company.')}</div>;
  }

  const porEmpresa = new Map<string, TareaDeEmpresa[]>();
  for (const t of tareas) porEmpresa.set(t.empresa, [...(porEmpresa.get(t.empresa) ?? []), t]);
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <section className="space-y-4">
      <p className="text-[11px] text-slate-500">
        {tr('Sólo lectura: para trabajar en una tarea, cambia a esa empresa en el selector de la cabecera.', 'Read-only: to work on a task, switch to that company in the header selector.')}
      </p>
      {[...porEmpresa.entries()].map(([empresa, lista]) => (
        <div key={empresa} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div className="flex items-center gap-2 border-b border-[var(--line)] bg-slate-50 px-4 py-2.5">
            <Network className="h-3.5 w-3.5 text-slate-500" />
            <span className="text-xs font-semibold text-slate-900">{empresa}</span>
            <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
              {lista.length} {lista.length === 1 ? tr('abierta', 'open') : tr('abiertas', 'open')}
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {lista.map((t) => {
              const vencida = t.deadline && t.deadline.slice(0, 10) < hoy;
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs">
                  <span className="min-w-0 flex-1 truncate text-slate-800">{t.title}</span>
                  {t.responsable_email && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">{t.responsable_email}</span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">{STATUS_LABEL[t.status] ? tr(STATUS_LABEL[t.status][0], STATUS_LABEL[t.status][1]) : t.status}</span>
                  {t.deadline && (
                    <span className={`font-mono text-[10px] ${vencida ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                      {vencida ? tr('venció ', 'overdue ') : tr('vence ', 'due ')}{t.deadline.slice(0, 10)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

function TaskRow({ task, clientName, isProtected, today, onEdit, onStart, onPause, onComplete, onPostpone, onDelete }: { task: PlannerTask; clientName?: string; isProtected: boolean; today: string; onEdit: (task: PlannerTask) => void; onStart: (id: string) => void; onPause: (id: string) => void; onComplete: (id: string) => void; onPostpone: (id: string) => void | Promise<void>; onDelete: (id: string) => void }) {
  const tr = useTr();
  // Fila mínima: título + cliente + iniciar/finalizar + editar/eliminar. El
  // resto (prioridad, score, categoría, contexto para la IA) vive en el popup.
  //
  // Iniciar vive AQUÍ y no sólo en el popup a propósito: el panel "Empieza por
  // esto" muestra una sola tarea, así que en cuanto había una en curso no
  // quedaba forma visible de arrancar la segunda sin abrir cada tarea.
  const running = task.status === 'in_progress' && task.started_at;
  // Empezada pero detenida: el tiempo trabajado sigue guardado en actual_minutes.
  const enPausa = task.status === 'in_progress' && !task.started_at && (task.actual_minutes ?? 0) > 0;
  void isProtected; void onPostpone;
  return (
    <li className="group flex items-start gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
      <button onClick={() => onEdit(task)} className="flex min-w-0 flex-1 items-start gap-2 text-left" title={tr('Abrir tarea', 'Open task')}>
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${running ? 'bg-emerald-500 animate-pulse' : task.deadline ? 'bg-amber-400' : 'bg-slate-300'}`} aria-hidden />
        <span className="min-w-0 flex-1">
          {/* El título va solo en su línea (hasta dos renglones) y las señales
              debajo: antes competían por el mismo renglón y el título quedaba
              en dos letras. */}
          <span className="line-clamp-2 text-sm leading-5 text-slate-800">{task.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {clientName && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${clientTone(task.client_ref)}`}>● {clientName}</span>}
            {/* Señales anti-procrastinación: entrega cercana/vencida y cuántas veces
                se ha pospuesto. Lo que se evita tiene que verse, no esconderse. */}
            {(() => {
              const days = plannerDaysToDeadline(task.deadline, today);
              if (days === null) return null;
              const label = days < 0 ? tr(`vencida hace ${-days} d`, `overdue by ${-days} d`) : days === 0 ? tr('hoy', 'today') : days === 1 ? tr('mañana', 'tomorrow') : tr(`en ${days} d`, `in ${days} d`);
              const tone = days <= 1 ? 'border-red-200 bg-red-50 text-red-700' : days <= 3 ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-600';
              return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone}`} title={tr(`Fecha de entrega: ${task.deadline?.slice(0, 10)}`, `Due date: ${task.deadline?.slice(0, 10)}`)}>{label}</span>;
            })()}
            {(task.postponed_count ?? 0) > 0 && (
              <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700" title={tr('Cada vez que la pospones sube en la lista', 'Each time you postpone it, it moves up the list')}>{tr('pospuesta', 'postponed')} ×{task.postponed_count}</span>
            )}
            <span className="font-mono text-[10px] text-slate-400" title={tr('Priority Score (Pareto): urgencia, dinero, cliente, riesgo, facilidad y veces pospuesta', 'Priority Score (Pareto): urgency, money, client, risk, ease and times postponed')}>{plannerPriorityScore(task, today).toFixed(1)}</span>
          </span>
        </span>
      </button>
      {task.started_at && running && <LiveTimer startedAt={task.started_at} estimatedMinutes={task.estimated_minutes} acumuladoMin={task.actual_minutes} />}
      {enPausa && (
        <span title={tr('En pausa: el tiempo trabajado está guardado', 'Paused: the time worked is saved')} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
          <Pause className="h-3 w-3" aria-hidden /> {task.actual_minutes}m
        </span>
      )}
      <div className="flex shrink-0 items-center gap-1 sm:opacity-70 sm:group-hover:opacity-100 transition-opacity">
        {task.status !== 'done' && running && (
          <button onClick={() => onPause(task.id)} aria-label={tr(`Pausar ${task.title}`, `Pause ${task.title}`)} title={tr('Pausar (el tiempo se guarda)', 'Pause (time is saved)')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Pause className="h-3.5 w-3.5" /></button>
        )}
        {task.status !== 'done' && (running
          ? <button onClick={() => onComplete(task.id)} aria-label={tr(`Finalizar ${task.title}`, `Finish ${task.title}`)} title={tr('Finalizar y registrar tiempo', 'Finish and log time')} className="grid h-8 w-8 place-items-center rounded-lg text-emerald-600 hover:bg-emerald-50"><Check className="h-3.5 w-3.5" /></button>
          : <button onClick={() => onStart(task.id)} aria-label={`${enPausa ? tr('Continuar', 'Continue') : tr('Iniciar', 'Start')} ${task.title}`} title={enPausa ? tr('Continuar donde se dejó', 'Continue where you left off') : tr('Iniciar', 'Start')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Play className="h-3.5 w-3.5" /></button>)}
        <button onClick={() => onEdit(task)} aria-label={tr('Abrir / editar tarea', 'Open / edit task')} title={tr('Abrir / editar', 'Open / edit')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"><Edit2 className="h-3.5 w-3.5" /></button>
        <button onClick={() => onDelete(task.id)} aria-label={tr('Eliminar tarea', 'Delete task')} title={tr('Eliminar tarea', 'Delete task')} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
      </div>
    </li>
  );
}

/** Compact insights card reusable on Home. */
export function InsightsCard({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const tr = useTr();
  const p = usePlanner();
  if (p.loading && p.insights.length === 0) return null;
  const severityIcon: Record<string, any> = { risk: AlertTriangle, warn: AlertTriangle, opportunity: TrendingUp, info: Info };
  const severityTone: Record<string, string> = {
    risk: 'text-red-700 bg-red-50 border-red-200',
    warn: 'text-amber-700 bg-amber-50 border-amber-200',
    opportunity: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    info: 'text-blue-700 bg-blue-50 border-blue-200',
  };
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 flex items-center gap-2">
          <Lightbulb className="h-3.5 w-3.5" /> {tr('Lo que quizás no estás viendo', 'What you might be missing')}
        </h2>
        <button onClick={p.regenerateInsights} disabled={p.busy === 'insights'} className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1 disabled:opacity-50">
          {p.busy === 'insights' && <Loader2 className="h-3 w-3 animate-spin" />} {tr('Actualizar', 'Refresh')}
        </button>
      </div>
      {p.insights.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white p-5 text-sm text-slate-500">
          {tr('Sin insights aún. El sistema los genera con tus datos de finanzas, CRM y Planner.', 'No insights yet. The system generates them from your finance, CRM and Planner data.')}
        </div>
      ) : (
        <ul className="space-y-2">
          {p.insights.slice(0, 6).map((it) => {
            const Icon = severityIcon[it.severity] || Info;
            return (
              <li key={it.id} className={`rounded-2xl border px-4 py-3 ${severityTone[it.severity]}`}>
                <div className="flex items-start gap-3">
                  <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{it.title}</p>
                    <p className="text-xs opacity-90 mt-0.5">{it.body}</p>
                    {(it.action_hint || it.action_route) && (
                      <div className="mt-1.5 flex items-center gap-3">
                        {it.action_route && onNavigate && (
                          <button onClick={() => onNavigate(it.action_route!)} className="text-[11px] font-semibold underline underline-offset-2">
                            {it.action_hint || tr('Ir', 'Go')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <button onClick={() => p.dismissInsight(it.id)} className="text-[10px] opacity-60 hover:opacity-100">×</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
