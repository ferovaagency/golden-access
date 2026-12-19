import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, GripHorizontal, X } from 'lucide-react';
import type { ModuleFlags } from '../lib/planService';
import { useLocale, useTr } from '../i18n/locale';

// Recorrido guiado estilo videojuego: el "Copiloto Ferova" (avatar geométrico
// en SVG, flotando abajo a la derecha) habla en un globo de diálogo con barra
// de misiones, y un halo resalta el ítem del menú de cada estación. Cambia de
// pestaña solo (onNavigate) y se puede repetir con el evento
// `ferova:start-tour` (Ajustes y barra superior).
//
// El halo busca `[data-tour="<id>"]` en el DOM: las navegaciones (sección e
// ítems) y el botón del asistente llevan ese atributo.
//
// El globo es compacto y se arrastra desde su cabecera (la posición se
// recuerda en localStorage) para que no tape lo que está explicando.

interface Props { userId: string; modules: ModuleFlags; onNavigate: (tab: string) => void; }

interface Station { tab: string; target: string; titulo: string; texto: string }

function CopilotAvatar() {
  return (
    <div className="relative h-16 w-16 animate-[fv-float_3.2s_ease-in-out_infinite]" aria-hidden>
      <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_12px_24px_rgba(15,23,42,.35)]">
        <defs>
          <linearGradient id="fvBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1e3a8a" /><stop offset="1" stopColor="#2563eb" /></linearGradient>
          <linearGradient id="fvGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
        </defs>
        {/* antena */}
        <line x1="48" y1="14" x2="48" y2="24" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
        <circle cx="48" cy="11" r="4" fill="url(#fvGold)" />
        {/* cabeza */}
        <rect x="20" y="24" width="56" height="44" rx="16" fill="url(#fvBody)" />
        <rect x="26" y="30" width="44" height="30" rx="12" fill="#0b1220" opacity=".9" />
        {/* ojos */}
        <g className="fv-blink">
          <rect x="34" y="40" width="9" height="10" rx="3" fill="#7dd3fc" />
          <rect x="53" y="40" width="9" height="10" rx="3" fill="#7dd3fc" />
        </g>
        {/* boca */}
        <path d="M40 54 q8 5 16 0" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        {/* cuerpo */}
        <rect x="30" y="70" width="36" height="16" rx="8" fill="url(#fvBody)" />
        <rect x="42" y="74" width="12" height="4" rx="2" fill="url(#fvGold)" />
      </svg>
      <style>{`
        @keyframes fv-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-7px) } }
        @keyframes fv-blink { 0%,92%,100% { transform: scaleY(1) } 96% { transform: scaleY(.1) } }
        .fv-blink { transform-origin: 48px 45px; animation: fv-blink 4.5s ease-in-out infinite; }
        @keyframes fv-halo { 0%,100% { box-shadow: 0 0 0 4px rgba(245,158,11,.55), 0 0 24px 6px rgba(245,158,11,.35) } 50% { box-shadow: 0 0 0 7px rgba(245,158,11,.35), 0 0 34px 10px rgba(245,158,11,.25) } }
      `}</style>
    </div>
  );
}

/** Halo luminoso sobre el elemento `[data-tour=target]`, si está en pantalla. */
function Spotlight({ target }: { target: string }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      const r = el?.getBoundingClientRect() ?? null;
      setRect(r && r.width > 0 ? r : null);
    };
    // El cambio de pestaña re-renderiza el menú: medir después de pintar, y
    // seguir el scroll/resize mientras la estación esté activa.
    const tick = () => { measure(); frame = window.requestAnimationFrame(tick); };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target]);
  if (!rect) return null;
  return <div aria-hidden className="pointer-events-none fixed z-[79] rounded-xl animate-[fv-halo_1.6s_ease-in-out_infinite]" style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }} />;
}

const POS_KEY = 'ferova.product-tour.pos';

export default function ProductTour({ userId, modules, onNavigate }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const storageKey = `ferova.product-tour.${userId}`;
  const [open, setOpen] = useState(() => localStorage.getItem(storageKey) !== 'done');
  const [index, setIndex] = useState(0);
  // Posición del globo (esquina superior izquierda). null = abajo a la derecha.
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try { const raw = localStorage.getItem(POS_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  });
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const stations = useMemo<Station[]>(() => [
    { tab: 'dashboard', target: 'tab-dashboard', titulo: tr('Tu centro de mando', 'Your command center'), texto: tr('¡Listo! Ya tienes tus servicios y costos cargados. Aquí en Inicio ves tu pulso diario: balance de caja, tareas prioritarias y alertas antes de empezar a trabajar.', 'Done! Your services and costs are loaded. Here in Home you see your daily pulse: cash balance, priority tasks and alerts before you start working.') },
    { tab: 'clientes', target: 'tab-clientes', titulo: tr('Tus clientes', 'Your clients'), texto: tr('Cada cliente tiene su ficha: qué le vendes, cuánto te deja y las horas que te consume. Los que cargaste en el onboarding ya están aquí.', 'Each client has a profile: what you sell them, how much they leave you and the hours they take. The ones you added during onboarding are already here.') },
    { tab: 'servicios', target: 'tab-servicios', titulo: tr('Tu catálogo', 'Your catalog'), texto: tr('Precio y costo de cada servicio. De aquí sale el margen real por unidad y la base para cotizar sin adivinar.', 'Price and cost of each service. This gives you the real margin per unit and the basis to quote without guessing.') },
    ...(modules.planner ? [{ tab: 'planner', target: 'tab-planner', titulo: tr('Tu agenda inteligente', 'Your smart agenda'), texto: tr('Escribe lo que tienes que hacer en lenguaje natural y el Planner lo convierte en tareas con cliente y fecha. Prioriza por dinero y entrega, y protege tus bloques de trabajo profundo.', 'Write what you need to do in plain language and the Planner turns it into tasks with a client and a date. It prioritizes by money and delivery, and protects your deep-work blocks.') }] : []),
    { tab: 'proyectos', target: 'tab-proyectos', titulo: tr('Donde tus clientes cobran vida', 'Where your clients come to life'), texto: tr('Avance, horas dedicadas y rentabilidad de cada entrega. Cada hora que registras se convierte en un número de verdad.', 'Progress, hours spent and profitability of each delivery. Every hour you log becomes a real number.') },
    { tab: 'gastos', target: 'tab-gastos', titulo: tr('Tus costos', 'Your costs'), texto: tr('Los costos fijos del onboarding viven aquí. Puedes marcar cuáles son por cliente y a qué servicios pertenecen: así el margen de cada servicio es real.', 'The fixed costs from onboarding live here. You can mark which are per client and which services they belong to, so each service\'s margin is real.') },
    ...(modules.finance ? [
      { tab: 'finCaja', target: 'tab-finCaja', titulo: tr('Tus números, vivos', 'Your numbers, alive'), texto: tr('¡Tu presupuesto ya está aquí! Flujo de caja y saldos en Caja y bancos; lo que te deben y lo que debes en Cobrar y pagar. Nada de recalcular hojas de Excel.', 'Your budget is already here! Cash flow and balances in Cash and banks; what you are owed and what you owe in Receivables and payables. No more recalculating Excel sheets.') },
      { tab: 'equilibrioGlobal', target: 'tab-equilibrioGlobal', titulo: tr('Tu punto de equilibrio', 'Your break-even point'), texto: tr('Cuánto necesitas facturar al mes para cubrir costos y tu sueldo. Con lo que cargaste ya tienes el número; cámbialo cuando cambien tus costos.', 'How much you need to bill each month to cover costs and your salary. With what you loaded you already have the number; update it when your costs change.') },
    ] : []),
    ...(modules.crm_ventas ? [{ tab: 'ventas-crm', target: 'tab-ventas-crm', titulo: tr('Tu pipeline', 'Your pipeline'), texto: tr('Oportunidades, cotizaciones y valor ganado. Lo que entra aquí termina como cliente en Proyectos.', 'Opportunities, quotes and won value. What comes in here ends up as a client in Projects.') }] : []),
    { tab: 'memoria', target: 'tab-memoria', titulo: tr('Lo que sé de ti', 'What I know about you'), texto: tr('La Memoria guarda cómo trabajas, tus procesos y tus decisiones. Cuanto más le cuentes, mejores respuestas te doy.', 'Memory stores how you work, your processes and your decisions. The more you tell it, the better answers I give you.') },
    { tab: '__ai', target: 'ai-toggle', titulo: tr('Tu copiloto, siempre al lado', 'Your copilot, always beside you'), texto: tr('Y cuando tengas una duda o quieras delegar algo, háblame en el panel derecho. Veo tus datos y te digo la siguiente jugada. Puedes repetir este recorrido desde la brújula de arriba.', 'And when you have a question or want to delegate something, talk to me in the right panel. I see your data and tell you the next move. You can repeat this tour from the compass above.') },
  ], [modules, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const restart = () => { setIndex(0); setOpen(true); onNavigate(stations[0].tab); };
    window.addEventListener('ferova:start-tour', restart);
    return () => window.removeEventListener('ferova:start-tour', restart);
  }, [onNavigate, stations]);

  useEffect(() => { if (open && stations[index] && stations[index].tab !== '__ai') onNavigate(stations[index].tab); }, [index, open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arrastre desde la cabecera del globo.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      const w = boxRef.current?.offsetWidth ?? 320;
      const h = boxRef.current?.offsetHeight ?? 200;
      const x = Math.min(Math.max(8, e.clientX - drag.current.dx), window.innerWidth - w - 8);
      const y = Math.min(Math.max(8, e.clientY - drag.current.dy), window.innerHeight - h - 8);
      setPos({ x, y });
    };
    const up = () => {
      if (!drag.current) return;
      drag.current = null;
      setPos((p) => { try { if (p) localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch { /* noop */ } return p; });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const startDrag = (e: React.PointerEvent) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    e.preventDefault();
  };

  const close = () => { localStorage.setItem(storageKey, 'done'); setOpen(false); };
  if (!open || !stations[index]) return null;
  const station = stations[index];
  const last = index === stations.length - 1;
  const progreso = ((index + 1) / stations.length) * 100;
  const style = pos ? { left: pos.x, top: pos.y } : undefined;

  return (
    <>
      <Spotlight target={station.target} />
      <aside
        ref={boxRef}
        style={style}
        className={`fixed z-[80] flex w-[min(92vw,340px)] flex-col items-end gap-1.5 ${pos ? '' : 'bottom-4 left-4 sm:bottom-6 sm:left-6 lg:left-72'}`}
        aria-live="polite"
      >
        {/* Globo de diálogo */}
        <div className="relative w-full rounded-2xl border border-amber-200 bg-white shadow-[0_18px_45px_rgba(15,23,42,.22)]">
          <div onPointerDown={startDrag} className="flex cursor-grab touch-none select-none items-center justify-between gap-2 rounded-t-2xl border-b border-amber-100 bg-amber-50/70 px-3 py-1.5 active:cursor-grabbing" title={tr('Arrastra para mover', 'Drag to move')}>
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700"><GripHorizontal className="mr-1 inline h-3 w-3 text-amber-400" />{tr('Misión', 'Mission')} {index + 1}/{stations.length} · {station.titulo}</p>
            <button type="button" onClick={close} className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-100" aria-label={tr('Cerrar recorrido', 'Close tour')}><X className="h-3.5 w-3.5" /></button>
          </div>
          <div className="px-3 pb-3 pt-2">
            <div className="h-1 overflow-hidden rounded-full bg-amber-100"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500" style={{ width: `${progreso}%` }} /></div>
            <p className="mt-2 text-[13px] leading-5 text-slate-800">“{station.texto}”</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button type="button" onClick={close} className="text-[11px] font-semibold text-slate-400 hover:text-slate-700">{tr('Omitir', 'Skip')}</button>
              <div className="flex items-center gap-1.5">
                {index > 0 && <button type="button" onClick={() => setIndex((v) => v - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50" aria-label={tr('Anterior', 'Previous')}><ArrowLeft className="h-3.5 w-3.5" /></button>}
                <button type="button" onClick={() => (last ? close() : setIndex((v) => v + 1))} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800">
                  {last ? <><Check className="h-3.5 w-3.5" /> {tr('Misión cumplida', 'Mission complete')}</> : <>{tr('Siguiente', 'Next')} <ArrowRight className="h-3.5 w-3.5" /></>}
                </button>
              </div>
            </div>
          </div>
          {/* cola del globo hacia el avatar */}
          <span aria-hidden className="absolute -bottom-1.5 right-8 h-3 w-3 rotate-45 border-b border-r border-amber-200 bg-white" />
        </div>
        {/* Avatar + rango */}
        <div className="flex items-end gap-1.5 pr-1">
          <span className="mb-2 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 shadow-sm">{tr('Copiloto Ferova', 'Ferova Copilot')}</span>
          <CopilotAvatar />
        </div>
      </aside>
    </>
  );
}
