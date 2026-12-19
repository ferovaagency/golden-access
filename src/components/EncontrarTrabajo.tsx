// Encontrar trabajo (Cola #54): perfil público de freelancer, puestos de
// servicios independientes (publicar es gratis) y solicitudes de contacto.
// Solo servicios: no es bolsa de vacantes laborales. La IA sugiere máximo 3 perfiles y no muestra puntajes.
// Cola #93: perfil estándar (PDF/IA), plan Gratis/Medio/Pro. el consentimiento es v1.1: la prioridad Pro solo
// desempata entre perfiles igual de relevantes.
import { useCallback, useEffect, useState } from 'react';
import { useToast, errMsg } from './ui/toast';
import { EmptyState, ErrorState, LoadingState } from './ui/AsyncState';
import {
  type TrabajoPerfil, type TrabajoPuesto, type TrabajoSolicitud,
  borrarPerfil, borrarPuesto, cerrarPuesto, contactoDe, crearPuesto, crearSolicitud,
  getMiPerfil, guardarPerfil, listarPuestos, listarSolicitudes, parseSkills, responderSolicitud,
  slugify, textoProhibido, CONSENT_VERSION,
  miPlanTrabajo, perfilDesdeFuentes, registrarSeleccion, sugeridos, buscarProfesionales, type TalentoResultado,
} from '../lib/trabajoService';
import { parsePortafolio, parseServicios, parseTestimonios, perfilIncluye, portafolioATexto, serviciosATexto, testimoniosATexto, type PerfilPlan } from '../lib/perfilPlan';
import { textoDeArchivo } from '../lib/textoDeArchivo';
import { useTr } from '../i18n/locale';

// Dos pantallas separadas (pedido de Mafe, 18-dic): "Mi perfil profesional" es solo para el perfil del
// freelancer (y las solicitudes que recibe); "Buscar profesionales" es para quien contrata.
export type ModoTrabajo = 'perfil' | 'buscar';
type Vista = 'perfil' | 'recibidas' | 'buscar' | 'puestos' | 'enviadas';
const VISTAS: Record<ModoTrabajo, { id: Vista; label: [string, string] }[]> = {
  perfil: [{ id: 'perfil', label: ['Mi perfil', 'My profile'] }, { id: 'recibidas', label: ['Solicitudes recibidas', 'Requests received'] }],
  buscar: [{ id: 'buscar', label: ['Buscar', 'Search'] }, { id: 'puestos', label: ['Mis puestos', 'My postings'] }, { id: 'enviadas', label: ['Solicitudes enviadas', 'Requests sent'] }],
};
// Etiquetas visibles de valores guardados (el valor guardado no cambia).
const MODALIDAD_LABEL: Record<string, [string, string]> = { remoto: ['Remoto', 'Remote'], presencial: ['Presencial', 'On-site'], hibrido: ['Híbrido', 'Hybrid'] };
const ESTADO_PUESTO_LABEL: Record<string, [string, string]> = { abierto: ['abierto', 'open'], cerrado: ['cerrado', 'closed'] };
const ESTADO_SOLICITUD_LABEL: Record<string, [string, string]> = { pendiente: ['pendiente', 'pending'], aceptada: ['aceptada', 'accepted'], rechazada: ['rechazada', 'declined'] };
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200';
const btn = 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
const btn2 = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const card = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm';
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block space-y-1"><span className="text-xs font-semibold text-slate-600">{label}</span>{children}</label>
);

const CONSENTS: { key: 'c_publicar' | 'c_ia' | 'c_historial' | 'c_buscadores' | 'c_contacto'; text: [string, string] }[] = [
  { key: 'c_publicar', text: ['Autorizo publicar mi perfil (nombre, titular, ciudad, habilidades, experiencia y portafolio) dentro de Ferova One para que otros usuarios me encuentren.', 'I authorize publishing my profile (name, headline, city, skills, experience and portfolio) within Ferova One so other users can find me.'] },
  { key: 'c_ia', text: ['Autorizo que la IA de Ferova use los datos de mi perfil solo para sugerir (máximo 3 sugerencias) perfiles a quien busca talento. El plan Pro da prioridad solo entre perfiles igual de relevantes; la relevancia siempre va primero.', 'I authorize Ferova\'s AI to use my profile data only to suggest (up to 3 suggestions) profiles to people looking for talent. The Pro plan gives priority only among equally relevant profiles; relevance always comes first.'] },
  { key: 'c_historial', text: ['Autorizo mostrar en mi perfil mi historial de trabajo dentro de Ferova One. No incluyo datos sensibles.', 'I authorize showing my work history on my profile within Ferova One. I do not include sensitive data.'] },
  { key: 'c_buscadores', text: ['Autorizo una página pública de mi perfil que los buscadores (Google) puedan indexar. Si no marco esto, mi página pública no se muestra.', 'I authorize a public page for my profile that search engines (Google) can index. If I do not check this, my public page is not shown.'] },
  { key: 'c_contacto', text: ['Autorizo compartir mi correo con quien me envíe una solicitud, únicamente después de que yo la acepte.', 'I authorize sharing my email with whoever sends me a request, only after I accept it.'] },
];

const PLANES: Record<PerfilPlan, { nombre: [string, string]; texto: [string, string] }> = {
  free: { nombre: ['Gratis', 'Free'], texto: ['Tu perfil y tu página existen, pero la página no se indexa en Google (noindex) y no apareces en búsquedas ni recomendaciones.', 'Your profile and page exist, but the page is not indexed on Google (noindex) and you do not appear in searches or recommendations.'] },
  medio: { nombre: ['Medio', 'Medium'], texto: ['Página indexada con título, descripción y schema Person; apareces en el buscador y entre los 3 candidatos que sugiere la IA (si marcas los consentimientos).', 'Indexed page with title, description and Person schema; you appear in search and among the 3 candidates the AI suggests (if you check the consents).'] },
  pro: { nombre: ['Pro', 'Pro'], texto: ['Todo lo de Medio, con prioridad en búsqueda y recomendaciones, una página por servicio, enlace a tu sitio y testimonios destacados.', 'Everything in Medium, with priority in search and recommendations, one page per service, a link to your site and featured testimonials.'] },
};
function PlanCard({ plan }: { plan: PerfilPlan }) {
  const tr = useTr();
  const p = PLANES[plan];
  return <div className={`${card} border-blue-200 bg-blue-50`}><p className="text-sm text-slate-800"><strong>{tr('Tu plan', 'Your plan')}: {tr(...p.nombre)}.</strong> {tr(...p.texto)}</p></div>;
}

function PerfilView({ uid, email }: { uid: string; email: string }) {
  const tr = useTr();
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasPerfil, setHasPerfil] = useState(false);
  const [pubSlug, setPubSlug] = useState<string | null>(null); // slug de la página pública YA guardada
  const [confirmDel, setConfirmDel] = useState(false);
  const [plan, setPlan] = useState<PerfilPlan>('free');
  const [origen, setOrigen] = useState<'manual' | 'pdf' | 'ia'>('manual');
  const [src, setSrc] = useState({ pdf: null as File | null, urls: '' });
  const [fuente, setFuente] = useState<'cv' | 'web' | null>(null);
  const [armando, setArmando] = useState(false);
  const [f, setF] = useState({ nombre: '', slug: '', titular: '', ciudad: '', skills: '', experiencia: '', portafolio_url: '', tarifa_referencia: '', mayor_de_edad: false, sitio_url: '', testimonios: '', servicios: '', portafolio: '',
    c_publicar: false, c_ia: false, c_historial: false, c_buscadores: false, c_contacto: false });
  useEffect(() => {
    getMiPerfil(uid).then((p) => {
      if (p) { setHasPerfil(true); setPubSlug(p.c_publicar && p.mayor_de_edad ? p.slug : null); setOrigen(p.origen ?? 'manual'); setF({ nombre: p.nombre, slug: p.slug, titular: p.titular, ciudad: p.ciudad ?? '', skills: p.habilidades.join(', '), experiencia: p.experiencia,
        portafolio_url: p.portafolio_url ?? '', tarifa_referencia: p.tarifa_referencia ?? '', mayor_de_edad: p.mayor_de_edad,
        sitio_url: p.sitio_url ?? '', testimonios: testimoniosATexto(p.testimonios ?? []), servicios: serviciosATexto(p.servicios ?? []), portafolio: portafolioATexto(p.portafolio ?? []),
        c_publicar: p.c_publicar, c_ia: p.c_ia, c_historial: p.c_historial, c_buscadores: p.c_buscadores, c_contacto: p.c_contacto }); }
    }).catch((e) => error(errMsg(e))).finally(() => setLoading(false));
  }, [uid, error]);
  useEffect(() => { miPlanTrabajo().then(setPlan).catch(() => setPlan('free')); }, []);
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const armar = async () => {
    const urls = fuente === 'web' ? src.urls.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean) : [];
    const pdf = fuente === 'cv' ? src.pdf : null;
    if (fuente === 'cv' && !pdf) { error(tr('Elige el PDF de tu CV.', 'Choose your CV PDF.')); return; }
    if (fuente === 'web' && urls.length === 0) { error(tr('Pega el enlace de tu página.', 'Paste your page link.')); return; }
    if (urls.some((u) => !/^https:\/\//i.test(u))) { error(tr('Los enlaces deben empezar con https://', 'Links must start with https://')); return; }
    if (pdf && (pdf.type !== 'application/pdf' || pdf.size > 5_000_000)) { error(tr('El archivo debe ser un PDF de máximo 5 MB.', 'The file must be a PDF of 5 MB maximum.')); return; }
    if (urls.some((u) => /linkedin\.com|lnkd\.in/i.test(u))) { error(tr('LinkedIn no se lee automáticamente: en LinkedIn usa "Guardar en PDF" y sube ese archivo.', 'LinkedIn is not read automatically: in LinkedIn use "Save to PDF" and upload that file.')); return; }
    setArmando(true);
    try {
      let pdfBase64: string | undefined;
      if (pdf) { const buf = new Uint8Array(await pdf.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000)); pdfBase64 = btoa(bin); }
      const { borrador: b, origen: o } = await perfilDesdeFuentes({ pdfBase64, pdfNombre: pdf?.name, urls });
      setF((s) => ({ ...s, nombre: b.nombre || s.nombre, titular: b.titular || s.titular, ciudad: b.ciudad || s.ciudad, skills: b.habilidades.length ? b.habilidades.join(', ') : s.skills,
        experiencia: b.experiencia || s.experiencia, portafolio_url: b.portafolio_url || s.portafolio_url, sitio_url: b.sitio_url || s.sitio_url,
        testimonios: b.testimonios.length ? testimoniosATexto(b.testimonios) : s.testimonios, servicios: b.servicios.length ? serviciosATexto(b.servicios) : s.servicios,
        portafolio: b.portafolio?.length ? portafolioATexto(b.portafolio) : s.portafolio }));
      setOrigen(o); success(tr('Borrador listo: revísalo y corrígelo antes de guardar.', 'Draft ready: review and correct it before saving.'));
    } catch (e) { error(errMsg(e)); } finally { setArmando(false); }
  };
  const save = async () => {
    if (!f.nombre.trim() || !f.titular.trim()) { error(tr('Escribe tu nombre y un titular.', 'Write your name and a headline.')); return; }
    if (!f.mayor_de_edad) { error(tr('Ferova One es solo para mayores de 18 años.', 'Ferova One is only for people over 18.')); return; }
    const slug = slugify(f.slug || f.nombre);
    if (slug.length < 3) { error(tr('El enlace debe tener al menos 3 caracteres.', 'The link must have at least 3 characters.')); return; }
    if (textoProhibido(`${f.titular} ${f.experiencia}`)) { error(tr('Quita contenido no permitido (pagos por adelantado, esquemas piramidales o filtros discriminatorios).', 'Remove disallowed content (upfront payments, pyramid schemes or discriminatory filters).')); return; }
    if (f.portafolio_url && !/^https?:\/\//i.test(f.portafolio_url)) { error(tr('El portafolio debe empezar con https://', 'The portfolio must start with https://')); return; }
    if (f.sitio_url && !/^https:\/\//i.test(f.sitio_url)) { error(tr('El sitio web debe empezar con https://', 'The website must start with https://')); return; }
    if (textoProhibido(`${f.testimonios} ${f.servicios}`)) { error(tr('Quita contenido no permitido de testimonios o servicios.', 'Remove disallowed content from testimonials or services.')); return; }
    setSaving(true);
    try {
      await guardarPerfil({ user_id: uid, slug, nombre: f.nombre.trim(), titular: f.titular.trim(), ciudad: f.ciudad.trim() || null, habilidades: parseSkills(f.skills),
        experiencia: f.experiencia.trim(), portafolio_url: f.portafolio_url.trim() || null, tarifa_referencia: f.tarifa_referencia.trim() || null, mayor_de_edad: true, origen, sitio_url: f.sitio_url.trim() || null,
        testimonios: parseTestimonios(f.testimonios), servicios: parseServicios(f.servicios), portafolio: parsePortafolio(f.portafolio),
        c_publicar: f.c_publicar, c_ia: f.c_ia, c_historial: f.c_historial, c_buscadores: f.c_buscadores, c_contacto: f.c_contacto });
      setHasPerfil(true); set('slug', slug); setPubSlug(f.c_publicar ? slug : null); success(tr('Perfil guardado.', 'Profile saved.'));
    } catch (e) { error(errMsg(e)); } finally { setSaving(false); }
  };
  const del = async () => {
    try { await borrarPerfil(uid); setHasPerfil(false); setPubSlug(null); setConfirmDel(false); success(tr('Perfil borrado.', 'Profile deleted.')); } catch (e) { error(errMsg(e)); }
  };
  if (loading) return <LoadingState />;
  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="text-sm text-slate-600">{tr(<>Publicar tu perfil es <strong>gratis</strong>. Esto es para ofrecer <strong>servicios independientes</strong> (no vacantes de empleo). No escribas datos sensibles (salud, religión, política, documentos de identidad).</>, <>Publishing your profile is <strong>free</strong>. This is for offering <strong>independent services</strong> (not job openings). Do not write sensitive data (health, religion, politics, identity documents).</>)}</p>
      </div>
      <PlanCard plan={plan} />
      <div className={`${card} space-y-3`}>
        <h3 className="text-sm font-semibold text-slate-800">{tr('Llenar mi perfil automáticamente', 'Fill in my profile automatically')}</h3>
        <p className="text-xs text-slate-500">{tr('La IA arma un borrador con lo que encuentre; tú lo revisas y lo corriges antes de guardar. No guardamos el PDF ni leemos LinkedIn automáticamente.', 'The AI builds a draft from what it finds; you review and correct it before saving. We do not store the PDF or read LinkedIn automatically.')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={fuente === 'cv'} onClick={() => setFuente(fuente === 'cv' ? null : 'cv')} className={fuente === 'cv' ? btn : btn2}>{tr('Subir mi CV (PDF)', 'Upload my CV (PDF)')}</button>
          <button type="button" aria-pressed={fuente === 'web'} onClick={() => setFuente(fuente === 'web' ? null : 'web')} className={fuente === 'web' ? btn : btn2}>{tr('Desde mi página web', 'From my website')}</button>
        </div>
        {fuente === 'cv' && (
          <Field label={tr('Tu CV o el PDF de tu perfil de LinkedIn (en LinkedIn: Más › Guardar en PDF), máx. 5 MB', 'Your CV or your LinkedIn profile PDF (in LinkedIn: More › Save to PDF), max. 5 MB')}>
            <input className={input} type="file" accept="application/pdf" onChange={(e) => setSrc((s) => ({ ...s, pdf: e.target.files?.[0] ?? null }))} />
          </Field>
        )}
        {fuente === 'web' && (
          <Field label={tr('Enlace de tu página (https://…). Si tu portafolio está en otra dirección, pégala también, separada por espacio', 'Link to your page (https://…). If your portfolio is at another address, paste it too, separated by a space')}>
            <input className={input} value={src.urls} placeholder="https://mi-sitio.com https://mi-sitio.com/portafolio" onChange={(e) => setSrc((s) => ({ ...s, urls: e.target.value }))} />
          </Field>
        )}
        {fuente && <button className={btn} disabled={armando} onClick={armar}>{armando ? tr('Leyendo…', 'Reading…') : tr('Llenar mi perfil', 'Fill in my profile')}</button>}
      </div>
      <div className={`${card} grid gap-3 sm:grid-cols-2`}>
        <Field label={tr('Nombre público', 'Public name')}><input className={input} value={f.nombre} maxLength={80} onChange={(e) => set('nombre', e.target.value)} /></Field>
        <Field label={tr('Enlace (ferova…/talento/…)', 'Link (ferova…/talento/…)')}><input className={input} value={f.slug} placeholder={slugify(f.nombre)} maxLength={60} onChange={(e) => set('slug', e.target.value)} /></Field>
        <Field label={tr('Titular (qué haces)', 'Headline (what you do)')}><input className={input} value={f.titular} maxLength={120} placeholder={tr('Diseñadora gráfica para e-commerce', 'Graphic designer for e-commerce')} onChange={(e) => set('titular', e.target.value)} /></Field>
        <Field label={tr('Ciudad', 'City')}><input className={input} value={f.ciudad} maxLength={80} onChange={(e) => set('ciudad', e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label={tr('Habilidades (separadas por coma)', 'Skills (comma-separated)')}><input className={input} value={f.skills} placeholder={tr('SEO, Figma, Copywriting', 'SEO, Figma, Copywriting')} onChange={(e) => set('skills', e.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label={tr('Experiencia', 'Experience')}><textarea className={input} rows={4} value={f.experiencia} maxLength={2000} onChange={(e) => set('experiencia', e.target.value)} /></Field></div>
        <Field label={tr('Portafolio (https://…)', 'Portfolio (https://…)')}><input className={input} value={f.portafolio_url} onChange={(e) => set('portafolio_url', e.target.value)} /></Field>
        <Field label={tr('Tarifa de referencia (opcional)', 'Reference rate (optional)')}><input className={input} value={f.tarifa_referencia} maxLength={80} placeholder={tr('Desde 40.000 COP/hora', 'From 40,000 COP/hour')} onChange={(e) => set('tarifa_referencia', e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label={tr('Trabajos del portafolio (uno por línea: Título | https://… | descripción; máx. 8)', 'Portfolio works (one per line: Title | https://… | description; max. 8)')}><textarea className={input} rows={4} value={f.portafolio} placeholder={tr('Tienda de café | https://cafe.co | Rediseño y SEO', 'Coffee shop | https://cafe.co | Redesign and SEO')} onChange={(e) => set('portafolio', e.target.value)} /></Field></div>
      </div>
      <div className={`${card} grid gap-3 sm:grid-cols-2`}>
        <h3 className="text-sm font-semibold text-slate-800 sm:col-span-2">{tr('Plan Pro', 'Pro plan')} <span className="font-normal text-slate-500">{perfilIncluye(plan).enlaceSitio ? tr('(activo en tu cuenta)', '(active on your account)') : tr('(se muestra en tu página solo con plan Pro)', '(shown on your page only with the Pro plan)')}</span></h3>
        <div className="sm:col-span-2"><Field label={tr('Sitio web propio (https://…)', 'Your own website (https://…)')}><input className={input} value={f.sitio_url} onChange={(e) => set('sitio_url', e.target.value)} /></Field></div>
        <Field label={tr('Servicios (uno por línea: Título: descripción; máx. 6)', 'Services (one per line: Title: description; max. 6)')}><textarea className={input} rows={4} value={f.servicios} onChange={(e) => set('servicios', e.target.value)} /></Field>
        <Field label={tr('Testimonios (uno por línea: Autor: texto; máx. 6)', 'Testimonials (one per line: Author: text; max. 6)')}><textarea className={input} rows={4} value={f.testimonios} onChange={(e) => set('testimonios', e.target.value)} /></Field>
      </div>
      <fieldset className={`${card} space-y-3`}>
        <legend className="px-1 text-sm font-semibold text-slate-800">{tr('Consentimientos', 'Consents')} <span className="font-normal text-slate-500">({tr('versión', 'version')} {CONSENT_VERSION}; {tr('ninguno viene marcado, puedes retirarlos cuando quieras', 'none is pre-checked, you can withdraw them whenever you want')})</span></legend>
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1" checked={f.mayor_de_edad} onChange={(e) => set('mayor_de_edad', e.target.checked)} /><span>{tr('Declaro que soy mayor de 18 años.', 'I declare that I am over 18 years old.')}</span></label>
        {CONSENTS.map((c) => (
          <label key={c.key} className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1" checked={f[c.key]} onChange={(e) => set(c.key, e.target.checked)} /><span>{tr(...c.text)}</span></label>
        ))}
        <p className="text-xs text-slate-500">{tr('Tu correo de cuenta', 'Your account email')} ({email}) {tr('no es público. Tratamiento de datos según la política de Ferova; solicita su retiro o borrado desde aquí o escribiendo al equipo.', 'is not public. Data is processed under Ferova\'s policy; request its withdrawal or deletion from here or by writing to the team.')}</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={saving} onClick={save}>{saving ? tr('Guardando…', 'Saving…') : tr('Guardar perfil', 'Save profile')}</button>
        {pubSlug && <a className={btn2} href={`/talento/${pubSlug}`} target="_blank" rel="noreferrer">{tr('Ver página pública', 'View public page')}</a>}
        {hasPerfil && !confirmDel && <button className={btn2} onClick={() => setConfirmDel(true)}>{tr('Borrar perfil', 'Delete profile')}</button>}
        {hasPerfil && confirmDel && (
          <span role="alertdialog" aria-label={tr('Confirmar borrado', 'Confirm deletion')} className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-800">
            {tr('¿Borrar tu perfil y retirar tus consentimientos? No se puede deshacer.', 'Delete your profile and withdraw your consents? This cannot be undone.')}
            <button className={btn2} onClick={del}>{tr('Sí, borrar', 'Yes, delete')}</button>
            <button className={btn2} onClick={() => setConfirmDel(false)}>{tr('Cancelar', 'Cancel')}</button>
          </span>
        )}
      </div>
    </div>
  );
}

function PuestosView({ uid }: { uid: string }) {
  const tr = useTr();
  const { success, error } = useToast();
  const [rows, setRows] = useState<TrabajoPuesto[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [f, setF] = useState({ titulo: '', descripcion: '', skills: '', modalidad: 'remoto' as TrabajoPuesto['modalidad'], ciudad: '', remuneracion: '', acepta: false });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { listarPuestos().then(setRows).catch(setErr); }, []);
  useEffect(load, [load]);
  const crear = async () => {
    if (!f.titulo.trim() || !f.descripcion.trim() || !f.remuneracion.trim()) { error(tr('Título, descripción y remuneración son obligatorios.', 'Title, description and compensation are required.')); return; }
    if (textoProhibido(`${f.titulo} ${f.descripcion} ${f.remuneracion}`)) { error(tr('Tu aviso incluye contenido no permitido (pagos por adelantado, esquemas piramidales o filtros discriminatorios).', 'Your posting includes disallowed content (upfront payments, pyramid schemes or discriminatory filters).')); return; }
    if (!f.acepta) { error(tr('Acepta los términos del puesto para publicar.', 'Accept the posting terms to publish.')); return; }
    setBusy(true);
    try {
      await crearPuesto(uid, { titulo: f.titulo.trim(), descripcion: f.descripcion.trim(), habilidades: parseSkills(f.skills), modalidad: f.modalidad, ciudad: f.ciudad.trim() || null, remuneracion: f.remuneracion.trim() });
      setF({ titulo: '', descripcion: '', skills: '', modalidad: 'remoto', ciudad: '', remuneracion: '', acepta: false }); success(tr('Puesto publicado.', 'Posting published.')); load();
    } catch (e) { error(errMsg(e)); } finally { setBusy(false); }
  };
  const run = async (fn: () => Promise<void>) => { try { await fn(); load(); } catch (e) { error(errMsg(e)); } };
  return (
    <div className="space-y-4">
      <div className={`${card} grid gap-3 sm:grid-cols-2`}>
        <h3 className="text-sm font-semibold text-slate-800 sm:col-span-2">{tr('Publicar un puesto (gratis)', 'Post a job (free)')}</h3>
        <div className="sm:col-span-2"><Field label={tr('Título', 'Title')}><input className={input} value={f.titulo} maxLength={120} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Field></div>
        <div className="sm:col-span-2"><Field label={tr('Qué necesitas', 'What you need')}><textarea className={input} rows={4} value={f.descripcion} maxLength={3000} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field></div>
        <Field label={tr('Habilidades (coma)', 'Skills (comma-separated)')}><input className={input} value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} /></Field>
        <Field label={tr('Modalidad', 'Work mode')}><select className={input} value={f.modalidad} onChange={(e) => setF({ ...f, modalidad: e.target.value as TrabajoPuesto['modalidad'] })}><option value="remoto">{tr(...MODALIDAD_LABEL.remoto)}</option><option value="presencial">{tr(...MODALIDAD_LABEL.presencial)}</option><option value="hibrido">{tr(...MODALIDAD_LABEL.hibrido)}</option></select></Field>
        <Field label={tr('Ciudad (si aplica)', 'City (if applicable)')}><input className={input} value={f.ciudad} onChange={(e) => setF({ ...f, ciudad: e.target.value })} /></Field>
        <Field label={tr('Remuneración', 'Compensation')}><input className={input} value={f.remuneracion} placeholder={tr('500.000 COP por proyecto', '500,000 COP per project')} onChange={(e) => setF({ ...f, remuneracion: e.target.value })} /></Field>
        <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.acepta} onChange={(e) => setF({ ...f, acepta: e.target.checked })} /><span>{tr('Acepto los términos: solo servicios independientes (no vacantes de empleo), sin cobros al freelancer, sin discriminación y sin datos sensibles.', 'I accept the terms: independent services only (not job openings), no charges to the freelancer, no discrimination and no sensitive data.')}</span></label>
        <div className="sm:col-span-2"><button className={btn} disabled={busy} onClick={crear}>{busy ? tr('Publicando…', 'Publishing…') : tr('Publicar puesto', 'Post job')}</button></div>
      </div>
      {err ? <ErrorState error={err} onRetry={load} /> : !rows ? <LoadingState /> : rows.length === 0 ? <EmptyState title={tr('Aún no hay puestos', 'No postings yet')} hint={tr('Publica el primero: es gratis.', 'Publish the first one: it is free.')} /> : (
        <ul className="space-y-3">{rows.map((p) => (
          <li key={p.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold text-slate-900">{p.titulo}</p><p className="text-xs text-slate-500">{MODALIDAD_LABEL[p.modalidad] ? tr(...MODALIDAD_LABEL[p.modalidad]) : p.modalidad}{p.ciudad ? ` · ${p.ciudad}` : ''} · {p.remuneracion} · {ESTADO_PUESTO_LABEL[p.estado] ? tr(...ESTADO_PUESTO_LABEL[p.estado]) : p.estado}</p></div>
              {p.publicador_id === uid && <div className="flex gap-2">
                <button className={btn2} onClick={() => run(() => cerrarPuesto(p.id, p.estado === 'abierto' ? 'cerrado' : 'abierto'))}>{p.estado === 'abierto' ? tr('Cerrar', 'Close') : tr('Reabrir', 'Reopen')}</button>
                <button className={btn2} onClick={() => run(() => borrarPuesto(p.id))}>{tr('Borrar', 'Delete')}</button></div>}
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{p.descripcion}</p>
            {p.habilidades.length > 0 && <p className="mt-2 text-xs text-slate-500">{p.habilidades.join(' · ')}</p>}
          </li>))}</ul>)}
    </div>
  );
}

function BuscarView({ uid, puestos }: { uid: string; puestos: TrabajoPuesto[] }) {
  const tr = useTr();
  const { success, error } = useToast();
  const [texto, setTexto] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [rows, setRows] = useState<TalentoResultado[] | null | undefined>(undefined); // undefined = aún no busca
  const [err, setErr] = useState<unknown>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [puesto, setPuesto] = useState('');
  const buscar = async (t = texto) => {
    if (t.trim().length < 3) { error(tr('Escribe, pega o sube lo que buscas.', 'Write, paste or upload what you are looking for.')); return; }
    setRows(null); setErr(null);
    try { setRows(await buscarProfesionales(t)); } catch (e) { setErr(e); }
  };
  const subir = async (file?: File) => {
    if (!file) return;
    setLeyendo(true);
    try { const t = await textoDeArchivo(file); setTexto(t); await buscar(t); } catch (e) { error(errMsg(e)); } finally { setLeyendo(false); }
  };
  const usarPuesto = (id: string) => {
    setPuesto(id);
    const p = puestos.find((x) => x.id === id);
    if (p) setTexto(`${p.titulo}\n${p.descripcion}\n${p.habilidades.join(', ')}`);
  };
  const enviar = async (p: TalentoResultado) => {
    const m = (msg[p.user_id] ?? '').trim();
    if (m.length < 10) { error(tr('Escribe un mensaje de al menos 10 caracteres.', 'Write a message of at least 10 characters.')); return; }
    if (textoProhibido(m)) { error(tr('Tu mensaje incluye contenido no permitido.', 'Your message includes disallowed content.')); return; }
    try { await crearSolicitud(uid, p.user_id, m, puesto || null); setMsg((s) => ({ ...s, [p.user_id]: '' })); success(tr('Solicitud enviada.', 'Request sent.')); } catch (e) { error(errMsg(e)); }
  };
  const mios = puestos.filter((p) => p.publicador_id === uid && p.estado === 'abierto');
  const top = rows ? sugeridos(rows) : [];
  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <Field label={tr('¿A quién buscas? Escribe, pega el aviso del puesto o el perfil que necesitas', 'Who are you looking for? Write, paste the job posting or the profile you need')}>
          <textarea className={input} rows={5} value={texto} maxLength={6000} placeholder={tr('Ej.: Consultor SEO técnico con experiencia en Shopify y migraciones, remoto, por proyecto.', 'E.g.: Technical SEO consultant with Shopify and migration experience, remote, per project.')} onChange={(e) => setTexto(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btn} disabled={leyendo || rows === null} onClick={() => buscar()}>{rows === null ? tr('Buscando…', 'Searching…') : tr('Buscar profesionales', 'Search professionals')}</button>
          <label className={`${btn2} cursor-pointer`}>
            {leyendo ? tr('Leyendo archivo…', 'Reading file…') : tr('Subir el puesto (PDF o .txt)', 'Upload the job posting (PDF or .txt)')}
            <input type="file" accept="application/pdf,.pdf,text/plain,.txt,.md" className="hidden" onChange={(e) => { subir(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {mios.length > 0 && <select className={`${input} sm:w-64`} value={puesto} onChange={(e) => usarPuesto(e.target.value)}><option value="">{tr('Usar uno de mis puestos…', 'Use one of my postings…')}</option>{mios.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select>}
        </div>
        <p className="text-xs text-slate-500">{tr('Solo aparecen profesionales con plan Medio o Pro, ordenados por qué tan bien encajan sus habilidades y experiencia con lo que buscas. Entre perfiles igual de relevantes, Pro va primero.', 'Only professionals with a Medium or Pro plan appear, ordered by how well their skills and experience match what you are looking for. Among equally relevant profiles, Pro goes first.')}</p>
      </div>
      {err ? <ErrorState error={err} onRetry={() => buscar()} /> : rows === undefined ? null : rows === null ? <LoadingState /> : rows.length === 0 ? <EmptyState title={tr('Sin resultados', 'No results')} hint={tr('Prueba describiendo las habilidades que necesitas (por ejemplo: SEO, Shopify, Figma).', 'Try describing the skills you need (for example: SEO, Shopify, Figma).')} /> : (
        <>
        {top.length > 0 && <p className="text-xs text-slate-500">{tr('Mejores coincidencias', 'Best matches')}: {top.map((p) => p.nombre).join(', ')}. {tr('Aprendemos de lo que buscas y de los perfiles que eliges.', 'We learn from what you search for and the profiles you choose.')}</p>}
        <ul className="grid gap-3 sm:grid-cols-2">{rows.filter((p) => p.user_id !== uid).map((p) => (
          <li key={p.user_id} className={card}>
            <p className="font-semibold text-slate-900">{p.nombre} {top.some((x) => x.user_id === p.user_id) && <span className="ml-1 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">{tr('Sugerido', 'Suggested')}</span>}{p.destacado && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{tr('Destacado', 'Featured')}</span>}</p>
            <p className="text-sm text-slate-600">{p.titular}{p.ciudad ? ` · ${p.ciudad}` : ''}</p>
            {p.coincidencias && p.coincidencias.length > 0 && <p className="mt-1 text-xs text-emerald-700">{tr('Coincide en', 'Matches on')}: {p.coincidencias.join(' · ')}</p>}
            {p.habilidades.length > 0 && <p className="mt-1 text-xs text-slate-500">{p.habilidades.join(' · ')}</p>}
            {p.experiencia && <p className="mt-2 line-clamp-4 text-sm text-slate-700">{p.experiencia}</p>}
            {p.portafolio_url && <a className="mt-1 inline-block text-xs text-blue-700 underline" href={p.portafolio_url} target="_blank" rel="noreferrer noopener nofollow">{tr('Portafolio', 'Portfolio')}</a>}
            <a className="mt-1 ml-3 inline-block text-xs text-blue-700 underline" href={`/talento/${p.slug}`} target="_blank" rel="noreferrer" onClick={() => registrarSeleccion(p.busqueda_id, p.slug)}>{tr('Ver perfil', 'View profile')}</a>
            <textarea className={`${input} mt-3`} rows={2} placeholder={tr('Mensaje para esta persona', 'Message for this person')} value={msg[p.user_id] ?? ''} onChange={(e) => setMsg((s) => ({ ...s, [p.user_id]: e.target.value }))} />
            <button className={`${btn} mt-2`} onClick={() => enviar(p)}>{tr('Enviar solicitud', 'Send request')}</button>
          </li>))}</ul>
        </>)}
    </div>
  );
}

function SolicitudesView({ uid, tipo }: { uid: string; tipo: 'recibidas' | 'enviadas' }) {
  const tr = useTr();
  const { success, error } = useToast();
  const [rows, setRows] = useState<TrabajoSolicitud[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const load = useCallback(() => { listarSolicitudes().then(setRows).catch(setErr); }, []);
  useEffect(load, [load]);
  const resp = async (id: string, e: 'aceptada' | 'rechazada') => { try { await responderSolicitud(id, e); load(); } catch (x) { error(errMsg(x)); } };
  const ver = async (id: string) => { try { const m = await contactoDe(id); if (m) success(`${tr('Contacto', 'Contact')}: ${m}`); else error(tr('Esta persona no autorizó compartir su correo.', 'This person did not authorize sharing their email.')); } catch (x) { error(errMsg(x)); } };
  if (err) return <ErrorState error={err} onRetry={load} />;
  if (!rows) return <LoadingState />;
  const mias = rows.filter((s) => (tipo === 'recibidas' ? s.freelancer_id === uid : s.publicador_id === uid));
  if (mias.length === 0) return <EmptyState title={tr('Sin solicitudes', 'No requests')} hint={tipo === 'recibidas' ? tr('Aquí verás quién quiere contratarte.', 'Here you will see who wants to hire you.') : tr('Aquí verás las solicitudes que envías desde Buscar.', 'Here you will see the requests you send from Search.')} />;
  return (
    <ul className="space-y-3">{mias.map((s) => {
      const recibida = s.freelancer_id === uid;
      return (
        <li key={s.id} className={card}>
          <p className="text-xs font-semibold uppercase text-slate-500">{recibida ? tr('Recibida', 'Received') : tr('Enviada', 'Sent')} · {ESTADO_SOLICITUD_LABEL[s.estado] ? tr(...ESTADO_SOLICITUD_LABEL[s.estado]) : s.estado}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{s.mensaje}</p>
          <div className="mt-3 flex gap-2">
            {recibida && s.estado === 'pendiente' && <><button className={btn} onClick={() => resp(s.id, 'aceptada')}>{tr('Aceptar', 'Accept')}</button><button className={btn2} onClick={() => resp(s.id, 'rechazada')}>{tr('Rechazar', 'Decline')}</button></>}
            {!recibida && s.estado === 'aceptada' && <button className={btn2} onClick={() => ver(s.id)}>{tr('Ver contacto', 'View contact')}</button>}
          </div>
        </li>);
    })}</ul>
  );
}

export default function EncontrarTrabajo({ userId, email, modo = 'perfil' }: { userId: string; email: string; modo?: ModoTrabajo }) {
  const tr = useTr();
  const vistas = VISTAS[modo];
  const [vista, setVista] = useState<Vista>(vistas[0].id);
  useEffect(() => { setVista(VISTAS[modo][0].id); }, [modo]);
  const [puestos, setPuestos] = useState<TrabajoPuesto[]>([]);
  useEffect(() => { if (vista === 'buscar') listarPuestos().then(setPuestos).catch(() => setPuestos([])); }, [vista]);
  const titulo = modo === 'perfil'
    ? { h: tr('Mi perfil profesional', 'My professional profile'), p: tr('Tu perfil de freelancer para ofrecer servicios. Publicarlo es gratis.', 'Your freelancer profile to offer services. Publishing it is free.') }
    : { h: tr('Buscar profesionales', 'Search professionals'), p: tr('Escribe, pega o sube lo que necesitas y te mostramos los perfiles que mejor encajan.', 'Write, paste or upload what you need and we show you the best-fitting profiles.') };
  return (
    <section className="mx-auto max-w-4xl space-y-4 p-4">
      <header><h2 className="text-xl font-bold text-slate-900">{titulo.h}</h2><p className="text-sm text-slate-500">{titulo.p}</p></header>
      <nav className="flex flex-wrap gap-2" aria-label={tr('Secciones', 'Sections')}>
        {vistas.map((v) => <button key={v.id} onClick={() => setVista(v.id)} aria-current={vista === v.id} className={`rounded-full px-4 py-1.5 text-sm font-medium ${vista === v.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{tr(...v.label)}</button>)}
      </nav>
      {vista === 'perfil' && <PerfilView uid={userId} email={email} />}
      {vista === 'recibidas' && <SolicitudesView uid={userId} tipo="recibidas" />}
      {vista === 'buscar' && <BuscarView uid={userId} puestos={puestos} />}
      {vista === 'puestos' && <PuestosView uid={userId} />}
      {vista === 'enviadas' && <SolicitudesView uid={userId} tipo="enviadas" />}
    </section>
  );
}
