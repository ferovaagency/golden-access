// Aggregate hook for the Smart Planner UI. Loads inbox, tasks, today's blocks
// and insights in one place, and exposes typed actions that map 1:1 to
// plannerService. Components should not touch supabase for planner data.
import { useCallback, useEffect, useRef, useState } from 'react';
import { plannerService, type CompleteTaskResult, type CreatePlannerBlockInput, type PlannerBlock, type PlannerBriefing, type PlannerClient, type PlannerDraft, type PlannerInbox, type PlannerInsight, type PlannerServiceOption, type PlannerTask, type UpdatePlannerTaskInput } from '../lib/plannerService';
import { countTodayAutoActions } from '../lib/auditLogService';
import { assertWithinLimit, isLimitError } from '../lib/planGate';
import { useTr } from '../i18n/locale';

function today() { return todayInTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota'); }

function todayInTimeZone(timeZone: string, instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(instant)
    .reduce<Record<string, string>>((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function usePlanner() {
  // tr cambia en cada render: se guarda en un ref para no invalidar los useCallback.
  const trHook = useTr();
  const trRef = useRef(trHook);
  trRef.current = trHook;
  const tr = (es: string, en: string) => trRef.current(es, en);
  const [inbox, setInbox] = useState<PlannerInbox[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [clients, setClients] = useState<PlannerClient[]>([]);
  const [services, setServices] = useState<PlannerServiceOption[]>([]);
  const [blocks, setBlocks] = useState<PlannerBlock[]>([]);
  const [insights, setInsights] = useState<PlannerInsight[]>([]);
  const [briefing, setBriefing] = useState<PlannerBriefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState<string>(today());
  const [rescheduledCount, setRescheduledCount] = useState(0);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [timeZone, setTimeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota');
  const hasAutoPlanned = useRef(false);
  const [calendar, setCalendar] = useState<{ estado: 'conectado' | 'sin_conexion' | 'error'; eventos: number; detalle: string | null } | null>(null);
  const checkCalendar = useCallback(async () => {
    try { setCalendar(await plannerService.calendarStatus(date)); }
    catch (err: any) { setCalendar({ estado: 'error', eventos: 0, detalle: err?.message || tr('Sin respuesta.', 'No response.') }); }
  }, [date]);

  const revealFirstPlannedDay = useCallback((plannedBlocks: Array<{ starts_at: string }> | undefined, zone: string) => {
    const firstBlock = plannedBlocks?.[0];
    if (!firstBlock) return;
    setDate(todayInTimeZone(zone, new Date(firstBlock.starts_at)));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const zone = await plannerService.getTimeZone();
      const currentDate = todayInTimeZone(zone);
      if (!hasAutoPlanned.current && date === currentDate) {
        hasAutoPlanned.current = true;
        await plannerService.rescheduleOverdueTasks(currentDate);
        // El conteo sale de audit_log para cubrir AMBOS mecanismos: el cron
        // diario del servidor (5:10) y este barrido al abrir el Planner.
        const { data: { user } } = await (await import('../lib/supabase')).supabase.auth.getUser();
        if (user) setRescheduledCount(await countTodayAutoActions(user.id, 'reprogramado_automatico'));
        // Antes, abrir el Planner reorganizaba TODA la agenda solo (planDay
        // apply=true) y movía los bloques sin que la persona lo pidiera — esa
        // era la sensación de "desorden". Ahora abrir el Planner NO reescribe
        // los bloques: la reorganización es explícita (botón "Organizar mi día").
        // Solo se adelantan las tareas realmente vencidas (rescheduleOverdueTasks
        // arriba), que sí es lo esperable.
      }
      const [i, t, c, s, b, ins, br] = await Promise.all([
        plannerService.listInbox(),
        plannerService.listTasks(),
        plannerService.listClients(),
        plannerService.listServices(),
        plannerService.listBlocks(date),
        plannerService.listInsights(),
        plannerService.loadBriefing('morning'),
      ]);
      setInbox(i); setTasks(t); setClients(c); setServices(s); setBlocks(b); setInsights(ins); setBriefing(br); setTimeZone(zone);
      void checkCalendar();
    } finally { setLoading(false); }
  }, [date, revealFirstPlannedDay, checkCalendar]);

  useEffect(() => { void refresh(); }, [refresh]);

  /**
   * Paso 1 de la captura natural: interpreta el texto sin crear nada, para que
   * la persona confirme o corrija cliente, fecha y duración.
   */
  const [serviceAvgMinutes, setServiceAvgMinutes] = useState<Record<string, number>>({});
  const previewCapture = useCallback(async (text: string): Promise<PlannerDraft[]> => {
    if (!text.trim()) return [];
    setBusy('classify'); setError(null);
    try {
      const { data, error: err } = await plannerService.previewClassify(text);
      if (err) { setError(err.message); return []; }
      // Duración real por servicio: la revisión la usa para recalcular la
      // duración cuando la persona cambia el servicio de una tarea.
      if (data?.service_avg_minutes) setServiceAvgMinutes(data.service_avg_minutes);
      return data?.drafts || [];
    } catch (err: any) {
      setError(err?.message || tr('No fue posible interpretar el texto.', 'We couldn\'t interpret the text.'));
      return [];
    } finally {
      setBusy(null);
    }
  }, []);

  /** Paso 2: crea las tareas ya confirmadas y reorganiza el día.
   *  Devuelve si se guardó, para que la UI no descarte el trabajo si falló. */
  const commitCapture = useCallback(async (drafts: PlannerDraft[]): Promise<boolean> => {
    if (!drafts.length) return false;
    setBusy('classify'); setError(null);
    try {
      // Plan Gratis: 15 tareas por semana. Se avisa ANTES de crear nada, y el
      // modal de upgrade se abre solo (planGate); los borradores se conservan.
      try { await assertWithinLimit('tareas_semana', drafts.length); }
      catch (limit) { if (isLimitError(limit)) { setError(limit.message); return false; } throw limit; }
      const { data, error: err } = await plannerService.commitDrafts(drafts);
      if (err || !data?.ok) {
        setError(err?.message || data?.message || tr('No fue posible guardar las tareas.', 'We couldn\'t save the tasks.'));
        await refresh();
        return false;
      }
      // Guardado parcial: se avisa, pero las tareas que sí entraron se conservan.
      if (data.message) setError(data.message);
      // Cada tarea nueva nace también en la base `Pendientes` de Notion.
      void plannerService.pushToNotion((data.results || []).map((row: any) => row?.task?.id).filter(Boolean));
      const { error: planError } = await plannerService.planDay(undefined, true);
      if (planError) setError(planError.message);
      await refresh();
      return true;
    } catch (err: any) {
      setError(err?.message || tr('No fue posible guardar las tareas.', 'We couldn\'t save the tasks.'));
      return false;
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  const classify = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setBusy('classify'); setError(null);
    try {
      const { data: classified, error: err } = await plannerService.classify(text);
      if (err) setError(err.message);
      else void plannerService.pushToNotion((classified?.results || []).map((row: any) => row?.task?.id).filter(Boolean));
      // A brain dump is an instruction to free mental space: once its tasks
      // exist, propose the day immediately. Google events are supplied as busy
      // intervals when the user has authorized Calendar; no token is persisted.
      if (!err) {
        const { error: planError } = await plannerService.planDay(undefined, true);
        if (planError) setError(planError.message);
      }
      await refresh();
    } catch (err: any) {
      setError(err?.message || tr('No fue posible clasificar las tareas.', 'We couldn\'t classify the tasks.'));
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  const planDay = useCallback(async () => {
    setBusy('plan'); setError(null);
    try {
      // Reorganizar is an operating command, not a draft: the planner applies
      // the best agenda immediately, preserving protected/Calendar blocks.
      const { data: plan, error: err } = await plannerService.planDay(undefined, true);
      if (err) setError(err.message);
      else if (plan) {
        setPlanNotice(plan.summary);
        revealFirstPlannedDay(plan.blocks, timeZone);
      }
      await refresh();
    } catch (err: any) {
      setError(err?.message || tr('No fue posible organizar la agenda.', 'We couldn\'t organize your schedule.'));
    } finally {
      setBusy(null);
    }
  }, [refresh, revealFirstPlannedDay, timeZone]);

  const regenerateInsights = useCallback(async () => {
    setBusy('insights'); setError(null);
    const { error: err } = await plannerService.regenerateInsights();
    if (err) setError(err.message);
    await refresh();
    setBusy(null);
  }, [refresh]);

  const regenerateBriefing = useCallback(async (kind: 'morning' | 'evening' = 'morning') => {
    setBusy('briefing'); setError(null);
    const { data, error: err } = await plannerService.regenerateBriefing(kind);
    if (err) setError(err.message);
    if (data?.briefing) setBriefing(data.briefing);
    setBusy(null);
  }, []);

  const completeTask = useCallback(async (id: string, actualMinutes?: number): Promise<CompleteTaskResult | null> => {
    setBusy('task'); setError(null);
    try {
      const result = await plannerService.completeTask(id, actualMinutes);
      await refresh();
      return result;
    } catch (err: any) {
      setError(err.message || tr('No fue posible completar la tarea.', 'We couldn\'t complete the task.'));
      throw err;
    } finally {
      setBusy(null);
    }
  }, [refresh]);
  const startTask = useCallback(async (id: string) => {
    setBusy('task'); setError(null);
    try { await plannerService.startTask(id); await refresh(); }
    catch (err: any) { setError(err.message || tr('No fue posible iniciar la tarea.', 'We couldn\'t start the task.')); throw err; }
    finally { setBusy(null); }
  }, [refresh]);
  const setResponsable = useCallback(async (id: string, responsableUserId: string | null) => {
    setError(null);
    try { await plannerService.setResponsable(id, responsableUserId); }
    catch (err: any) { setError(err?.message || tr('No fue posible asignar la tarea.', 'We couldn\'t assign the task.')); }
    finally { await refresh(); }
  }, [refresh]);
  const pauseTask = useCallback(async (id: string) => {
    setBusy('task'); setError(null);
    try { await plannerService.pauseTask(id); await refresh(); }
    catch (err: any) { setError(err.message || tr('No fue posible pausar la tarea.', 'We couldn\'t pause the task.')); throw err; }
    finally { setBusy(null); }
  }, [refresh]);
  const updateTask = useCallback(async (id: string, input: UpdatePlannerTaskInput) => {
    setBusy('task'); setError(null);
    try { const result = await plannerService.updateTask(id, input); await refresh(); return result; }
    catch (err: any) { setError(err.message || tr('No fue posible actualizar la tarea.', 'We couldn\'t update the task.')); throw err; }
    finally { setBusy(null); }
  }, [refresh]);
  const postponeTask = useCallback(async (id: string) => { await plannerService.postponeTask(id); await refresh(); }, [refresh]);
  // Con error visible: si la escritura falla, `refresh()` devolvía la tarea a su
  // estado anterior y parecía que el control "no hacía nada".
  const setStatus = useCallback(async (id: string, status: string) => {
    setError(null);
    try {
      // Marcar "Hecha" desde el selector o el kanban tiene que registrar el
      // tiempo igual que el botón Finalizar. Antes sólo cambiaba el estado y la
      // hora trabajada no llegaba nunca a Finanzas.
      if (status === 'done') { await plannerService.completeTask(id); }
      else await plannerService.setStatus(id, status as any);
    }
    catch (err: any) { setError(err?.message || tr('No fue posible cambiar el estado de la tarea.', 'We couldn\'t change the task status.')); }
    finally { await refresh(); }
  }, [refresh]);
  const deleteTask = useCallback(async (id: string) => { await plannerService.deleteTask(id); await refresh(); }, [refresh]);
  const updateTaskDescription = useCallback(async (id: string, description: string | null) => { await plannerService.updateTaskDescription(id, description); await refresh(); }, [refresh]);
  const createBlock = useCallback(async (input: CreatePlannerBlockInput) => {
    setBusy('block'); setError(null);
    try {
      await plannerService.createBlock(input);
      await refresh();
    } catch (err: any) {
      setError(err.message || tr('No fue posible crear el bloque.', 'We couldn\'t create the block.'));
      throw err;
    } finally {
      setBusy(null);
    }
  }, [refresh]);
  const updateBlock = useCallback(async (id: string, input: Parameters<typeof plannerService.updateBlock>[1]) => {
    setBusy('block'); setError(null);
    try { await plannerService.updateBlock(id, input); await refresh(); }
    catch (err: any) { setError(err?.message || tr('No fue posible editar el bloque.', 'We couldn\'t edit the block.')); throw err; }
    finally { setBusy(null); }
  }, [refresh]);
  const deleteBlock = useCallback(async (id: string, scope: 'one' | 'series' = 'one') => {
    setBusy('block'); setError(null);
    try { const n = await plannerService.deleteBlock(id, scope); await refresh(); return n; }
    catch (err: any) { setError(err?.message || tr('No fue posible eliminar el bloque.', 'We couldn\'t delete the block.')); throw err; }
    finally { setBusy(null); }
  }, [refresh]);
  const dismissInsight = useCallback(async (id: string) => { await plannerService.dismissInsight(id); setInsights((prev) => prev.filter((i) => i.id !== id)); }, []);

  return {
    inbox, tasks, clients, services, serviceAvgMinutes, blocks, insights, briefing, rescheduledCount, planNotice, calendar, checkCalendar,
    loading, busy, error, date, setDate, timeZone,
    refresh, classify, previewCapture, commitCapture, planDay, regenerateInsights, regenerateBriefing,
    completeTask, startTask, pauseTask, setStatus, setResponsable, updateTask, updateTaskDescription, postponeTask, deleteTask, createBlock, updateBlock, deleteBlock, dismissInsight,
  };
}
