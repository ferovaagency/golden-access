import type { AppData } from '../types';
import { proyeccionAnualDelAnio, type FiscalContext } from '../lib/calculations';
import { BookOpen, AlertCircle, Milestone } from 'lucide-react';
import { useTr } from '../i18n/locale';

interface AlertasTributariasProps {
  data: AppData;
  fiscal?: FiscalContext;
  formatCop: (val: number) => string;
}

// Los topes DIAN son anuales: esta pantalla siempre calcula con el año en
// curso, sin importar el período elegido arriba (ver proyeccionAnualDelAnio).
export default function AlertasTributarias({ data, fiscal, formatCop }: AlertasTributariasProps) {
  const tr = useTr();
  const { config } = data;
  const { avgMonthlySales, proyeccionAnual: projectedAnnualSales, recordsMonthsCount, metrics, anio } = proyeccionAnualDelAnio(data, fiscal);

  // Limits
  const limiteRentaVentas = config.tope_no_declarante_uvt * config.uvt; // 1400 uvt
  const limiteResponsableIva = config.tope_responsable_iva_uvt * config.uvt; // 3500 uvt
  const limitePagaRenta = config.tope_no_paga_renta_uvt * config.uvt; // 1090 uvt

  const pctRentaVentas = Math.min((projectedAnnualSales / limiteRentaVentas) * 100, 150);
  const pctIvaVentas = Math.min((projectedAnnualSales / limiteResponsableIva) * 100, 150);

  // Scaled monthly net
  const avgMonthlyNet = (metrics.utilidadAntesImpuestos / recordsMonthsCount);
  const projectedAnnualNet = avgMonthlyNet * 12;
  const pctPagaRenta = projectedAnnualNet > 0 
    ? Math.min((projectedAnnualNet / limitePagaRenta) * 100, 150) 
    : 0;

  // Resolve visual indicators
  const resolveAlertLevel = (pct: number) => {
    if (pct < 70) {
      return { 
        bar: '#a8c98a', 
        bg: 'bg-[#141812]/40', 
        border: 'border-emerald-500/30 border-l-emerald-500', 
        text: tr('Nivel Seguro', 'Safe level'), 
        desc: tr('Operas holgadamente por debajo de las obligaciones DIAN para este tope. Continúa parametrizando en calma.', 'You are operating comfortably below the DIAN obligations for this threshold. Keep going with peace of mind.') 
      };
    } else if (pct < 100) {
      return { 
        bar: '#c9a961', 
        bg: 'bg-[#181611]/40', 
        border: 'border-blue-500/30 border-l-blue-500', 
        text: tr('Alerta Preventiva', 'Preventive alert'), 
        desc: tr('Te aproximas a la banda de transición del tope legal. Consulta con tu contador de confianza para organizar tus extractos bancarios.', 'You are approaching the transition band of the legal threshold. Talk to your trusted accountant to organize your bank statements.') 
      };
    } else {
      return { 
        bar: '#c97a61', 
        bg: 'bg-[#181312]/40', 
        border: 'border-rose-500/30 border-l-rose-500', 
        text: tr('Obligación Superada', 'Obligation triggered'), 
        desc: tr('Tope legal superado según tu proyección anualizada de ventas en COP. Requieres tomar medidas fiscales inmediatas en tu RUT.', 'Legal threshold exceeded according to your annualized sales projection in COP. You need to take tax action on your RUT right away.') 
      };
    }
  };

  const alertDeclRenta = resolveAlertLevel(pctRentaVentas);
  const alertIva = resolveAlertLevel(pctIvaVentas);
  const alertPagoRenta = resolveAlertLevel(pctPagaRenta);

  if (metrics.fiscalApplies === false) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="border-b border-slate-200 pb-5">
          <h2 className="text-xl font-display font-medium text-slate-900">{tr('Semáforo Ampliado de Alertas Tributarias', 'Extended tax alerts dashboard')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">{tr('Reglas tributarias locales aún no configuradas', 'Local tax rules not configured yet')}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-sm text-amber-800">
          <p className="font-semibold mb-1">{tr('Configuración fiscal pendiente', 'Tax setup pending')}</p>
          <p>{metrics.fiscalNotice || tr(`Las alertas DIAN sólo aplican en Colombia (CO). Tu país actual: ${metrics.fiscalCountry}.`, `DIAN alerts only apply in Colombia (CO). Your current country: ${metrics.fiscalCountry}.`)}</p>
          <p className="mt-2 text-xs">{tr(<>Ajusta tu país en <b>Configuración → Perfil fiscal</b> para volver a activar los topes UVT.</>, <>Set your country in <b>Settings → Tax profile</b> to turn the UVT (tax value unit) thresholds back on.</>)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in text-[#e8e3d8]">


      {/* Header */}
      <div className="border-b border-[#2a2620] pb-5">
        <h2 className="text-xl font-display font-medium text-blue-500">{tr('Semáforo Ampliado de Alertas Tributarias', 'Extended tax alerts dashboard')}</h2>
        <p className="text-xs text-[#a39d8e] font-mono mt-1">{tr('Simulación preventiva anualizada para evitar requerimientos o multas con la DIAN', 'Annualized preventive simulation to avoid DIAN requirements or fines')}</p>
      </div>

      {/* Intro info box */}
      <div className="bg-[#13110f] border border-[#2a2620] p-5 rounded-lg flex gap-4 leading-relaxed text-xs">
        <AlertCircle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-semibold text-[#e8e3d8] block">{tr('Metodología de Proyección Anual', 'Annual projection methodology')}</span>
          <p className="text-[#a39d8e]">
            {tr(<>Las alertas toman tu promedio de facturación real de {anio} (<b className="text-slate-900">{formatCop(avgMonthlySales)}/mes</b>, {recordsMonthsCount} {recordsMonthsCount === 1 ? 'mes' : 'meses'} con ventas) multiplicándolo por 12 meses. Siempre usan el año completo, aunque arriba elijas otro período. Esto permite anticipar con meses de anticipación qué topes romperás a fin de año bajo tu volumen actual de operación.</>, <>The alerts take your actual average billing for {anio} (<b className="text-slate-900">{formatCop(avgMonthlySales)}/month</b>, {recordsMonthsCount} {recordsMonthsCount === 1 ? 'month' : 'months'} with sales) and multiply it by 12 months. They always use the full year, even if you pick another period above. This lets you see months ahead which thresholds you will cross by year-end at your current volume.</>)}
          </p>
        </div>
      </div>

      <div className="space-y-6">

        {/* Alarm 1: Declarante de Renta */}
        <div className={`p-6 rounded-lg border-l-4 border ${alertDeclRenta.border} ${alertDeclRenta.bg}`}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#8a8377] block">{tr('Tope 1 · DIAN 1.400 UVT', 'Threshold 1 · DIAN 1,400 UVT')}</span>
              <h4 className="text-sm font-display font-semibold text-[#e8e3d8] mt-0.5">{tr('Obligación de Declarar Renta como Persona Natural', 'Obligation to file an income tax return as an individual')}</h4>
            </div>
            <span className="px-2 py-0.5 font-mono text-[10px] rounded uppercase font-bold tracking-wider" style={{ color: alertDeclRenta.bar, backgroundColor: `${alertDeclRenta.bar}10` }}>
              {alertDeclRenta.text}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            <div className="md:col-span-3 space-y-3.5">
              <div className="w-full bg-[#2a2620] h-3 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(pctRentaVentas, 100)}%`, backgroundColor: alertDeclRenta.bar }}
                />
              </div>
              <p className="text-xs text-[#a39d8e] leading-snug">{alertDeclRenta.desc}</p>
            </div>
            
            <div className="bg-[#0f0e0c]/50 p-3 rounded border border-white/[0.01]/80 text-center font-mono shrink-0">
              <span className="text-[9px] text-[#8a8377] block">{tr('PROYECTADO ANUAL', 'ANNUAL PROJECTION')}</span>
              <span className="font-bold text-sm block mt-1">{formatCop(projectedAnnualSales)}</span>
              <span className="text-[10px] text-[#8a8377] block mt-1">{tr('Tope', 'Threshold')}: {formatCop(limiteRentaVentas)}</span>
            </div>
          </div>
        </div>

        {/* Alarm 2: Responsable de IVA */}
        <div className={`p-6 rounded-lg border-l-4 border ${alertIva.border} ${alertIva.bg}`}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#8a8377] block">{tr('Tope 2 · DIAN 3.500 UVT', 'Threshold 2 · DIAN 3,500 UVT')}</span>
              <h4 className="text-sm font-display font-semibold text-[#e8e3d8] mt-0.5">{tr('Responsabilidad de IVA (Art. 437 - Régimen Común)', 'VAT (IVA) responsibility (Art. 437 - Common Regime)')}</h4>
            </div>
            <span className="px-2 py-0.5 font-mono text-[10px] rounded uppercase font-bold tracking-wider" style={{ color: alertIva.bar, backgroundColor: `${alertIva.bar}10` }}>
              {alertIva.text}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            <div className="md:col-span-3 space-y-3.5">
              <div className="w-full bg-[#2a2620] h-3 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(pctIvaVentas, 100)}%`, backgroundColor: alertIva.bar }}
                />
              </div>
              <p className="text-xs text-[#a39d8e] leading-snug">{alertIva.desc}</p>
            </div>
            
            <div className="bg-[#0f0e0c]/50 p-3 rounded border border-white/[0.01]/80 text-center font-mono shrink-0">
              <span className="text-[9px] text-[#8a8377] block">{tr('COBRADO ANUAL EST.', 'EST. ANNUAL BILLED')}</span>
              <span className="font-bold text-sm block mt-1">{formatCop(projectedAnnualSales)}</span>
              <span className="text-[10px] text-[#8a8377] block mt-1">{tr('Tope', 'Threshold')}: {formatCop(limiteResponsableIva)}</span>
            </div>
          </div>
        </div>

        {/* Alarm 3: Consignación / Tarifa renta */}
        <div className={`p-6 rounded-lg border-l-4 border ${alertPagoRenta.border} ${alertPagoRenta.bg}`}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#8a8377] block">{tr('Tope 3 · DIAN 1.090 UVT RETA', 'Threshold 3 · DIAN 1,090 UVT RETA')}</span>
              <h4 className="text-sm font-display font-semibold text-[#e8e3d8] mt-0.5">{tr('Tarifa a Pagar de Renta (Banda Exenta vs Gravable)', 'Income tax rate payable (exempt vs. taxable band)')}</h4>
            </div>
            <span className="px-2 py-0.5 font-mono text-[10px] rounded uppercase font-bold tracking-wider" style={{ color: alertPagoRenta.bar, backgroundColor: `${alertPagoRenta.bar}10` }}>
              {alertPagoRenta.text}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
            <div className="md:col-span-3 space-y-3.5">
              <div className="w-full bg-[#2a2620] h-3 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(pctPagaRenta, 100)}%`, backgroundColor: alertPagoRenta.bar }}
                />
              </div>
              <p className="text-xs text-[#a39d8e] leading-snug">{alertPagoRenta.desc}</p>
            </div>
            
            <div className="bg-[#0f0e0c]/50 p-3 rounded border border-white/[0.01]/80 text-center font-mono shrink-0">
              <span className="text-[9px] text-[#8a8377] block">{tr('UTILIDAD ANUAL EST.', 'EST. ANNUAL PROFIT')}</span>
              <span className="font-bold text-sm block mt-1">{formatCop(projectedAnnualNet)}</span>
              <span className="text-[10px] text-[#8a8377] block mt-1">{tr('Exento', 'Exempt')}: {formatCop(limitePagaRenta)}</span>
            </div>
          </div>
        </div>

      </div>

      {/* Visual Executive Summary and Informative guidelines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        
        <div className="bg-[#161412] border border-[#2a2620] p-6 rounded-lg space-y-4">
          <h4 className="text-sm font-display font-semibold text-blue-500 flex items-center gap-1.5 border-b border-[#2a2620] pb-3">
            <BookOpen className="w-4 h-4 text-blue-500" /> {tr('Resumen Ejecutivo de Riesgos', 'Executive risk summary')}
          </h4>
          <p className="text-xs text-[#a39d8e] leading-relaxed">
            {tr(<>Como Persona Natural Comerciante en Colombia, el mayor riesgo fiscal proviene del <strong>artículo 364 del estatuto tributario</strong> que contempla sanciones por omisión de activos o ingresos.</>, <>As an individual merchant in Colombia, the biggest tax risk comes from <strong>article 364 of the Tax Statute (Estatuto Tributario)</strong>, which provides penalties for omitting assets or income.</>)}
          </p>
          <p className="text-xs text-[#a39d8e] leading-relaxed">
            {tr('Si superas las 1.400 UVT anuales en ingresos o consignaciones bancarias, estarás obligada a presentar la Declaración de Renta Cedular al año siguiente. Tu impuesto de renta se calcula de forma progresiva según las tarifas de la tabla de retenciones de personas naturales una vez deducidas las depuraciones.', 'If you exceed 1,400 UVT a year in income or bank deposits, you will be required to file the schedular income tax return (Declaración de Renta Cedular) the following year. Your income tax is calculated progressively using the withholding table rates for individuals once the applicable deductions are made.')}
          </p>
        </div>

        <div className="bg-[#161412] border border-[#2a2620] p-6 rounded-lg space-y-4">
          <h4 className="text-sm font-display font-semibold text-emerald-500 flex items-center gap-1.5 border-b border-[#2a2620] pb-3">
            <Milestone className="w-4 h-4 text-emerald-500" /> {tr('Recomendaciones Prácticas DIAN', 'Practical DIAN recommendations')}
          </h4>
          <ul className="list-disc pl-4 text-xs text-[#a39d8e] space-y-3 leading-relaxed">
            <li>
              {tr(<><strong>Cuentas separadas</strong>: Nunca mezcles consignaciones familiares o de terceros en tu cuenta corporativa. DIAN evalúa consignaciones totales brutas sin discriminar su origen.</>, <><strong>Separate accounts</strong>: Never mix family or third-party deposits into your business account. The DIAN looks at total gross deposits regardless of where they come from.</>)}
            </li>
            <li>
              {tr(<><strong>Límite de IVA</strong>: Si estás por acercarte al tope de 3.500 UVT, planifica con tu contador la conveniencia de constituir una S.A.S para separar tu patrimonio personal y facturar con IVA corporativo.</>, <><strong>VAT (IVA) limit</strong>: If you are about to reach the 3,500 UVT threshold, talk with your accountant about whether forming an S.A.S. makes sense, to separate your personal assets and bill with corporate VAT (IVA).</>)}
            </li>
            <li>
              {tr(<><strong>Recaudo a favor</strong>: Guarda todas tus cuentas de cobro emitidas junto a los comprobantes de retención en la fuente practicados para restarlos como abonos en tu declaración anual.</>, <><strong>Credits in your favor</strong>: Keep all the invoices (cuentas de cobro) you issue together with the withholding tax (retención en la fuente) certificates, so you can subtract them as payments on your annual return.</>)}
            </li>
          </ul>
        </div>

      </div>

    </div>
  );
}
