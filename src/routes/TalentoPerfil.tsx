import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SeoHead } from '../seo/SeoHead';
import { perfilPublico, type PerfilPublico } from '../lib/trabajoService';
import { perfilDescripcion, perfilIncluye, perfilPath, personJsonLd, servicioPath } from '../lib/perfilPlan';

// Página pública de un profesional (y, en Pro, de cada uno de sus servicios: /talento/:slug/:servicio).
// Existe si marcó publicar. Gratis → noindex. Medio/Pro con casilla de buscadores → indexada con schema Person.
// Pro suma enlace a su sitio, testimonios y páginas por servicio. El plan lo resuelve la base, no el navegador.
export default function TalentoPerfil() {
  const { slug = '', servicio } = useParams();
  const [p, setP] = useState<PerfilPublico | null | undefined>(undefined);
  useEffect(() => { perfilPublico(slug).then(setP).catch(() => setP(null)); }, [slug]);
  if (p === undefined) return <main className="min-h-screen bg-slate-50 p-10 text-sm text-slate-500">Cargando…</main>;
  const svc = p && servicio ? p.servicios.find((s) => s.slug === servicio) : undefined;
  if (!p || (servicio && !svc)) return (
    <main className="min-h-screen bg-slate-50 px-4 py-16 text-center">
      <SeoHead title="Perfil no disponible" description="Este perfil no está disponible." path={servicio ? servicioPath(slug, servicio) : perfilPath(slug)} noindex />
      <p className="text-slate-700">Este perfil no está disponible.</p>
      <Link className="mt-4 inline-block text-blue-700 underline" to="/">Ir a Ferova One</Link>
    </main>
  );
  const inc = perfilIncluye(p.plan);
  const indexable = p.indexable;
  const base = `${p.titular}${p.ciudad ? ` · ${p.ciudad}` : ''}`;
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <SeoHead
        title={svc ? `${svc.titulo} — ${p.nombre}` : `${p.nombre} · ${p.titular}`}
        description={svc ? `${svc.titulo} por ${p.nombre}. ${svc.descripcion}`.slice(0, 300) : perfilDescripcion(p)}
        path={svc && servicio ? servicioPath(p.slug, servicio) : perfilPath(p.slug)}
        noindex={!indexable}
        jsonLd={indexable ? personJsonLd(p, p.plan) : undefined}
      />
      <article className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">Talento en Ferova One</p>
        {svc ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{svc.titulo}</h1>
            <p className="mt-1 text-slate-600">por <Link className="underline" to={perfilPath(p.slug)}>{p.nombre}</Link> · {base}</p>
            {svc.descripcion && <p className="mt-6 whitespace-pre-line text-sm leading-6 text-slate-700">{svc.descripcion}</p>}
          </>
        ) : (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{p.nombre}</h1>
            <p className="mt-1 text-slate-600">{base}</p>
            {p.habilidades.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{p.habilidades.map((h) => <li key={h} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{h}</li>)}</ul>}
            {p.experiencia && <p className="mt-6 whitespace-pre-line text-sm leading-6 text-slate-700">{p.experiencia}</p>}
            {p.tarifa_referencia && <p className="mt-4 text-sm text-slate-600">Tarifa de referencia: {p.tarifa_referencia}</p>}
            {inc.paginaPorServicio && p.servicios.length > 0 && (
              <section className="mt-6"><h2 className="text-sm font-semibold text-slate-800">Servicios</h2>
                <ul className="mt-2 space-y-1">{p.servicios.map((s) => <li key={s.slug}><Link className="text-sm text-blue-700 underline" to={servicioPath(p.slug, s.slug)}>{s.titulo}</Link></li>)}</ul></section>
            )}
            {inc.testimonios && p.testimonios.length > 0 && (
              <section className="mt-6"><h2 className="text-sm font-semibold text-slate-800">Testimonios</h2>
                <ul className="mt-2 space-y-3">{p.testimonios.map((t, i) => <li key={i}><blockquote className="border-l-4 border-blue-200 pl-3 text-sm text-slate-700">“{t.texto}”<footer className="mt-1 text-xs text-slate-500">— {t.autor}</footer></blockquote></li>)}</ul></section>
            )}
          </>
        )}
        {!svc && p.portafolio.length > 0 && (
          <section className="mt-6"><h2 className="text-sm font-semibold text-slate-800">Portafolio</h2>
            <ul className="mt-2 space-y-2">{p.portafolio.map((it, i) => (
              <li key={i} className="text-sm text-slate-700">
                {it.url ? <a className="font-medium text-blue-700 underline" href={it.url} target="_blank" rel="noopener nofollow ugc">{it.titulo}</a> : <span className="font-medium">{it.titulo}</span>}
                {it.descripcion && <span className="text-slate-500"> · {it.descripcion}</span>}
              </li>))}</ul></section>
        )}
        <div className="mt-4 flex flex-wrap gap-4">
          {p.portafolio_url && <a className="text-sm text-blue-700 underline" href={p.portafolio_url} target="_blank" rel="noopener nofollow ugc">Ver portafolio</a>}
          {inc.enlaceSitio && p.sitio_url && <a className="text-sm text-blue-700 underline" href={p.sitio_url} target="_blank" rel="noopener ugc">Sitio web</a>}
        </div>
        <p className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">Para contactar a esta persona, entra a <Link className="underline" to="/">Ferova One</Link> y envía una solicitud.</p>
      </article>
    </main>
  );
}
