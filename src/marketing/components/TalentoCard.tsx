import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, Star } from 'lucide-react';
import type { TalentoPublico } from '../../lib/trabajoService';
import { perfilPath } from '../../lib/perfilPlan';
import { useTr } from '../../i18n/locale';

/** Tarjeta de un perfil publicado. Enlaza a /talento/:slug (página en español). */
export function TalentoCard({ p }: { p: TalentoPublico }) {
  const tr = useTr();
  const coinc = new Set((p.coincidencias ?? []).map((h) => h.toLowerCase()));
  return (
    <article className="flex h-full flex-col rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-5 shadow-[var(--ferova-shadow)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-[#1f1b16]">{p.nombre}</h3>
          <p className="mt-0.5 line-clamp-2 text-sm text-[#57524a]">{p.titular}</p>
        </div>
        {p.destacado && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ferova-brand)]">
            <Star className="h-3 w-3" /> Pro
          </span>
        )}
      </div>
      {p.ciudad && <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#8a8377]"><MapPin className="h-3.5 w-3.5" /> {p.ciudad}</p>}
      {p.experiencia && <p className="mt-3 line-clamp-3 text-sm text-[#57524a]">{p.experiencia}</p>}
      {p.habilidades.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {p.habilidades.slice(0, 6).map((h) => (
            <li key={h} className={`rounded-full px-2.5 py-0.5 text-[11px] ${coinc.has(h.toLowerCase()) ? 'bg-[var(--ferova-brand)] text-white' : 'bg-[var(--ferova-soft)] text-[#57524a]'}`}>{h}</li>
          ))}
        </ul>
      )}
      <Link to={perfilPath(p.slug)} className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-[var(--ferova-brand)] hover:underline">
        {tr('Ver perfil', 'View profile')} <ArrowUpRight className="h-4 w-4" />
      </Link>
    </article>
  );
}
