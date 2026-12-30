// Grafico propio de ingresos vs costos totales con el punto de equilibrio
// marcado. Datos del ejemplo del articulo: costos fijos $ 4.000.000, precio
// $ 120.000, costo variable $ 30.000 por proyecto.
const FIXED = 4_000_000;
const PRICE = 120_000;
const VARIABLE = 30_000;
const MAX_UNITS = 90;
const MAX_MONEY = 11_000_000;

const W = 640;
const H = 340;
const L = 70;
const R = 20;
const T = 20;
const B = 50;

const x = (units: number) => L + (units / MAX_UNITS) * (W - L - R);
const y = (money: number) => H - B - (money / MAX_MONEY) * (H - T - B);

const BE_UNITS = FIXED / (PRICE - VARIABLE);

export function BreakEvenChart({ alt, lang = 'es' }: { alt?: string; lang?: 'es' | 'en' }) {
  const en = lang === 'en';
  const label = alt
    ?? (en
      ? 'Break-even chart: the revenue line crosses the total cost line at about 44 units, or $ 5.3 million in sales.'
      : 'Gráfico del punto de equilibrio: la línea de ingresos cruza la de costos totales en unas 44 unidades, cerca de $ 5,3 millones en ventas.');
  const beX = x(BE_UNITS);
  const beY = y(BE_UNITS * PRICE);
  const yTicks = [0, 2_000_000, 4_000_000, 6_000_000, 8_000_000, 10_000_000];
  const xTicks = [0, 15, 30, 45, 60, 75, 90];
  return (
    <figure className="not-prose mt-6">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-white">
        <title>{label}</title>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e8e2d8" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#57524a">{t === 0 ? '0' : `${t / 1_000_000} M`}</text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - B + 18} textAnchor="middle" fontSize="11" fill="#57524a">{t}</text>
        ))}
        <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="#3a352e">{en ? 'Units sold per month' : 'Proyectos vendidos al mes'}</text>
        <line x1={L} x2={W - R} y1={y(FIXED)} y2={y(FIXED)} stroke="#b8b0a2" strokeDasharray="4 4" />
        <text x={W - R - 4} y={y(FIXED) - 6} textAnchor="end" fontSize="11" fill="#57524a">{en ? 'Fixed costs' : 'Costos fijos'}</text>
        <line x1={x(0)} y1={y(FIXED)} x2={x(MAX_UNITS)} y2={y(FIXED + VARIABLE * MAX_UNITS)} stroke="#c2410c" strokeWidth="2.5" />
        <line x1={x(0)} y1={y(0)} x2={x(MAX_UNITS)} y2={y(PRICE * MAX_UNITS)} stroke="#15803d" strokeWidth="2.5" />
        <text x={x(MAX_UNITS) - 6} y={y(PRICE * MAX_UNITS) + 16} textAnchor="end" fontSize="12" fontWeight="600" fill="#15803d">{en ? 'Revenue' : 'Ingresos'}</text>
        <text x={x(MAX_UNITS) - 6} y={y(FIXED + VARIABLE * MAX_UNITS) - 8} textAnchor="end" fontSize="12" fontWeight="600" fill="#c2410c">{en ? 'Total costs' : 'Costos totales'}</text>
        <line x1={beX} x2={beX} y1={beY} y2={y(0)} stroke="#1f1b16" strokeDasharray="3 3" />
        <circle cx={beX} cy={beY} r="6" fill="#1f1b16" />
        <text x={beX + 10} y={beY - 12} fontSize="12" fontWeight="600" fill="#1f1b16">{en ? 'Break-even: ~44.4 units' : 'Punto de equilibrio: ~44,4'}</text>
      </svg>
      <figcaption className="mt-2 text-xs text-[#57524a]">
        {en
          ? 'Money in millions of pesos (COP). Below the crossing you lose money; above it, each extra unit adds $ 90,000 of profit.'
          : 'Dinero en millones de pesos (COP). Antes del cruce pierdes dinero; después, cada proyecto adicional suma $ 90.000 de utilidad.'}
      </figcaption>
    </figure>
  );
}
