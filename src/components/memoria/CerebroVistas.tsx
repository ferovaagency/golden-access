import { useState } from 'react';
import { AlertTriangle, Check, Clock, History, Inbox, Loader2, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import { construirInicio, enlacesRotos, fragmentar, resumenRevision, type Seccion } from '../../lib/cerebro';
import { versionesNota, restaurarVersion, type BandejaItem, type BrainItem, type RevisionCerebro, type VersionNota } from '../../lib/brainService';
import { useToast, errMsg } from '../ui/toast';

// Piezas de la Memoria como cerebro (beta de Ferova Brain): Inicio, texto con
// enlaces [[ ]], Bandeja e historial. Las reglas viven en lib/cerebro.

const fecha = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Texto de una nota con sus [[enlaces]] como botones. */
export function TextoNota({ content, onAbrir, existe }: { content: string; onAbrir: (titulo: string) => void; existe: (titulo: string) => boolean }) {
  return (
    <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">
      {fragmentar(content).map((f, i) => f.tipo === 'texto'
        ? <span key={i}>{f.texto}</span>
        : existe(f.titulo)
          ? <button key={i} type="button" onClick={() => onAbrir(f.titulo)} className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900">{f.texto}</button>
          : <span key={i} title="Esta nota aún no existe" className="text-slate-400 underline decoration-dotted">{f.texto}</span>)}
    </p>
  );
}

/** "Qué cambió anoche": la última revisión de la Bandeja. */
export function QueCambio({ revisiones }: { revisiones: RevisionCerebro[] }) {
  const ultima = revisiones[0];
  if (!ultima) return null;
  return (
    <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
        <Sparkles size={15} /> {ultima.origen === 'nocturna' ? 'Qué cambió anoche' : 'Última revisión'}
        <span className="text-xs font-normal text-indigo-700">{fecha(ultima.created_at)}</span>
      </div>
      <p className="mt-1 text-sm text-indigo-900">
        {resumenRevision(ultima)}{ultima.modulos ? `, ${ultima.modulos} ${ultima.modulos === 1 ? 'nota actualizada' : 'notas actualizadas'} desde los módulos` : ''}.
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
export function InicioCerebro({ items, revisiones, pendientes, onAbrir, onBandeja }: {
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
      <QueCambio revisiones={revisiones} />
      {pendientes > 0 && (
        <button type="button" onClick={onBandeja} className="flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 hover:bg-amber-100">
          <Inbox size={16} /> {pendientes} {pendientes === 1 ? 'propuesta espera' : 'propuestas esperan'} en la Bandeja.
        </button>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {secciones.map(({ seccion, notas }) => (
          <section key={seccion} className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="flex items-center justify-between text-sm font-semibold text-slate-900">
              {seccion} <span className="text-xs font-normal text-slate-400">{notas.length}</span>
            </h3>
            {notas.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">Aún no hay notas en esta sección.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {notas.slice(0, 8).map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => onAbrir(n as BrainItem)} className="text-left text-sm text-blue-700 hover:underline">{n.title}</button>
                    {n.estado && n.estado !== 'Aprobado' && <span className="ml-1.5 text-[10px] text-amber-700">{n.estado}</span>}
                  </li>
                ))}
                {notas.length > 8 && <li className="text-xs text-slate-400">y {notas.length - 8} más</li>}
              </ul>
            )}
          </section>
        ))}
      </div>
      {rotos.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <AlertTriangle size={13} className="mr-1 inline text-amber-600" />
          {rotos.length === 1 ? 'Un enlace apunta' : `${rotos.length} enlaces apuntan`} a notas que no existen: {rotos.slice(0, 5).map((r) => `[[${r.titulo}]] en "${r.desde}"`).join(', ')}.
        </div>
      )}
    </div>
  );
}

const estadoBandeja: Record<string, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  requiere_decision: { label: 'Por decidir', cls: 'border-orange-200 bg-orange-50 text-orange-800' },
  aplicada: { label: 'Aplicada', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  rechazada: { label: 'Descartada', cls: 'border-slate-200 bg-slate-100 text-slate-500' },
};

const origenLabel = (o: string) => (o === 'asistente' ? 'Asistente' : o === 'persona' ? 'Colaborador' : o);

/** La Bandeja: lo que la persona o la app proponen. */
export function BandejaCerebro({ bandeja, puedeDecidir, revisionNocturna, esDueno, onAplicar, onDescartar, onRevisarAhora, revisando }: {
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
            ? 'Cada noche la IA revisa la Bandeja: aplica lo que tiene fuente, deja para decidir lo que contradice una nota y descarta lo repetido o sensible. Gana lo más reciente del dueño.'
            : 'En tu plan revisas la Bandeja a mano: aplica o descarta cada propuesta. Desde el plan Medio, la IA la revisa sola cada noche.'}
        </p>
        {revisionNocturna && esDueno && abiertas.some((b) => b.estado === 'pendiente') && (
          <button type="button" onClick={onRevisarAhora} disabled={revisando} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {revisando ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Revisar ahora
          </button>
        )}
      </div>

      {abiertas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">La Bandeja está vacía.</div>
      ) : (
        <div className="space-y-3">
          {abiertas.map((b) => (
            <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className={`rounded-full border px-2 py-0.5 font-semibold ${estadoBandeja[b.estado]?.cls}`}>{estadoBandeja[b.estado]?.label}</span>
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">{origenLabel(b.origen)}</span>
                {b.seccion && <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-blue-700">{b.seccion}</span>}
                {b.knowledge_id && <span className="text-slate-500">cambia una nota que existe</span>}
                <span className="text-slate-400"><Clock size={10} className="inline" /> {fecha(b.created_at)}</span>
              </div>
              <h4 className="mt-1.5 text-sm font-medium text-slate-900">{b.titulo}</h4>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{b.contenido}</p>
              <p className="mt-1 text-[11px] text-slate-500">Fuente: {b.fuente || 'sin fuente'}</p>
              {b.nota_revision && <p className="mt-1 text-[11px] text-orange-700">{b.nota_revision}</p>}
              {puedeDecidir(b) ? (
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={ocupado === b.id} onClick={() => correr(b.id, () => onAplicar(b))} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"><Check size={12} /> Aplicar</button>
                  <button type="button" disabled={ocupado === b.id} onClick={() => correr(b.id, () => onDescartar(b))} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"><X size={12} /> Descartar</button>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-400">La decide el dueño de la cuenta o la revisión de la noche.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {cerradas.length > 0 && (
        <details className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer text-slate-600">Cerradas en las últimas 2 semanas ({cerradas.length})</summary>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {cerradas.map((b) => <li key={b.id}><span className={`mr-1 rounded-full border px-1.5 py-0.5 text-[10px] ${estadoBandeja[b.estado]?.cls}`}>{estadoBandeja[b.estado]?.label}</span>{b.titulo}{b.nota_revision ? ` · ${b.nota_revision}` : ''}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Historial de versiones de una nota, con deshacer (plan Pro). */
export function HistorialNota({ item, disponible, onRestaurada }: { item: BrainItem; disponible: boolean; onRestaurada: () => Promise<void> }) {
  const { success, error: toastErr, confirm } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [versiones, setVersiones] = useState<VersionNota[]>([]);

  if (!disponible) {
    return <span className="inline-flex items-center gap-1 text-[11px] text-slate-400" title="El historial con deshacer es del plan Pro"><Lock size={11} /> Historial (Pro)</span>;
  }

  async function abrir() {
    if (abierto) { setAbierto(false); return; }
    setAbierto(true); setCargando(true);
    try { setVersiones(await versionesNota(item.id)); }
    catch (e) { toastErr(errMsg(e)); }
    finally { setCargando(false); }
  }

  async function restaurar(v: VersionNota) {
    const ok = await confirm({ description: `¿Volver "${item.title}" a como estaba el ${fecha(v.created_at)}? La versión de hoy queda en el historial.`, confirmText: 'Restaurar' });
    if (!ok) return;
    try { await restaurarVersion(item.id, v.id); success('Nota restaurada.'); setAbierto(false); await onRestaurada(); }
    catch (e) { toastErr(errMsg(e)); }
  }

  return (
    <div>
      <button type="button" onClick={abrir} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"><RotateCcw size={12} /> Versiones</button>
      {abierto && (
        <div className="mt-1 rounded border border-slate-200 bg-slate-50 p-2">
          {cargando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : versiones.length === 0 ? (
            <p className="text-[11px] text-slate-400">Aún no hay versiones anteriores.</p>
          ) : (
            <ul className="space-y-1.5">
              {versiones.map((v) => (
                <li key={v.id} className="text-[11px] text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span><History size={10} className="mr-1 inline" />{fecha(v.created_at)} · {v.title}{v.motivo ? ` · ${v.motivo}` : ''}</span>
                    <button type="button" onClick={() => restaurar(v)} className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-100">Restaurar</button>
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

export const SECCION_AYUDA: Record<Seccion, string> = {
  'Empresa': 'Quiénes son, qué hacen y cómo trabajan.',
  'Clientes': 'Una nota por cliente: qué compra, qué espera, cómo va.',
  'Productos y precios': 'La única nota con precios.',
  'Equipo': 'Quién hace qué.',
  'Procesos': 'Cómo se hace cada cosa, paso a paso.',
  'Decisiones': 'Qué se decidió, cuándo y por qué.',
};
