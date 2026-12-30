import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Globe, Lock, Plus, Trash2, Pencil, Check, X, Loader2, RefreshCw, Archive, HelpCircle, History, Link as LinkIcon, Home, Inbox, FileText } from 'lucide-react';
import { useToast, errMsg } from './ui/toast';
import { useTr } from '../i18n/locale';
import { listMemoria, createMemoria, updateMemoria, deleteMemoria, revisarMemoria, syncMemoria, aplicarPropuesta, descartarPropuesta, revisarBandejaAhora, BRAIN_AREAS, BRAIN_ESTADOS, BRAIN_TIPOS, type BandejaItem, type BrainArea, type BrainEstado, type BrainItem, type BrainScope, type BrainTipo, type GuardadoMemoria, type RevisionCerebro } from '../lib/brainService';
import { SECCIONES, claveTitulo, enlacesEntrantes, resumenRevision, type CapacidadCerebro, type Seccion } from '../lib/cerebro';
import { BandejaCerebro, HistorialNota, InicioCerebro, SECCION_AYUDA, SECCION_LABEL, TextoNota } from './memoria/CerebroVistas';

// Pantalla de Memoria (cerebro del negocio).
// "Del negocio" = lo ve todo el que tenga acceso a esta cuenta; Privado = solo quien lo escribe.
//
// Cerebro (beta de Ferova Brain, 18-dic-2026): Inicio con todas las secciones,
// notas enlazadas con [[Título]], fuente y fecha en cada nota, Bandeja que la IA
// revisa de noche (Medio y Pro) e historial con deshacer (Pro). Reglas en
// lib/cerebro.ts.
//
// Sistema documental (réplica del método de Notion · Bandeja de conocimiento IA):
//   · Todo lo que escribe una IA entra "Por revisar". El asistente SÓLO responde
//     con lo "Aprobado". Lo que escribe una persona a mano queda Aprobado.
//   · Un tema = una página viva: al editar se anota qué cambió (bitácora).
//   · No se borra: se archiva con nota de cierre (qué era, qué se aprendió,
//     dónde quedó).

const PLANTILLA: [string, string] = [
  'Qué es / qué cambió:\nQué funcionó o no funcionó:\nPor qué importa:\nSiguiente paso:\n(Cifras con fecha. Lo no verificado: PENDIENTE DE VERIFICAR.)',
  'What it is / what changed:\nWhat worked or did not work:\nWhy it matters:\nNext step:\n(Figures with dates. Anything unverified: PENDING VERIFICATION.)',
];

// Etiquetas visibles de valores guardados (el valor guardado no cambia).
const TIPO_LABEL: Record<string, [string, string]> = {
  'Nota': ['Nota', 'Note'], 'Decisión': ['Decisión', 'Decision'], 'Proceso': ['Proceso', 'Process'],
  'Documento': ['Documento', 'Document'], 'Idea': ['Idea', 'Idea'], 'Investigación': ['Investigación', 'Research'],
};
const AREA_LABEL: Record<string, [string, string]> = {
  'Clientes': ['Clientes', 'Clients'], 'Proyectos': ['Proyectos', 'Projects'], 'Operaciones': ['Operaciones', 'Operations'],
  'Ventas': ['Ventas', 'Sales'], 'Desarrollo': ['Desarrollo', 'Development'], 'Administración': ['Administración', 'Administration'],
};
const ESTADO_LABEL: Record<string, [string, string]> = {
  'Por revisar': ['Por revisar', 'To review'], 'Aprobado': ['Aprobado', 'Approved'],
  'Requiere decisión': ['Requiere decisión', 'Needs decision'], 'Archivado': ['Archivado', 'Archived'],
};

const estadoTone: Record<BrainEstado, string> = {
  'Por revisar': 'border-amber-200 bg-amber-50 text-amber-800',
  'Aprobado': 'border-emerald-200 bg-emerald-50 text-emerald-800',
  'Requiere decisión': 'border-orange-200 bg-orange-50 text-orange-800',
  'Archivado': 'border-slate-200 bg-slate-100 text-slate-500',
};

const inputCls = 'w-full bg-slate-50/50 border border-slate-200 p-2.5 rounded text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/40';
const labelCls = 'font-mono uppercase text-[10px] tracking-wider text-slate-500';

export default function MemoriaPanel() {
  const tr = useTr();
  const tipoL = (v: string) => (TIPO_LABEL[v] ? tr(...TIPO_LABEL[v]) : v);
  const areaL = (v: string) => (AREA_LABEL[v] ? tr(...AREA_LABEL[v]) : v);
  const estadoL = (v: string) => (ESTADO_LABEL[v] ? tr(...ESTADO_LABEL[v]) : v);
  const { success, error: toastErr, confirm } = useToast();
  const [items, setItems] = useState<BrainItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<BrainScope>('global');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const autoSynced = useRef(false);
  const [vista, setVista] = useState<'inicio' | 'notas' | 'bandeja'>('inicio');
  const [esDueno, setEsDueno] = useState(true);
  const [capacidad, setCapacidad] = useState<CapacidadCerebro>({ revisionNocturna: false, historial: false, todosLosModulos: false });
  const [bandeja, setBandeja] = useState<BandejaItem[]>([]);
  const [revisiones, setRevisiones] = useState<RevisionCerebro[]>([]);
  const [seccionFilter, setSeccionFilter] = useState<Seccion | 'todas'>('todas');
  const [resaltada, setResaltada] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [seccion, setSeccion] = useState<Seccion>('Empresa');
  const [fuente, setFuente] = useState('');
  const [editSeccion, setEditSeccion] = useState<Seccion>('Empresa');
  const [editFuente, setEditFuente] = useState('');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [scope, setScope] = useState<BrainScope>('global');
  const [tipo, setTipo] = useState<BrainTipo>('Nota');
  const [area, setArea] = useState<BrainArea | ''>('');
  const [estadoNuevo, setEstadoNuevo] = useState<BrainEstado>('Aprobado');
  const [enlace, setEnlace] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<BrainEstado | 'todos'>('todos');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTipo, setEditTipo] = useState<BrainTipo>('Nota');
  const [editArea, setEditArea] = useState<BrainArea | ''>('');
  const [editEnlace, setEditEnlace] = useState('');
  const [editCambio, setEditCambio] = useState('');
  const [bitacoraAbierta, setBitacoraAbierta] = useState<string | null>(null);
  const [archivando, setArchivando] = useState<string | null>(null);
  const [notaArchivo, setNotaArchivo] = useState('');

  async function load(): Promise<BrainItem[]> {
    setLoading(true);
    try {
      const data = await listMemoria();
      const { items } = data;
      setItems(items);
      setIsAdmin(data.isAdmin);
      setEsDueno(data.esDueno);
      setCapacidad(data.capacidad);
      setBandeja(data.bandeja);
      setRevisiones(data.revisiones);
      // Antes, a quien no fuera admin del equipo interno se le encerraba en la
      // vista privada. Con el cerebro por negocio eso ya no aplica: cualquiera
      // con acceso a la cuenta escribe la memoria de SU negocio.
      return items;
    } catch (e) {
      toastErr(errMsg(e));
      return [];
    } finally {
      setLoading(false);
    }
  }

  // Construye/actualiza el cerebro desde los datos reales del negocio.
  async function runSync(silent = false) {
    setSyncing(true);
    try {
      const res = await syncMemoria();
      const items = await load();
      if (!silent) {
        success(res.creados || res.actualizados
          ? tr(`Cerebro actualizado: ${res.creados} nuevos, ${res.actualizados} al día.`, `Memory updated: ${res.creados} new, ${res.actualizados} up to date.`)
          : (items.length ? tr('El cerebro ya estaba al día.', 'Memory was already up to date.') : tr('Aún no hay datos de negocio para recordar. Registra clientes o completa tu perfil.', 'There is no business data to remember yet. Add clients or complete your profile.')));
      }
    } catch (e) {
      if (!silent) toastErr(errMsg(e));
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    (async () => {
      const initial = await load();
      // Primera vez con el cerebro vacío: lo construimos solo, en silencio.
      if (!autoSynced.current && initial.length === 0) {
        autoSynced.current = true;
        await runSync(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate() {
    if (!title.trim() || !content.trim()) { toastErr(tr('Escribe un título y un contenido.', 'Write a title and some content.')); return; }
    setSaving(true);
    try {
      const res = await createMemoria({ title: title.trim(), content: content.trim(), scope, tipo, area: area || null, estado: estadoNuevo, enlace_origen: enlace.trim() || null, seccion, fuente: fuente.trim() || undefined });
      setTitle(''); setContent(''); setEnlace(''); setFuente('');
      avisar(res, estadoNuevo === 'Aprobado' ? tr('Guardado en la memoria.', 'Saved to memory.') : tr(`Guardado como "${estadoNuevo}".`, `Saved as "${estadoL(estadoNuevo)}".`));
      await load();
    } catch (e) {
      toastErr(errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  /** Mensaje según lo que pasó al guardar: directo, a la Bandeja o con aviso. */
  function avisar(res: GuardadoMemoria, normal: string) {
    if (res.propuesta) success(tr(res.message || 'Quedó en la Bandeja: el dueño de la cuenta la aplica.', 'Sent to the Inbox: the account owner or tonight\'s review applies it.'));
    else if (res.aviso) success(`${normal} ${res.aviso}`);
    else success(normal);
  }

  function startEdit(item: BrainItem) {
    setEditingId(item.id);
    setEditSeccion(item.seccion || 'Empresa');
    setEditFuente(item.fuente || '');
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditTipo(item.tipo || 'Nota');
    setEditArea(item.area || '');
    setEditEnlace(item.enlace_origen || '');
    setEditCambio('');
  }

  function cancelEdit() {
    setEditingId(null); setEditTitle(''); setEditContent(''); setEditCambio('');
  }

  async function saveEdit(id: string) {
    if (!editTitle.trim() || !editContent.trim()) { toastErr(tr('El título y el contenido no pueden quedar vacíos.', 'The title and content cannot be empty.')); return; }
    if (!editCambio.trim()) { toastErr(tr('Escribe qué cambió: un tema es una página viva y cada cambio deja rastro.', 'Write what changed: a topic is a living page and every change leaves a trace.')); return; }
    try {
      const res = await updateMemoria({ id, title: editTitle.trim(), content: editContent.trim(), tipo: editTipo, area: editArea || null, enlace_origen: editEnlace.trim() || null, cambio: editCambio.trim(), seccion: editSeccion, fuente: editFuente.trim() || undefined });
      cancelEdit();
      avisar(res, tr('Actualizado.', 'Updated.'));
      await load();
    } catch (e) {
      toastErr(errMsg(e));
    }
  }

  async function handleDelete(item: BrainItem) {
    const ok = await confirm({
      description: tr(`¿Borrar "${item.title}" de la memoria? Esta acción no se puede deshacer.`, `Delete "${item.title}" from memory? This cannot be undone.`),
      destructive: true,
      confirmText: tr('Borrar', 'Delete'),
    });
    if (!ok) return;
    try {
      await deleteMemoria(item.id);
      success(tr('Borrado.', 'Deleted.'));
      setItems((prev) => prev.filter((k) => k.id !== item.id));
    } catch (e) {
      toastErr(errMsg(e));
    }
  }

  async function revisar(item: BrainItem, estado: BrainEstado, nota?: string) {
    try {
      await revisarMemoria({ id: item.id, estado, nota });
      success(estado === 'Aprobado' ? tr('Aprobado: el asistente ya lo usa.', 'Approved: the assistant now uses it.') : estado === 'Archivado' ? tr('Archivado con su nota de cierre.', 'Archived with its closing note.') : tr('Marcado como "Requiere decisión".', 'Marked as "Needs decision".'));
      setArchivando(null); setNotaArchivo('');
      await load();
    } catch (e) {
      toastErr(errMsg(e));
    }
  }

  const porScope = items.filter((k) => k.alcance === filter);
  const visible = porScope
    .filter((k) => estadoFilter === 'todos' ? k.estado !== 'Archivado' : k.estado === estadoFilter)
    .filter((k) => seccionFilter === 'todas' || k.seccion === seccionFilter);
  const entrantes = useMemo(() => enlacesEntrantes(items), [items]);
  const titulos = useMemo(() => new Map(items.map((k) => [claveTitulo(k.title), k])), [items]);
  const bandejaAbierta = bandeja.filter((b) => b.estado === 'pendiente' || b.estado === 'requiere_decision').length;

  /** Abre una nota (desde el Inicio o un [[enlace]]): la muestra resaltada en Notas. */
  function abrirNota(item: BrainItem) {
    setFilter(item.alcance);
    setEstadoFilter(item.estado === 'Archivado' ? 'Archivado' : 'todos');
    setSeccionFilter('todas');
    setVista('notas');
    setResaltada(item.id);
    setTimeout(() => document.getElementById(`nota-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }
  const abrirTitulo = (titulo: string) => { const item = titulos.get(claveTitulo(titulo)); if (item) abrirNota(item); };

  async function aplicar(b: BandejaItem) {
    try { await aplicarPropuesta(b.id); success(tr('Aplicada: ya está en la nota.', 'Applied: it is in the note now.')); await load(); }
    catch (e) { toastErr(errMsg(e)); }
  }
  async function descartar(b: BandejaItem) {
    try { await descartarPropuesta(b.id); success(tr('Descartada.', 'Dismissed.')); await load(); }
    catch (e) { toastErr(errMsg(e)); }
  }
  async function revisarAhora() {
    setRevisando(true);
    try {
      const r = await revisarBandejaAhora();
      success(tr(`Revisión lista: ${resumenRevision(r)}.${r.pendientes ? ` Quedan ${r.pendientes} para la próxima.` : ''}`, `Review done: ${r.aplicadas} applied, ${r.requiere_decision} to decide, ${r.rechazadas} dismissed.${r.pendientes ? ` ${r.pendientes} left for next time.` : ''}`));
      await load();
    } catch (e) { toastErr(errMsg(e)); }
    finally { setRevisando(false); }
  }
  const pendientes = items.filter((k) => k.estado === 'Por revisar').length;
  const canWriteGlobal = true; // "global" = de este negocio: lo puede escribir cualquiera con acceso a la cuenta.

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Brain size={22} className="text-blue-500" />
            <h1 className="text-xl font-semibold">{tr('Memoria del negocio', 'Business memory')}</h1>
          </div>
          <button
            onClick={() => runSync(false)}
            disabled={syncing}
            title={tr('Genera memoria automáticamente desde tu perfil y tus clientes', 'Automatically builds memory from your profile and your clients')}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
          >
            {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {syncing ? tr('Sincronizando…', 'Syncing…') : tr('Actualizar desde mi negocio', 'Update from my business')}
          </button>
        </div>
        <nav className="mt-4 flex gap-1 border-b border-slate-200" aria-label={tr('Partes de la memoria', 'Memory sections')}>
          {([
            { id: 'inicio', label: tr('Inicio', 'Home'), icon: Home },
            { id: 'notas', label: tr('Notas', 'Notes'), icon: FileText },
            { id: 'bandeja', label: `${tr('Bandeja', 'Inbox')}${bandejaAbierta ? ` (${bandejaAbierta})` : ''}`, icon: Inbox },
          ] as const).map((t) => (
            <button key={t.id} type="button" onClick={() => setVista(t.id)} aria-current={vista === t.id ? 'page' : undefined}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium ${vista === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </nav>
        <p className="text-sm text-slate-500 mt-1">
          {tr(<>El cerebro que usa el asistente para responder. Lo <strong>del negocio</strong> lo ve todo el que tenga acceso a esta cuenta; lo <strong>privado</strong> solo tú. </>, <>The brain the assistant uses to answer. Anything <strong>business-wide</strong> is visible to everyone with access to this account; <strong>private</strong> items are only yours. </>)}
          {capacidad.todosLosModulos
            ? tr('Se actualiza solo desde tu perfil, clientes, precios, ventas, planner y equipo.', 'It updates itself from your profile, clients, prices, sales, planner and team.')
            : tr('Se actualiza solo desde tu perfil y tus clientes.', 'It updates itself from your profile and your clients.')}
        </p>
        <p className="text-xs text-slate-500 mt-2">
          {tr(<><strong>Reglas:</strong> una nota es un tema y vive en una sección; las notas se enlazan escribiendo <code className="rounded bg-slate-100 px-1">[[Título de otra nota]]</code>; cada nota dice de dónde salió y cuándo cambió; los precios viven solo en “Productos y precios”; no se guardan contraseñas, tarjetas ni cuentas. Lo que propone el asistente o un colaborador entra a la <strong>Bandeja</strong>.</>,
              <><strong>Rules:</strong> one note is one topic and lives in a section; link notes by writing <code className="rounded bg-slate-100 px-1">[[Title of another note]]</code>; every note says where it came from and when it changed; prices live only in “Products and prices”; no passwords, cards or accounts are stored. What the assistant or a collaborator proposes goes to the <strong>Inbox</strong>.</>)}
          {capacidad.revisionNocturna ? tr(' La IA revisa la Bandeja cada noche.', ' AI reviews the Inbox every night.') : ''}
          {pendientes > 0 && <button type="button" onClick={() => { setVista('notas'); setEstadoFilter('Por revisar'); }} className="ml-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">{pendientes} {tr('notas por revisar', 'notes to review')}</button>}
        </p>
      </header>

      {vista === 'inicio' && (loading
        ? <div className="flex items-center justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={22} /></div>
        : <InicioCerebro tr={tr} items={items} revisiones={revisiones} pendientes={bandejaAbierta} onAbrir={abrirNota} onBandeja={() => setVista('bandeja')} />)}

      {vista === 'bandeja' && (
        <BandejaCerebro
          tr={tr}
          bandeja={bandeja}
          puedeDecidir={(b) => b.puede_decidir}
          revisionNocturna={capacidad.revisionNocturna}
          esDueno={esDueno}
          onAplicar={aplicar}
          onDescartar={descartar}
          onRevisarAhora={revisarAhora}
          revisando={revisando}
        />
      )}

      {vista === 'notas' && <>

      {/* Alta */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Plus size={16} className="text-blue-500" />
          <span className={labelCls}>{tr('Agregar a la memoria', 'Add to memory')}</span>
        </div>
        <div className="space-y-3">
          <div>
            <label className={labelCls}>{tr('Título', 'Title')}</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr('Ej. Política de descuento máximo', 'E.g. Maximum discount policy')} />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className={labelCls}>{tr('Sección', 'Section')}</label>
              <select className={inputCls} value={seccion} onChange={(e) => setSeccion(e.target.value as Seccion)}>{SECCIONES.map((t) => <option key={t} value={t}>{tr(...SECCION_LABEL[t])}</option>)}</select>
              <p className="mt-1 text-[11px] text-slate-400">{tr(...SECCION_AYUDA[seccion])}</p>
            </div>
            <div>
              <label className={labelCls}>{tr('Fuente: de dónde salió', 'Source: where it came from')}</label>
              <input className={inputCls} value={fuente} onChange={(e) => setFuente(e.target.value)} placeholder={tr('Ej. Reunión con el cliente del 12-dic', 'E.g. Client meeting on Dec 12')} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{tr('Contenido', 'Content')}</label>
            <textarea className={`${inputCls} min-h-[110px] resize-y`} value={content} onChange={(e) => setContent(e.target.value)} placeholder={`${tr('El dato completo, claro y autocontenido (que se entienda sin contexto). Enlaza otras notas con [[Título]].', 'The complete, clear, self-contained fact (understandable without context). Link other notes with [[Title]].')}\n\n${tr(...PLANTILLA)}`} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div>
              <label className={labelCls}>{tr('Tipo', 'Type')}</label>
              <select className={inputCls} value={tipo} onChange={(e) => setTipo(e.target.value as BrainTipo)}>{BRAIN_TIPOS.map((t) => <option key={t} value={t}>{tipoL(t)}</option>)}</select>
            </div>
            <div>
              <label className={labelCls}>{tr('Área', 'Area')}</label>
              <select className={inputCls} value={area} onChange={(e) => setArea(e.target.value as BrainArea | '')}><option value="">{tr('Sin área', 'No area')}</option>{BRAIN_AREAS.map((t) => <option key={t} value={t}>{areaL(t)}</option>)}</select>
            </div>
            <div>
              <label className={labelCls}>{tr('Estado', 'Status')}</label>
              <select className={inputCls} value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value as BrainEstado)} title={tr('Lo que escribes a mano queda Aprobado: tú eres quien revisa.', 'What you write by hand is saved as Approved: you are the reviewer.')}>
                <option value="Aprobado">{tr('Aprobado (lo usa el asistente)', 'Approved (used by the assistant)')}</option>
                <option value="Por revisar">{tr('Por revisar', 'To review')}</option>
                <option value="Requiere decisión">{tr('Requiere decisión', 'Needs decision')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{tr('Enlace de origen', 'Source link')}</label>
              <input className={inputCls} value={enlace} onChange={(e) => setEnlace(e.target.value)} placeholder={tr('https://… (opcional)', 'https://… (optional)')} />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <label className={labelCls}>{tr('Alcance', 'Scope')}</label>
              <div className="flex gap-2 mt-1">
                {canWriteGlobal && (
                  <button
                    type="button"
                    onClick={() => setScope('global')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border transition-colors ${scope === 'global' ? 'bg-blue-500 border-blue-500 text-black' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                  >
                    <Globe size={14} /> {tr('Del negocio', 'Business-wide')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScope('privado')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border transition-colors ${scope === 'privado' ? 'bg-blue-500 border-blue-500 text-black' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                >
                  <Lock size={14} /> {tr('Privado (solo yo)', 'Private (only me)')}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCreate}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {tr('Guardar', 'Save')}
            </button>
          </div>
        </div>
      </div>

      {/* Filtro */}
      <div className="flex gap-2 mb-4">
        {(['global', 'privado'] as BrainScope[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border transition-colors ${filter === s ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
          >
            {s === 'global' ? <Globe size={14} /> : <Lock size={14} />}
            {s === 'global' ? tr('Del negocio', 'Business-wide') : tr('Privado (mío)', 'Private (mine)')}
            <span className="opacity-60">{items.filter((k) => k.alcance === s).length}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {(['todos', ...BRAIN_ESTADOS] as Array<BrainEstado | 'todos'>).map((e) => (
          <button key={e} onClick={() => setEstadoFilter(e)} className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${estadoFilter === e ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>
            {e === 'todos' ? tr('Activas', 'Active') : estadoL(e)} <span className="opacity-60">{e === 'todos' ? porScope.filter((k) => k.estado !== 'Archivado').length : porScope.filter((k) => k.estado === e).length}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {(['todas', ...SECCIONES] as Array<Seccion | 'todas'>).map((sec) => (
          <button key={sec} onClick={() => setSeccionFilter(sec)} className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${seccionFilter === sec ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}>
            {sec === 'todas' ? tr('Todas las secciones', 'All sections') : tr(...SECCION_LABEL[sec])}
          </button>
        ))}
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-lg p-10 text-center text-slate-400 text-sm">
          {estadoFilter !== 'todos' ? tr(`No hay entradas en "${estadoFilter}".`, `There are no entries in "${estadoL(estadoFilter)}".`) : filter === 'global' ? tr('Aún no hay conocimiento global. Agrega el primer dato del negocio arriba.', 'There is no business-wide knowledge yet. Add the first piece of business information above.') : tr('Aún no hay conocimiento privado tuyo.', 'You have no private knowledge yet.')}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div key={item.id} id={`nota-${item.id}`} className={`bg-white border rounded-lg p-4 ${resaltada === item.id ? 'border-blue-400 ring-2 ring-blue-200' : 'border-slate-200'}`}>
              {editingId === item.id ? (
                <div className="space-y-2">
                  <input className={inputCls} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  <textarea className={`${inputCls} min-h-[80px] resize-y`} value={editContent} onChange={(e) => setEditContent(e.target.value)} />
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                    <select className={inputCls} value={editTipo} onChange={(e) => setEditTipo(e.target.value as BrainTipo)}>{BRAIN_TIPOS.map((t) => <option key={t} value={t}>{tipoL(t)}</option>)}</select>
                    <select className={inputCls} value={editArea} onChange={(e) => setEditArea(e.target.value as BrainArea | '')}><option value="">{tr('Sin área', 'No area')}</option>{BRAIN_AREAS.map((t) => <option key={t} value={t}>{areaL(t)}</option>)}</select>
                    <input className={inputCls} value={editEnlace} onChange={(e) => setEditEnlace(e.target.value)} placeholder={tr('Enlace de origen (opcional)', 'Source link (optional)')} />
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <select className={inputCls} value={editSeccion} onChange={(e) => setEditSeccion(e.target.value as Seccion)}>{SECCIONES.map((t) => <option key={t} value={t}>{tr(...SECCION_LABEL[t])}</option>)}</select>
                    <input className={inputCls} value={editFuente} onChange={(e) => setEditFuente(e.target.value)} placeholder={tr('Fuente: de dónde salió', 'Source: where it came from')} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('Qué cambió y por qué (obligatorio)', 'What changed and why (required)')}</label>
                    <input className={inputCls} value={editCambio} onChange={(e) => setEditCambio(e.target.value)} placeholder={tr('Ej. Se actualizó el tope de descuento: antes 10 %, ahora 15 % desde octubre.', 'E.g. The discount cap was updated: it was 10%, now 15% since October.')} />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button onClick={cancelEdit} className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-sm border border-slate-200 text-slate-600 hover:bg-slate-50">
                      <X size={14} /> {tr('Cancelar', 'Cancel')}
                    </button>
                    <button onClick={() => saveEdit(item.id)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-sm bg-blue-600 hover:bg-blue-700 text-white">
                      <Check size={14} /> {tr('Guardar', 'Save')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${estadoTone[item.estado] || estadoTone['Aprobado']}`}>{estadoL(item.estado)}</span>
                      <span className="rounded-full border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">{tr(...SECCION_LABEL[item.seccion])}</span>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">{tipoL(item.tipo)}</span>
                      {item.area && <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">{areaL(item.area)}</span>}
                      {item.source && <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{item.source}</span>}
                      {item.fecha_revision && <span className="text-[10px] text-slate-400">{tr('revisado', 'reviewed')} {item.fecha_revision}</span>}
                    </div>
                    <h3 className="font-medium text-slate-900 text-sm mt-1.5">{item.title}</h3>
                    <TextoNota content={item.content} onAbrir={abrirTitulo} existe={(t) => titulos.has(claveTitulo(t))} />
                    <p className="mt-1 text-[11px] text-slate-500">{tr('Fuente', 'Source')}: {item.fuente || item.source || tr('sin fuente', 'no source')} · {tr('actualizada', 'updated')} {new Date(item.updated_at).toLocaleDateString(tr('es-CO', 'en-US'), { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    {(entrantes.get(item.id)?.length ?? 0) > 0 && (
                      <p className="mt-1 text-[11px] text-slate-500">{tr('Enlazada desde', 'Linked from')}: {entrantes.get(item.id)!.map((n, i) => (
                        <span key={n.id}>{i > 0 && ', '}<button type="button" onClick={() => abrirNota(n as BrainItem)} className="text-blue-700 hover:underline">{n.title}</button></span>
                      ))}</p>
                    )}
                    {item.enlace_origen && <a href={item.enlace_origen} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"><LinkIcon size={11} /> {tr('origen', 'source')}</a>}
                    {/* Revisión: el método no borra, decide. */}
                    {item.estado !== 'Archivado' && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {item.estado !== 'Aprobado' && <button onClick={() => revisar(item, 'Aprobado')} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"><Check size={12} /> {tr('Aprobar', 'Approve')}</button>}
                        {item.estado !== 'Requiere decisión' && <button onClick={() => revisar(item, 'Requiere decisión')} className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-semibold text-orange-800 hover:bg-orange-100"><HelpCircle size={12} /> {tr('Requiere decisión', 'Needs decision')}</button>}
                        <button onClick={() => { setArchivando(archivando === item.id ? null : item.id); setNotaArchivo(''); }} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"><Archive size={12} /> {tr('Archivar', 'Archive')}</button>
                      </div>
                    )}
                    {archivando === item.id && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <label className={labelCls}>{tr('Nota de cierre: qué era, qué se aprendió, dónde quedó', 'Closing note: what it was, what was learned, where it ended up')}</label>
                        <textarea className={`${inputCls} mt-1 min-h-[60px] resize-y`} value={notaArchivo} onChange={(e) => setNotaArchivo(e.target.value)} placeholder={tr('Ej. Era la política de descuentos 2025; se reemplazó por la de octubre 2026, que está en «Política de descuento máximo».', 'E.g. It was the 2025 discount policy; it was replaced by the October 2026 one, which is in “Maximum discount policy”.')} />
                        <div className="mt-2 flex justify-end gap-2">
                          <button onClick={() => setArchivando(null)} className="rounded px-3 py-1.5 text-xs text-slate-600 hover:bg-white">{tr('Cancelar', 'Cancel')}</button>
                          <button onClick={() => revisar(item, 'Archivado', notaArchivo)} disabled={!notaArchivo.trim()} className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{tr('Archivar', 'Archive')}</button>
                        </div>
                      </div>
                    )}
                    <div className="mt-2"><HistorialNota tr={tr} item={item} disponible={capacidad.historial} onRestaurada={async () => { await load(); }} /></div>
                    {(item.bitacora?.length ?? 0) > 0 && (
                      <div className="mt-2">
                        <button onClick={() => setBitacoraAbierta(bitacoraAbierta === item.id ? null : item.id)} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"><History size={12} /> {tr('Bitácora', 'Change log')} ({item.bitacora.length})</button>
                        {bitacoraAbierta === item.id && (
                          <ul className="mt-1 space-y-0.5 border-l-2 border-slate-200 pl-2 text-[11px] text-slate-500">
                            {[...item.bitacora].reverse().map((b, i) => <li key={i}><span className="font-mono">{b.at.slice(0, 10)}</span> · {b.accion}{b.nota ? ` — ${b.nota}` : ''}</li>)}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => startEdit(item)} title={tr('Editar', 'Edit')} className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => handleDelete(item)} title={tr('Borrar del todo (prefiere Archivar)', 'Delete permanently (prefer Archive)')} className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      </>}
    </div>
  );
}
