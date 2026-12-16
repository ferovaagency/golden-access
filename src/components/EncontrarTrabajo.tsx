// Encontrar trabajo (Cola #54): perfil público de freelancer, puestos de
// servicios independientes (publicar es gratis) y solicitudes de contacto.
// Solo servicios: no es bolsa de vacantes laborales. La IA no puntúa ni ordena.
import { useCallback, useEffect, useState } from 'react';
import { useToast, errMsg } from './ui/toast';
import { EmptyState, ErrorState, LoadingState } from './ui/AsyncState';
import {
  type TrabajoPerfil, type TrabajoPuesto, type TrabajoSolicitud,
  borrarPerfil, borrarPuesto, buscarTalento, cerrarPuesto, contactoDe, crearPuesto, crearSolicitud,
  getMiPerfil, guardarPerfil, listarPuestos, listarSolicitudes, parseSkills, responderSolicitud,
  slugify, textoProhibido, CONSENT_VERSION,
} from '../lib/trabajoService';

type Vista = 'perfil' | 'puestos' | 'talento' | 'solicitudes';
const VISTAS: { id: Vista; label: string }[] = [
  { id: 'perfil', label: 'Mi perfil' }, { id: 'puestos', label: 'Puestos' },
  { id: 'talento', label: 'Buscar talento' }, { id: 'solicitudes', label: 'Solicitudes' },
];
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200';
const btn = 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
const btn2 = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const card = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm';
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">{label}</span>{children}</label>
);

const CONSENTS: { key: 'c_publicar' | 'c_ia' | 'c_historial' | 'c_buscadores' | 'c_contacto'; text: string }[] = [
  { key: 'c_publicar', text: 'Autorizo publicar mi perfil (nombre, titular, ciudad, habilidades, experiencia y portafolio) dentro de Ferova One para que otros usuarios me encuentren.' },
  { key: 'c_ia', text: 'Autorizo que la IA de Ferova use los datos de mi perfil solo para sugerir (máximo 3 sugerencias, sin puntaje ni ranking) perfiles a quien busca talento.' },
  { key: 'c_historial', text: 'Autorizo mostrar en mi perfil mi historial de trabajo dentro de Ferova One. No incluyo datos sensibles.' },
  { key: 'c_buscadores', text: 'Autorizo una página pública de mi perfil que los buscadores (Google) puedan indexar. Si no marco esto, mi página pública no se muestra.' },
  { key: 'c_contacto', text: 'Autorizo compartir mi correo con quien me envíe una solicitud, únicamente después de que yo la acepte.' },
];

function PerfilView({ uid, email }: { uid: string; email: string }) {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasPerfil, setHasPerfil] = useState(false);
  const [pubSlug, setPubSlug] = useState<string | null>(null); // slug de la página pública YA guardada
  const [confirmDel, setConfirmDel] = useState(false);
  const [f, setF] = useState({ nombre: '', slug: '', titular: '', ciudad: '', skills: '', experiencia: '', portafolio_url: '', tarifa_referencia: '', mayor_de_edad: false,
    c_publicar: false, c_ia: false, c_historial: false, c_buscadores: false, c_contacto: false });
  useEffect(() => {
    getMiPerfil(uid).then((p) => {
      if (p) { setHasPerfil(true); setPubSlug(p.c_publicar && p.c_buscadores && p.mayor_de_edad ? p.slug : null); setF({ nombre: p.nombre, slug: p.slug, titular: p.titular, ciudad: p.ciudad ?? '', skills: p.habilidades.join(', '), experiencia: p.experiencia,
        portafolio_url: p.portafolio_url ?? '', tarifa_referencia: p.tarifa_referencia ?? '', mayor_de_edad: p.mayor_de_edad,
        c_publicar: p.c_publicar, c_ia: p.c_ia, c_historial: p.c_historial, c_buscadores: p.c_buscadores, c_contacto: p.c_contacto }); }
    }).catch((e) => error(errMsg(e))).finally(() => setLoading(false));
  }, [uid, error]);
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    if (!f.nombre.trim() || !f.titular.trim()) { error('Escribe tu nombre y un titular.'); return; }
    if (!f.mayor_de_edad) { error('Ferova One es solo para mayores de 18 años.'); return; }
    const slug = slugify(f.slug || f.nombre);
    if (slug.length < 3) { error('El enlace debe tener al menos 3 caracteres.'); return; }
    if (textoProhibido(`${f.titular} ${f.experiencia}`)) { error('Quita contenido no permitido (pagos por adelantado, esquemas piramidales o filtros discriminatorios).'); return; }
    if (f.portafolio_url && !/^https?:\/\//i.test(f.portafolio_url)) { error('El portafolio debe empezar con https://'); return; }
    setSaving(true);
    try {
      await guardarPerfil({ user_id: uid, slug, nombre: f.nombre.trim(), titular: f.titular.trim(), ciudad: f.ciudad.trim() || null, habilidades: parseSkills(f.skills),
        experiencia: f.experiencia.trim(), portafolio_url: f.portafolio_url.trim() || null, tarifa_referencia: f.tarifa_referencia.trim() || null, mayor_de_edad: true,
        c_publicar: f.c_publicar, c_ia: f.c_ia, c_historial: f.c_historial, c_buscadores: f.c_buscadores, c_contacto: f.c_contacto });
      setHasPerfil(true); set('slug', slug); setPubSlug(f.c_publicar && f.c_buscadores ? slug : null); success('Perfil guardado.');
    } catch (e) { error(errMsg(e)); } finally { setSaving(false); }
  };
  const del = async () => {
    try { await borrarPerfil(uid); setHasPerfil(false); setPubSlug(null); setConfirmDel(false); success('Perfil borrado.'); } catch (e) { error(errMsg(e)); }
  };
  if (loading) return <LoadingState />;
  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="text-sm text-slate-600">Publicar tu perfil es <strong>gratis</strong>. Esto es para ofrecer <strong>servicios independientes</strong> (no vacantes de empleo). No escribas datos sensibles (salud, religión, política, documentos de identidad).</p>
      </div>
      <div className={`${card} grid gap-3 sm:grid-cols-2`}>
        <Field label="Nombre público"><input className={input} value={f.nombre} maxLength={80} onChange={(e) => set('nombre', e.target.value)} /></Field>
        <Field label="Enlace (ferova…/talento/…)"><input className={input} value={f.slug} placeholder={slugify(f.nombre)} maxLength={60} onChange={(e) => set('slug', e.target.value)} /></Field>
        <Field label="Titular (qué haces)"><input className={input} value={f.titular} maxLength={120} placeholder="Diseñadora gráfica para e-commerce" onChange={(e) => set('titular', e.target.value)} /></Field>
        <Field label="Ciudad"><input className={input} value={f.ciudad} maxLength={80} onChange={(e) => set('ciudad', e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Habilidades (separadas por coma)"><input className={input} value={f.skills} placeholder="SEO, Figma, Copywriting" onChange={(e) => set('skills', e.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Experiencia"><textarea className={input} rows={4} value={f.experiencia} maxLength={2000} onChange={(e) => set('experiencia', e.target.value)} /></Field></div>
        <Field label="Portafolio (https://…)"><input className={input} value={f.portafolio_url} onChange={(e) => set('portafolio_url', e.target.value)} /></Field>
        <Field label="Tarifa de referencia (opcional)"><input className={input} value={f.tarifa_referencia} maxLength={80} placeholder="Desde 40.000 COP/hora" onChange={(e) => set('tarifa_referencia', e.target.value)} /></Field>
      </div>
      <fieldset className={`${card} space-y-3`}>
        <legend className="px-1 text-sm font-semibold text-slate-800">Consentimientos <span className="font-normal text-slate-500">(versión {CONSENT_VERSION}; ninguno viene marcado, puedes retirarlos cuando quieras)</span></legend>
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1" checked={f.mayor_de_edad} onChange={(e) => set('mayor_de_edad', e.target.checked)} /><span>Declaro que soy mayor de 18 años.</span></label>
        {CONSENTS.map((c) => (
          <label key={c.key} className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1" checked={f[c.key]} onChange={(e) => set(c.key, e.target.checked)} /><span>{c.text}</span></label>
        ))}
        <p className="text-xs text-slate-500">Tu correo de cuenta ({email}) no es público. Tratamiento de datos según la política de Ferova; solicita su retiro o borrado desde aquí o escribiendo al equipo.</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={saving} onClick={save}>{saving ? 'Guardando…' : 'Guardar perfil'}</button>
        {pubSlug && <a className={btn2} href={`/talento/${pubSlug}`} target="_blank" rel="noreferrer">Ver página pública</a>}
        {hasPerfil && !confirmDel && <button className={btn2} onClick={() => setConfirmDel(true)}>Borrar perfil</button>}
        {hasPerfil && confirmDel && (
          <span role="alertdialog" aria-label="Confirmar borrado" className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-800">
            ¿Borrar tu perfil y retirar tus consentimientos? No se puede deshacer.
            <button className={btn2} onClick={del}>Sí, borrar</button>
            <button className={btn2} onClick={() => setConfirmDel(false)}>Cancelar</button>
          </span>
        )}
      </div>
    </div>
  );
}

function PuestosView({ uid }: { uid: string }) {
  const { success, error } = useToast();
  const [rows, setRows] = useState<TrabajoPuesto[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [f, setF] = useState({ titulo: '', descripcion: '', skills: '', modalidad: 'remoto' as TrabajoPuesto['modalidad'], ciudad: '', remuneracion: '', acepta: false });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { listarPuestos().then(setRows).catch(setErr); }, []);
  useEffect(load, [load]);
  const crear = async () => {
    if (!f.titulo.trim() || !f.descripcion.trim() || !f.remuneracion.trim()) { error('Título, descripción y remuneración son obligatorios.'); return; }
    if (textoProhibido(`${f.titulo} ${f.descripcion} ${f.remuneracion}`)) { error('Tu aviso incluye contenido no permitido (pagos por adelantado, esquemas piramidales o filtros discriminatorios).'); return; }
    if (!f.acepta) { error('Acepta los términos del puesto para publicar.'); return; }
    setBusy(true);
    try {
      await crearPuesto(uid, { titulo: f.titulo.trim(), descripcion: f.descripcion.trim(), habilidades: parseSkills(f.skills), modalidad: f.modalidad, ciudad: f.ciudad.trim() || null, remuneracion: f.remuneracion.trim() });
      setF({ titulo: '', descripcion: '', skills: '', modalidad: 'remoto', ciudad: '', remuneracion: '', acepta: false }); success('Puesto publicado.'); load();
    } catch (e) { error(errMsg(e)); } finally { setBusy(false); }
  };
  const run = async (fn: () => Promise<void>) => { try { await fn(); load(); } catch (e) { error(errMsg(e)); } };
  return (
    <div className="space-y-4">
      <div className={`${card} grid gap-3 sm:grid-cols-2`}>
        <h3 className="text-sm font-semibold text-slate-800 sm:col-span-2">Publicar un puesto (gratis)</h3>
        <div className="sm:col-span-2"><Field label="Título"><input className={input} value={f.titulo} maxLength={120} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Field></div>
        <div className="sm:col-span-2"><Field label="Qué necesitas"><textarea className={input} rows={4} value={f.descripcion} maxLength={3000} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field></div>
        <Field label="Habilidades (coma)"><input className={input} value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} /></Field>
        <Field label="Modalidad"><select className={input} value={f.modalidad} onChange={(e) => setF({ ...f, modalidad: e.target.value as TrabajoPuesto['modalidad'] })}><option value="remoto">Remoto</option><option value="presencial">Presencial</option><option value="hibrido">Híbrido</option></select></Field>
        <Field label="Ciudad (si aplica)"><input className={input} value={f.ciudad} onChange={(e) => setF({ ...f, ciudad: e.target.value })} /></Field>
        <Field label="Remuneración"><input className={input} value={f.remuneracion} placeholder="500.000 COP por proyecto" onChange={(e) => setF({ ...f, remuneracion: e.target.value })} /></Field>
        <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.acepta} onChange={(e) => setF({ ...f, acepta: e.target.checked })} /><span>Acepto los términos: solo servicios independientes (no vacantes de empleo), sin cobros al freelancer, sin discriminación y sin datos sensibles.</span></label>
        <div className="sm:col-span-2"><button className={btn} disabled={busy} onClick={crear}>{busy ? 'Publicando…' : 'Publicar puesto'}</button></div>
      </div>
      {err ? <ErrorState error={err} onRetry={load} /> : !rows ? <LoadingState /> : rows.length === 0 ? <EmptyState title="Aún no hay puestos" hint="Publica el primero: es gratis." /> : (
        <ul className="space-y-3">{rows.map((p) => (
          <li key={p.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold text-slate-900">{p.titulo}</p><p className="text-xs text-slate-500">{p.modalidad}{p.ciudad ? ` · ${p.ciudad}` : ''} · {p.remuneracion} · {p.estado}</p></div>
              {p.publicador_id === uid && <div className="flex gap-2">
                <button className={btn2} onClick={() => run(() => cerrarPuesto(p.id, p.estado === 'abierto' ? 'cerrado' : 'abierto'))}>{p.estado === 'abierto' ? 'Cerrar' : 'Reabrir'}</button>
                <button className={btn2} onClick={() => run(() => borrarPuesto(p.id))}>Borrar</button></div>}
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{p.descripcion}</p>
            {p.habilidades.length > 0 && <p className="mt-2 text-xs text-slate-500">{p.habilidades.join(' · ')}</p>}
          </li>))}</ul>)}
    </div>
  );
}

function TalentoView({ uid, puestos }: { uid: string; puestos: TrabajoPuesto[] }) {
  const { success, error } = useToast();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<TrabajoPerfil[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [puesto, setPuesto] = useState('');
  const buscar = useCallback(() => { setRows(null); setErr(null); buscarTalento(q).then(setRows).catch(setErr); }, [q]);
  useEffect(() => { buscar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const enviar = async (p: TrabajoPerfil) => {
    const m = (msg[p.user_id] ?? '').trim();
    if (m.length < 10) { error('Escribe un mensaje de al menos 10 caracteres.'); return; }
    if (textoProhibido(m)) { error('Tu mensaje incluye contenido no permitido.'); return; }
    try { await crearSolicitud(uid, p.user_id, m, puesto || null); setMsg((s) => ({ ...s, [p.user_id]: '' })); success('Solicitud enviada.'); } catch (e) { error(errMsg(e)); }
  };
  const mios = puestos.filter((p) => p.publicador_id === uid && p.estado === 'abierto');
  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap gap-2`}>
        <input className={`${input} flex-1`} value={q} placeholder="Habilidad o área (SEO, diseño…)" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && buscar()} />
        <button className={btn} onClick={buscar}>Buscar</button>
        {mios.length > 0 && <select className={`${input} sm:w-64`} value={puesto} onChange={(e) => setPuesto(e.target.value)}><option value="">Sin puesto asociado</option>{mios.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>}
      </div>
      {err ? <ErrorState error={err} onRetry={buscar} /> : !rows ? <LoadingState /> : rows.length === 0 ? <EmptyState title="Sin resultados" hint="Prueba con otra habilidad. Los perfiles aparecen sin ranking ni puntaje." /> : (
        <ul className="grid gap-3 sm:grid-cols-2">{rows.filter((p) => p.user_id !== uid).map((p) => (
          <li key={p.user_id} className={card}>
            <p className="font-semibold text-slate-900">{p.nombre}</p><p className="text-sm text-slate-600">{p.titular}{p.ciudad ? ` · ${p.ciudad}` : ''}</p>
            {p.habilidades.length > 0 && <p className="mt-1 text-xs text-slate-500">{p.habilidades.join(' · ')}</p>}
            {p.experiencia && <p className="mt-2 line-clamp-4 text-sm text-slate-700">{p.experiencia}</p>}
            {p.portafolio_url && <a className="mt-1 inline-block text-xs text-blue-700 underline" href={p.portafolio_url} target="_blank" rel="noreferrer noopener nofollow">Portafolio</a>}
            <textarea className={`${input} mt-3`} rows={2} placeholder="Mensaje para esta persona" value={msg[p.user_id] ?? ''} onChange={(e) => setMsg((s) => ({ ...s, [p.user_id]: e.target.value }))} />
            <button className={`${btn} mt-2`} onClick={() => enviar(p)}>Enviar solicitud</button>
          </li>))}</ul>)}
    </div>
  );
}

function SolicitudesView({ uid }: { uid: string }) {
  const { success, error } = useToast();
  const [rows, setRows] = useState<TrabajoSolicitud[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const load = useCallback(() => { listarSolicitudes().then(setRows).catch(setErr); }, []);
  useEffect(load, [load]);
  const resp = async (id: string, e: 'aceptada' | 'rechazada') => { try { await responderSolicitud(id, e); load(); } catch (x) { error(errMsg(x)); } };
  const ver = async (id: string) => { try { const m = await contactoDe(id); if (m) success(`Contacto: ${m}`); else error('Esta persona no autorizó compartir su correo.'); } catch (x) { error(errMsg(x)); } };
  if (err) return <ErrorState error={err} onRetry={load} />;
  if (!rows) return <LoadingState />;
  if (rows.length === 0) return <EmptyState title="Sin solicitudes" hint="Aquí verás las que envías y las que recibes." />;
  return (
    <ul className="space-y-3">{rows.map((s) => {
      const recibida = s.freelancer_id === uid;
      return (
        <li key={s.id} className={card}>
          <p className="text-xs font-semibold uppercase text-slate-500">{recibida ? 'Recibida' : 'Enviada'} · {s.estado}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{s.mensaje}</p>
          <div className="mt-3 flex gap-2">
            {recibida && s.estado === 'pendiente' && <><button className={btn} onClick={() => resp(s.id, 'aceptada')}>Aceptar</button><button className={btn2} onClick={() => resp(s.id, 'rechazada')}>Rechazar</button></>}
            {!recibida && s.estado === 'aceptada' && <button className={btn2} onClick={() => ver(s.id)}>Ver contacto</button>}
          </div>
        </li>);
    })}</ul>
  );
}

export default function EncontrarTrabajo({ userId, email }: { userId: string; email: string }) {
  const [vista, setVista] = useState<Vista>('perfil');
  const [puestos, setPuestos] = useState<TrabajoPuesto[]>([]);
  useEffect(() => { if (vista === 'talento') listarPuestos().then(setPuestos).catch(() => setPuestos([])); }, [vista]);
  return (
    <section className="mx-auto max-w-4xl space-y-4 p-4">
      <header><h2 className="text-xl font-bold text-slate-900">Encontrar trabajo</h2><p className="text-sm text-slate-500">Perfiles de freelancers y puestos de servicios independientes. Publicar es gratis.</p></header>
      <nav className="flex flex-wrap gap-2" aria-label="Secciones">
        {VISTAS.map((v) => <button key={v.id} onClick={() => setVista(v.id)} aria-current={vista === v.id} className={`rounded-full px-4 py-1.5 text-sm font-medium ${vista === v.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{v.label}</button>)}
      </nav>
      {vista === 'perfil' && <PerfilView uid={userId} email={email} />}
      {vista === 'puestos' && <PuestosView uid={userId} />}
      {vista === 'talento' && <TalentoView uid={userId} puestos={puestos} />}
      {vista === 'solicitudes' && <SolicitudesView uid={userId} />}
    </section>
  );
}
