import { useState } from 'react';
import { AlertTriangle, Check, Clock, History, Inbox, Loader2, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import { construirInicio, enlacesRotos, fragmentar, resumenRevision, type Seccion } from '../../lib/cerebro';
import { versionesNota, restaurarVersion, type BandejaItem, type BrainItem, type RevisionCerebro, type VersionNota } from '../../lib/brainService';
import { useToast, errMsg } from '../ui/toast';

// Piezas de la Memoria como cerebro (beta de Ferova Brain): Inicio, texto con
// enlaces [[ ]], Bandeja e historial. Las reglas viven en lib/cerebro.

type Tr = <T,>(es: T, en: T) => T;

const fecha = (iso: string | null | undefined, tr?: Tr) => (iso ? new Date(iso).toLocaleDateString(tr ? tr('es-CO', 'en-US') : 'es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Texto de una nota con sus [[enlaces]] como botones. */
export function TextoNota({ content, onAbrir, existe }: { content: string; onAbrir: (titulo: string) => void; existe: (titulo: string) => boolean }) {
  return (
    <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">
      {fragmentar(content).map((f, i) => f.tipo === 'texto'
        ? <span key={i}>{f.texto}</span>
        : existe(f.titulo)
          ? <button key={i} type="button" onClick={() => onAbrir(f.titulo)} className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900">{f.texto}</button>
          : <span key={i} title="[[ ]]" className="text-slate-400 underline decoration-dotted">{f.texto}</span>)}
    </p>
  );
}

/** "Qué cambió anoche": la última revisión de la Bandeja. */
export function QueCambio({ revisiones, tr }: { revisiones: RevisionCerebro[]; tr: Tr }) {
  const ultima = revisiones[0];
  if (!ultima) return null;
  return (
    <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
        <Sparkles size={15} /> {ultima.origen === 'nocturna' ? tr('Qué cambió anoche', 'What changed last night') : tr('Última revisión', 'Last review')}
        <span className="text-xs font-normal text-indigo-700">{fecha(ultima.created_at, tr)}</span>
      </div>
      <p className="mt-1 text-sm text-indigo-900">
        {tr(resumenRevision(ultima), `${ultima.aplicadas} applied, ${ultima.requiere_decision} to decide, ${ultima.rechazadas} dismissed`)}{ultima.modulos ? tr(`, ${ultima.modulos} ${ultima.modulos === 1 ? 'nota actualizada' : 'notas actualizadas'} desde los módulos`, `, ${ultima.modulos} ${ultima.modulos === 1 ? 'note' : 'notes'} updated from the modules`) : ''}.
      </p>
      {ultima.detalle?.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-indigo-800">
          {ultima.detalle.slice(0, 8).map((d, i) => <li key={i}>· {d.titulo}: {d.accion}{d.motivo ? ` (${d.motivo})` : ''}</li>)}
        </ul>
      )}
    </div>
  );
}

/** El Inicio: se arma solo con todas las secciones y sus notas. */
export function InicioCerebro({ tr, items, revisiones, pendientes, onAbrir, onBandeja }: {
  tr: Tr;
  items: BrainItem[];
  revisiones: RevisionCerebro[];
  pendientes: number;
  onAbrir: (item: BrainItem) => void;
  onBandeja: () => void;
}) {
  const secciones = construirInicio(items);
  const rotos = enlacesRotos(items.filter((n) => n.estado !== 'Archivado'));
  return (
    <div className="space-y-4">
      <QueCambio revisiones={revisiones} tr={tr} />
      {pendientes > 0 && (
        <button type="button" onClick={onBandeja} className="flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 hover:bg-amber-100">
          <Inbox size={16} /> {pendientes} {pendientes === 1 ? tr('propuesta espera en la Bandeja.', 'proposal is waiting in the Inbox.') : tr('propuestas esperan en la Bandeja.', 'proposals are waiting in the Inbox.')}
        </button>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {secciones.map(({ seccion, notas }) => (
          <section key={seccion} className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="flex items-center justify-between text-sm font-semibold text-slate-900">
              {tr(...SECCION_LABEL[seccion])} <span className="text-xs font-normal text-slate-400">{notas.length}</span>
            </h3>
            {notas.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">{tr('Aún no hay notas en esta sección.', 'No notes in this section yet.')}</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {notas.slice(0, 8).map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => onAbrir(n as BrainItem)} className="text-left text-sm text-blue-700 hover:underline">{n.title}</button>
                    {n.estado && n.estado !== 'Aprobado' && <span className="ml-1.5 text-[10px] text-amber-700">{tr(n.estado, n.estado === 'Por revisar' ? 'To review' : n.estado === 'Requiere decisión' ? 'Needs decision' : n.estado)}</span>}
                  </li>
                ))}
                {notas.length > 8 && <li className="text-xs text-slate-400">{tr(`y ${notas.length - 8} más`, `and ${notas.length - 8} more`)}</li>}
              </ul>
            )}
          </section>
        ))}
      </div>
      {rotos.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <AlertTriangle size={13} className="mr-1 inline text-amber-600" />
          {rotos.length === 1 ? tr('Un enlace apunta a una nota que no existe', 'One link points to a note that does not exist') : tr(`${rotos.length} enlaces apuntan a notas que no existen`, `${rotos.length} links point to notes that do not exist`)}: {rotos.slice(0, 5).map((r) => `[[${r.titulo}]] ${tr('en', 'in')} "${r.desde}"`).join(', ')}.
        </div>
      )}
    </div>
  );
}

const estadoBandeja: Record<string, { label: [string, string]; cls: string }> = {
  pendiente: { label: ['Pendiente', 'Pending'], cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  requiere_decision: { label: ['Por decidir', 'To decide'], cls: 'border-orange-200 bg-orange-50 text-orange-800' },
  aplicada: { label: ['Aplicada', 'Applied'], cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  rechazada: { label: ['Descartada', 'Dismissed'], cls: 'border-slate-200 bg-slate-100 text-slate-500' },
};

const origenLabel = (o: string, tr: Tr) => (o === 'asistente' ? tr('Asistente', 'Assistant') : o === 'persona' ? tr('Colaborador', 'Collaborator') : o);

/** La Bandeja: lo que la persona o la app proponen. */
export function BandejaCerebro({ tr, bandeja, puedeDecidir, revisionNocturna, esDueno, onAplicar, onDescartar, onRevisarAhora, revisando }: {
  tr: Tr;
  bandeja: BandejaItem[];
  puedeDecidir: (item: BandejaItem) => boolean;
  revisionNocturna: boolean;
  esDueno: boolean;
  onAplicar: (item: BandejaItem) => Promise<void>;
  onDescartar: (item: BandejaItem) => Promise<void>;
  onRevisarAhora: () => Promise<void>;
  revisando: boolean;
}) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const abiertas = bandeja.filter((b) => b.estado === 'pendiente' || b.estado === 'requiere_decision');
  const cerradas = bandeja.filter((b) => b.estado === 'aplicada' || b.estado === 'rechazada');
  const correr = async (id: string, fn: () => Promise<void>) => { setOcupado(id); try { await fn(); } finally { setOcupado(null); } };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-600 max-w-xl">
          {revisionNocturna
            ? tr('Cada noche la IA revisa la Bandeja: aplica lo que tiene fuente, deja para decidir lo que contradice una nota y descarta lo repetido o sensible. Gana lo más reciente del dueño.', 'Every night AI reviews the Inbox: it applies what has a source, leaves for you to decide what contradicts a note, and dismisses repeated or sensitive items. The owner\'s latest word wins.')
            : tr('En tu plan revisas la Bandeja a mano: aplica o descarta cada propuesta. Desde el plan Medio, la IA la revisa sola cada noche.', 'On your plan you review the Inbox by hand: apply or dismiss each proposal. From the Medio plan, AI reviews it every night.')}
        </p>
        {revisionNocturna && esDueno && abiertas.some((b) => b.estado === 'pendiente') && (
          <button type="button" onClick={onRevisarAhora} disabled={revisando} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {revisando ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {tr('Revisar ahora', 'Review now')}
          </button>
        )}
      </div>

      {abiertas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">{tr('La Bandeja está vacía.', 'The Inbox is empty.')}</div>
      ) : (
        <div className="space-y-3">
          {abiertas.map((b) => (
            <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className={`rounded-full border px-2 py-0.5 font-semibold ${estadoBandeja[b.estado]?.cls}`}>{estadoBandeja[b.estado] ? tr(...estadoBandeja[b.estado].label) : b.estado}</span>
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">{origenLabel(b.origen, tr)}</span>
                {b.seccion && <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-700">{tr(...SECCION_LABEL[b.seccion])}</span>}
                {b.knowledge_id && <span className="text-slate-500">{tr('cambia una nota que existe', 'changes an existing note')}</span>}
                <span className="text-slate-400"><Clock size={10} className="inline" /> {fecha(b.created_at, tr)}</span>
              </div>
              <h4 className="mt-1.5 text-sm font-medium text-slate-900">{b.titulo}</h4>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{b.contenido}</p>
              <p className="mt-1 text-[11px] text-slate-500">{tr('Fuente', 'Source')}: {b.fuente || tr('sin fuente', 'no source')}</p>
              {b.nota_revision && <p className="mt-1 text-[11px] text-orange-700">{b.nota_revision}</p>}
              {puedeDecidir(b) ? (
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={ocupado === b.id} onClick={() => correr(b.id, () => onAplicar(b))} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"><Check size={12} /> {tr('Aplicar', 'Apply')}</button>
                  <button type="button" disabled={ocupado === b.id} onClick={() => correr(b.id, () => onDescartar(b))} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"><X size={12} /> {tr('Descartar', 'Dismiss')}</button>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-400">{tr('La decide el dueño de la cuenta o la revisión de la noche.', 'The account owner or the nightly review decides it.')}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {cerradas.length > 0 && (
        <details className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer text-slate-600">{tr('Cerradas en las últimas 2 semanas', 'Closed in the last 2 weeks')} ({cerradas.length})</summary>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {cerradas.map((b) => <li key={b.id}><span className={`mr-1 rounded-full border px-1.5 py-0.5 text-[10px] ${estadoBandeja[b.estado]?.cls}`}>{estadoBandeja[b.estado] ? tr(...estadoBandeja[b.estado].label) : b.estado}</span>{b.titulo}{b.nota_revision ? ` · ${b.nota_revision}` : ''}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Historial de versiones de una nota, con deshacer (plan Pro). */
export function HistorialNota({ tr, item, disponible, onRestaurada }: { tr: Tr; item: BrainItem; disponible: boolean; onRestaurada: () => Promise<void> }) {
  const { success, error: toastErr, confirm } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [versiones, setVersiones] = useState<VersionNota[]>([]);

  if (!disponible) {
    return <span className="inline-flex items-center gap-1 text-[11px] text-slate-400" title={tr('El historial con deshacer es del plan Pro', 'History with undo is on the Pro plan')}><Lock size={11} /> {tr('Historial (Pro)', 'History (Pro)')}</span>;
  }

  async function abrir() {
    if (abierto) { setAbierto(false); return; }
    setAbierto(true); setCargando(true);
    try { setVersiones(await versionesNota(item.id)); }
    catch (e) { toastErr(errMsg(e)); }
    finally { setCargando(false); }
  }

  async function restaurar(v: VersionNota) {
    const ok = await confirm({ description: tr(`¿Volver "${item.title}" a como estaba el ${fecha(v.created_at, tr)}? La versión de hoy queda en el historial.`, `Restore "${item.title}" to how it was on ${fecha(v.created_at, tr)}? Today's version stays in the history.`), confirmText: tr('Restaurar', 'Restore') });
    if (!ok) return;
    try { await restaurarVersion(item.id, v.id); success(tr('Nota restaurada.', 'Note restored.')); setAbierto(false); await onRestaurada(); }
    catch (e) { toastErr(errMsg(e)); }
  }

  return (
    <div>
      <button type="button" onClick={abrir} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"><RotateCcw size={12} /> {tr('Versiones', 'Versions')}</button>
      {abierto && (
        <div className="mt-1 rounded border border-slate-200 bg-slate-50 p-2">
          {cargando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : versiones.length === 0 ? (
            <p className="text-[11px] text-slate-400">{tr('Aún no hay versiones anteriores.', 'No earlier versions yet.')}</p>
          ) : (
            <ul className="space-y-1.5">
              {versiones.map((v) => (
                <li key={v.id} className="text-[11px] text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span><History size={10} className="mr-1 inline" />{fecha(v.created_at, tr)} · {v.title}{v.motivo ? ` · ${v.motivo}` : ''}</span>
                    <button type="button" onClick={() => restaurar(v)} className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-100">{tr('Restaurar', 'Restore')}</button>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-slate-500">{v.content}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Nombre visible de cada sección (el valor guardado no cambia). */
export const SECCION_LABEL: Record<Seccion, [string, string]> = {
  'Empresa': ['Empresa', 'Company'],
  'Clientes': ['Clientes', 'Clients'],
  'Productos y precios': ['Productos y precios', 'Products and prices'],
  'Equipo': ['Equipo', 'Team'],
  'Procesos': ['Procesos', 'Processes'],
  'Decisiones': ['Decisiones', 'Decisions'],
};

export const SECCION_AYUDA: Record<Seccion, [string, string]> = {
  'Empresa': ['Quiénes son, qué hacen y cómo trabajan.', 'Who you are, what you do and how you work.'],
  'Clientes': ['Una nota por cliente: qué compra, qué espera, cómo va.', 'One note per client: what they buy, what they expect, how it is going.'],
  'Productos y precios': ['La única nota con precios.', 'The only note with prices.'],
  'Equipo': ['Quién hace qué.', 'Who does what.'],
  'Procesos': ['Cómo se hace cada cosa, paso a paso.', 'How each thing is done, step by step.'],
  'Decisiones': ['Qué se decidió, cuándo y por qué.', 'What was decided, when and why.'],
};
