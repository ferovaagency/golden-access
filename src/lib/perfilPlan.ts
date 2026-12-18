// Qué incluye la página pública de un profesional según su plan (Cola #93).
// Lógica pura: la misma regla vive en la base (trabajo_plan_de / trabajo_perfil_publico);
// aquí solo se usa para mostrar y para armar el SEO. El plan real lo decide el servidor.
//   Gratis → noindex, fuera del buscador y de los 3 candidatos.
//   Medio  → indexada (title, description, schema Person), buscador y 3 candidatos.
//   Pro    → lo de Medio + prioridad, página por servicio, enlace a su sitio y testimonios.
import { SITE_URL } from '../seo/config';

export type PerfilPlan = 'free' | 'medio' | 'pro';
export interface Testimonio { autor: string; texto: string }
export interface Servicio { slug: string; titulo: string; descripcion: string }
/** Un trabajo del portafolio (máx. 8 por perfil). */
export interface ItemPortafolio { titulo: string; url: string; descripcion: string }

export function normalizarPerfilPlan(raw: unknown): PerfilPlan {
  return raw === 'pro' || raw === 'medio' ? raw : 'free';
}
export interface PerfilInclude {
  indexable: boolean; enBuscador: boolean; enTop3: boolean; prioridad: boolean;
  paginaPorServicio: boolean; enlaceSitio: boolean; testimonios: boolean;
}
export function perfilIncluye(plan: PerfilPlan): PerfilInclude {
  const pago = plan !== 'free';
  const pro = plan === 'pro';
  return { indexable: pago, enBuscador: pago, enTop3: pago, prioridad: pro, paginaPorServicio: pro, enlaceSitio: pro, testimonios: pro };
}

export function perfilPath(slug: string): string { return `/talento/${slug}`; }
export function servicioPath(slug: string, servicio: string): string { return `/talento/${slug}/${servicio}`; }

export interface PersonInput { slug: string; nombre: string; titular: string; ciudad: string | null; habilidades: string[]; sitio_url?: string | null; portafolio_url?: string | null }
/** schema.org Person para la página de un profesional con plan Medio o Pro. */
export function personJsonLd(p: PersonInput, plan: PerfilPlan): Record<string, unknown> {
  const inc = perfilIncluye(plan);
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': 'Person',
    name: p.nombre, jobTitle: p.titular, url: `${SITE_URL}${perfilPath(p.slug)}`,
  };
  if (p.ciudad) ld.address = { '@type': 'PostalAddress', addressLocality: p.ciudad };
  if (p.habilidades.length) ld.knowsAbout = p.habilidades.slice(0, 20);
  const sameAs = [inc.enlaceSitio ? p.sitio_url : null, p.portafolio_url].filter((u): u is string => !!u && /^https:\/\//i.test(u));
  if (sameAs.length) ld.sameAs = sameAs;
  return ld;
}
export function perfilDescripcion(p: { titular: string; ciudad: string | null; habilidades: string[] }): string {
  return `${p.titular}${p.ciudad ? ` en ${p.ciudad}` : ''}. ${p.habilidades.slice(0, 5).join(', ')}.`.replace(/\s+\./g, '.').slice(0, 300);
}

/** Texto libre → lista de testimonios ("Autor: texto" por línea). Máximo 6. */
export function parseTestimonios(s: string): Testimonio[] {
  return s.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6).map((l) => {
    const i = l.indexOf(':');
    return i > 0 && i < 60 ? { autor: l.slice(0, i).trim(), texto: l.slice(i + 1).trim().slice(0, 400) } : { autor: 'Cliente', texto: l.slice(0, 400) };
  }).filter((t) => t.texto);
}
export function testimoniosATexto(t: Testimonio[]): string { return t.map((x) => `${x.autor}: ${x.texto}`).join('\n'); }
/** Texto libre → servicios ("Título: descripción" por línea). Máximo 6, slug único. */
export function parseServicios(s: string): Servicio[] {
  const out: Servicio[] = [];
  for (const l of s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 6)) {
    const i = l.indexOf(':');
    const titulo = (i > 0 ? l.slice(0, i) : l).trim().slice(0, 80);
    const slug = titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
    if (!slug || out.some((o) => o.slug === slug)) continue;
    out.push({ slug, titulo, descripcion: (i > 0 ? l.slice(i + 1) : '').trim().slice(0, 600) });
  }
  return out;
}
export function serviciosATexto(s: Servicio[]): string { return s.map((x) => `${x.titulo}: ${x.descripcion}`).join('\n'); }

/** Texto libre → portafolio ("Título | https://… | descripción" por línea). Máximo 8; solo enlaces https. */
export function parsePortafolio(s: string): ItemPortafolio[] {
  const out: ItemPortafolio[] = [];
  for (const l of s.split('\n').map((x) => x.trim()).filter(Boolean)) {
    const partes = l.split('|').map((x) => x.trim());
    const url = partes.find((x) => /^https:\/\/\S+$/i.test(x)) ?? '';
    const resto = partes.filter((x) => x !== url);
    const titulo = (resto[0] || url.replace(/^https:\/\//i, '')).slice(0, 80);
    if (!titulo || out.some((o) => o.titulo === titulo && o.url === url)) continue;
    out.push({ titulo, url: url.slice(0, 300), descripcion: (resto[1] ?? '').slice(0, 300) });
    if (out.length === 8) break;
  }
  return out;
}
export function portafolioATexto(p: ItemPortafolio[]): string {
  return p.map((x) => [x.titulo, x.url, x.descripcion].filter(Boolean).join(' | ')).join('\n');
}
