import { FinancialMetrics } from '../lib/calculations';
import { Shield, Sparkles, Scale } from 'lucide-react';
import { useTr } from '../i18n/locale';

interface EquilibrioGlobalProps {
  metrics: FinancialMetrics;
  formatCop: (val: number) => string;
}

export default function EquilibrioGlobal({ metrics, formatCop }: EquilibrioGlobalProps) {
  const tr = useTr();
  const {
    totalVentas,
    gastosOperativos,
    salarioPropuesto,
    margenContribucion,
    margenContribucionFuente,
    puntoEquilibrioVentas
  } = metrics;
  // Nunca hubo ventas: no hay margen con qué calcular el punto de equilibrio.
  const sinDatos = margenContribucionFuente === 'sin_ventas';

  // Expenses total
  const gastosFijosTotales = gastosOperativos + salarioPropuesto;

  // Sales vs breakeven
  const diferenciaBreakeven = totalVentas - puntoEquilibrioVentas;
  const haSuperadoBreakeven = !sinDatos && totalVentas >= puntoEquilibrioVentas;
  const porcentajeAvance = puntoEquilibrioVentas > 0 
    ? (totalVentas / puntoEquilibrioVentas) * 100 
    : 0;

  return (
    <div className="space-y-8 animate-fade-in text-[#e8e3d8]">

      {/* Header */}
      <div className="border-b border-[#2a2620] pb-5">
        <h2 className="text-xl font-display font-medium text-blue-500">{tr('Estudio del Punto de Equilibrio Global', 'Global Break-even Point Study')}</h2>
        <p className="text-xs text-[#a39d8e] font-mono mt-1">{tr('¿Cuánto necesita vender Ferova S.A.S para operar de forma segura?', 'How much does Ferova S.A.S need to sell to operate safely?')}</p>
      </div>

      {/* 4 Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

        <div className="bg-[#161412] border border-[#2a2620] p-5 rounded-lg border-l-3 border-l-rose-500">
          <span className="text-[10px] font-mono tracking-wider text-[#8a8377] uppercase block">{tr('Gastos Estructurales', 'Structural expenses')}</span>
          <div className="text-xl font-display font-semibold text-[#e8e3d8] mt-2">{formatCop(gastosFijosTotales)}</div>
          <span className="text-[10px] text-[#8a8377] font-mono block mt-1">{tr('Gastos operativos + Salario Mafe', 'Operating expenses + Mafe salary')}</span>
        </div>

        <div className="bg-[#161412] border border-[#2a2620] p-5 rounded-lg border-l-3 border-l-blue-500">
          <span className="text-[10px] font-mono tracking-wider text-[#8a8377] uppercase block">{tr('Margen Contribución Prom.', 'Avg. contribution margin')}</span>
          <div className="text-xl font-display font-semibold text-blue-500 mt-2">{(margenContribucion * 100).toFixed(1)}%</div>
          <span className="text-[10px] text-[#8a8377] font-mono block mt-1">{margenContribucionFuente === 'historico' ? tr('Sin ventas en este período: margen histórico', 'No sales in this period: historical margin') : sinDatos ? tr('Aún no hay ventas registradas', 'No sales recorded yet') : tr('Ingresos promedio menos variables', 'Average income minus variable costs')}</span>
        </div>

        <div className="bg-[#161412] border border-[#2a2620] p-5 rounded-lg border-l-3 border-l-blue-500">
          <span className="text-[10px] font-mono tracking-wider text-blue-500 uppercase block font-semibold">{tr('Punto de Equilibrio', 'Break-even point')}</span>
          <div className="text-xl font-display font-bold text-blue-500 mt-2">{formatCop(puntoEquilibrioVentas)}</div>
          <span className="text-[10px] text-[#8a8377] font-mono block mt-1">{tr('Ventas netas mínimas requeridas', 'Minimum net sales required')}</span>
        </div>

        <div className={`border p-5 rounded-lg border-l-3 ${haSuperadoBreakeven ? 'border-l-emerald-500 bg-[#141812] border-[#2a2620]' : 'border-l-rose-500 bg-[#181312] border-[#2a2620]'}`}>
          <span className="text-[10px] font-mono tracking-wider text-[#8a8377] uppercase block">{tr('Diagnóstico Financiero', 'Financial diagnosis')}</span>
          <div className="text-xl font-display font-bold mt-2" style={{ color: haSuperadoBreakeven ? 'var(--success)' : 'var(--danger)' }}>
            {sinDatos ? tr('SIN VENTAS', 'NO SALES') : haSuperadoBreakeven ? tr('ZONA GANANCIA', 'PROFIT ZONE') : tr('ZONA DÉFICIT', 'DEFICIT ZONE')}
          </div>
          <span className="text-[10px] text-[#8a8377] font-mono block mt-1">
            {sinDatos
              ? tr('Registra ventas para calcular tu punto de equilibrio', 'Record sales to calculate your break-even point')
              : haSuperadoBreakeven
                ? tr(`${formatCop(diferenciaBreakeven)} sobre mínimo`, `${formatCop(diferenciaBreakeven)} above the minimum`)
                : tr(`Faltan ${formatCop(Math.abs(diferenciaBreakeven))} para sanear`, `${formatCop(Math.abs(diferenciaBreakeven))} short of breaking even`)}
          </span>
        </div>

      </div>

      {/* Visual meter bar vs point of equilibrium */}
      <div className="bg-[#161412] border border-[#2a2620] p-6 rounded-lg space-y-4">
        <h4 className="text-xs font-mono tracking-[0.2em] text-[#a39d8e] uppercase flex items-center gap-1.5">
          <Scale className="w-4 h-4 text-blue-500" /> {tr('Estado de Cumplimiento de Operaciones', 'Operations performance status')}
        </h4>
        
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-mono text-[#a39d8e]">
            <span>{tr('Volumen de Ventas de este Periodo:', 'Sales volume this period:')} <b className="text-[#e8e3d8]">{formatCop(totalVentas)}</b></span>
            <span>{tr('Meta de Equilibrio General:', 'Overall break-even goal:')} <b className="text-[#e8e3d8]">{formatCop(puntoEquilibrioVentas)}</b></span>
          </div>
          
          <div className="w-full bg-[#2a2620] h-3.5 rounded-full overflow-hidden flex">
            <div 
              className="h-full rounded-full transition-all duration-300"
              style={{ 
                width: `${Math.min(porcentajeAvance, 100)}%`, 
                backgroundColor: haSuperadoBreakeven ? '#a8c98a' : '#c9a961' 
              }}
            />
          </div>
          
          <p className="text-[11px] font-mono text-[#8a8377] text-right">
            {tr('Nivel de auto-cobertura estructural:', 'Structural self-coverage level:')} <span className="text-slate-900 font-bold">{porcentajeAvance.toFixed(0)}%</span>
          </p>
        </div>
      </div>

      {/* Informative educational sector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <div className="bg-[#13110f] border border-[#2a2620] p-6 rounded-lg space-y-3">
          <h4 className="text-xs font-mono text-blue-500 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-4 h-4 text-blue-500" /> {tr('¿Por Qué es Importante este Punto?', 'Why does this point matter?')}
          </h4>
          <p className="text-xs text-[#a39d8e] leading-relaxed">
            {tr('Como negocio de servicios, no toda la facturación es ganancia pura.', 'As a service business, not all of your billing is pure profit.')}
          </p>
          <p className="text-xs text-[#a39d8e] leading-relaxed">
            {tr('El punto de equilibrio global suma tanto los costos directos de tus servicios (desarrollo web, analíticas) como tu salario mensual fijado con sus prestaciones liquidadas. Vender por debajo de este monto significa que estás absorbiendo pérdidas en tu patrimonio propio o sub-cotizando tu mano de obra.', 'The global break-even point adds up both the direct costs of your services (web development, analytics) and your fixed monthly salary with its benefits accounted for. Selling below this amount means you are absorbing losses out of your own pocket or underpricing your labor.')}
          </p>
        </div>

        <div className="bg-[#13110f] border border-[#2a2620] p-6 rounded-lg space-y-3">
          <h4 className="text-xs font-mono text-rose-500 uppercase tracking-wider flex items-center gap-1">
            <Shield className="w-4 h-4 text-rose-500" /> {tr('Planes de Contingencia Estricta', 'Strict contingency plans')}
          </h4>
          <p className="text-xs text-[#a39d8e] leading-relaxed">
            {tr('Si notas que tus ventas están recurrentemente por debajo de la meta de equilibrio del mes, evalúa:', 'If you notice your sales are repeatedly below the monthly break-even goal, consider:')}
          </p>
          <ul className="list-disc pl-4 text-xs text-[#a39d8e] space-y-1.5 leading-snug">
            <li>{tr('Reducir el número de licencias SaaS globales redundantes.', 'Cutting the number of redundant global SaaS licenses.')}</li>
            <li>{tr('Re-negociar fijos o reevaluar la asignación de horas en proyectos de bajo margen.', 'Renegotiating fixed costs or rethinking how hours are allocated on low-margin projects.')}</li>
            <li>{tr('Ajustar tu tarifa mínima por hora objetivo subiendo el valor base en tus cuentas de cobro recurrentes.', 'Adjusting your minimum target hourly rate by raising the base amount on your recurring invoices.')}</li>
          </ul>
        </div>

      </div>

    </div>
  );
}
