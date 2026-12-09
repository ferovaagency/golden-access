import { useTr } from '../../i18n/locale';
import { useMemo, useState } from 'react';

function parseNumber(value: string): number {
  const parsed = Number(value.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCop(value: number, numberLocale: string) {
  return new Intl.NumberFormat(numberLocale, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
}

/** Calculadora interactiva embebida en el articulo pilar de Rentabilidad -- unico interactivo real de esta primera tanda de contenido. */
export function BreakEvenCalculator() {
  const tr = useTr();
  const [fixedCosts, setFixedCosts] = useState('4000000');
  const [pricePerUnit, setPricePerUnit] = useState('120000');
  const [variableCostPerUnit, setVariableCostPerUnit] = useState('30000');

  const { margin, breakEvenUnits, breakEvenRevenue } = useMemo(() => {
    const fixed = parseNumber(fixedCosts);
    const price = parseNumber(pricePerUnit);
    const variableCost = parseNumber(variableCostPerUnit);
    const contributionMargin = price - variableCost;
    const units = contributionMargin > 0 ? Math.ceil(fixed / contributionMargin) : 0;
    return { margin: contributionMargin, breakEvenUnits: units, breakEvenRevenue: units * price };
  }, [fixedCosts, pricePerUnit, variableCostPerUnit]);

  return (
    <div className="not-prose mt-6 rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-soft)] p-5">
      <p className="font-display text-sm font-semibold text-[#1f1b16]">{tr("Calculadora de punto de equilibrio", "Break-even calculator")}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-[#57524a]">
          {tr("Costos fijos del mes", "Monthly fixed costs")}
          <input
            value={fixedCosts}
            onChange={(e) => setFixedCosts(e.target.value)}
            inputMode="numeric"
            className="mt-1 w-full rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] px-3 py-2 text-sm text-[#1f1b16]"
          />
        </label>
        <label className="text-xs text-[#57524a]">
          {tr("Precio por unidad/servicio", "Price per unit/service")}
          <input
            value={pricePerUnit}
            onChange={(e) => setPricePerUnit(e.target.value)}
            inputMode="numeric"
            className="mt-1 w-full rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] px-3 py-2 text-sm text-[#1f1b16]"
          />
        </label>
        <label className="text-xs text-[#57524a]">
          {tr("Costo variable por unidad", "Variable cost per unit")}
          <input
            value={variableCostPerUnit}
            onChange={(e) => setVariableCostPerUnit(e.target.value)}
            inputMode="numeric"
            className="mt-1 w-full rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] px-3 py-2 text-sm text-[#1f1b16]"
          />
        </label>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#a39a8a]">{tr("Margen de contribución", "Contribution margin")}</p>
          <p className="mt-1 font-display text-lg font-semibold text-[#1f1b16]">{formatCop(margin, tr('es-CO', 'en-US'))}</p>
        </div>
        <div className="rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#a39a8a]">{tr("Unidades para el equilibrio", "Units to break even")}</p>
          <p className="mt-1 font-display text-lg font-semibold text-[#1f1b16]">{breakEvenUnits}</p>
        </div>
        <div className="rounded-[var(--ferova-radius-control)] border border-[var(--ferova-brand)]/30 bg-[var(--ferova-ai)] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#57524a]">{tr("Ingresos de equilibrio", "Break-even revenue")}</p>
          <p className="mt-1 font-display text-lg font-semibold text-[var(--ferova-brand)]">{formatCop(breakEvenRevenue, tr('es-CO', 'en-US'))}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-[#8a8377]">{tr("Ejemplo educativo. Ferova One calcula esto automáticamente con tus datos reales y actualizados.", "Educational example. Ferova One calculates this automatically with your real, up-to-date data.")}</p>
    </div>
  );
}
