import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SeoHead } from '../seo/SeoHead';
import { perfilPublico, type PerfilPublico } from '../lib/trabajoService';

// Página pública de un freelancer. Solo existe si marcó publicar + buscadores
// (la función de base de datos no devuelve nada en otro caso).
export default function TalentoPerfil() {
  const { slug = '' } = useParams();
  const [p, setP] = useState<PerfilPublico | null | undefined>(undefined);
  useEffect(() => { perfilPublico(slug).then(setP).catch(() => setP(null)); }, [slug]);
  if (p === undefined) return <main className="min-h-screen bg-slate-50 p-10 text-sm text-slate-500">Cargando…</main>;
  if (!p) return (
    <main className="min-h-screen bg-slate-50 px-4 py-16 text-center">
      <SeoHead title="Perfil no disponible" description="Este perfil no está disponible." path={`/talento/${slug}`} noindex />
      <p className="text-slate-700">Este perfil no está disponible.</p>
      <Link className="mt-4 inline-block text-blue-700 underline" to="/">Ir a Ferova One</Link>
    </main>
  );
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-6">
      <SeoHead title={`${p.nombre} · ${p.titular}`} description={`${p.titular}${p.ciudad ? ` en ${p.ciudad}` : ''}. ${p.habilidades.slice(0, 5).join(', ')}.`} path={`/talento/${p.slug}`} />
      <article className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-700">Talento en Ferova One</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{p.nombre}</h1>
        <p className="mt-1 text-slate-600">{p.titular}{p.ciudad ? ` · ${p.ciudad}` : ''}</p>
        {p.habilidades.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{p.habilidades.map((h) => <li key={h} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{h}</li>)}</ul>}
        {p.experiencia && <p className="mt-6 whitespace-pre-line text-sm leading-6 text-slate-700">{p.experiencia}</p>}
        {p.tarifa_referencia && <p className="mt-4 text-sm text-slate-600">Tarifa de referencia: {p.tarifa_referencia}</p>}
        {p.portafolio_url && <a className="mt-4 inline-block text-sm text-blue-700 underline" href={p.portafolio_url} target="_blank" rel="noopener nofollow ugc">Ver portafolio</a>}
        <p className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">Para contactar a esta persona, entra a <Link className="underline" to="/">Ferova One</Link> y envía una solicitud.</p>
      </article>
    </main>
  );
}
