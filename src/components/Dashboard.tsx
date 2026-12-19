import { AppData } from '../types';
import { FinancialMetrics, calcularProductividadServicios } from '../lib/calculations';
import { parametrosLegalesVigentes } from '../lib/parametrosLegales';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  ShieldAlert,
  TrendingUp,
  Clock
} from 'lucide-react';
import { MetricTooltip } from './ui/MetricTooltip';
import { useTr } from '../i18n/locale';

interface DashboardProps {
  data: AppData;
  metrics: FinancialMetrics;
  selectedMonth: string;
  formatCop: (val: number) => string;
  formatUsd: (val: number) => string;
}

export default function Dashboard({ data, metrics, selectedMonth, formatCop, formatUsd }: DashboardProps) {
  const tr = useTr();
  const { config, ventas, horas, clientes } = data;
  const {
    totalVentas,
    utilidadBruta,
    gastosOperativos,
    utilidadOperacional,
    salarioPropuesto,
    utilidadAntesImpuestos,
    utilidadNeta,
  } = metrics;

  // National vs International sales calculation
  let ventasNacionales = 0;
  let ventasNacionalesCosto = 0;
  let ventasInternacionales = 0;

  const currentVentas = selectedMonth === 'Todos' 
    ? ventas 
    : ventas.filter(v => v.fecha && v.fecha.startsWith(selectedMonth));

  currentVentas.forEach(v => {
    const isInt = v.tipo === 'Internacional';
    const valCop = v.precio_venta_unitario * v.cantidad * (v.moneda === 'USD' ? config.trm : 1);
    const costCop = v.costo_unitario * v.cantidad;
    if (isInt) {
      ventasInternacionales += valCop;
    } else {
      ventasNacionales += valCop;
      ventasNacionalesCosto += costCop;
    }
  });

  const margenNacional = ventasNacionales > 0 
    ? ((ventasNacionales - ventasNacionalesCosto) / ventasNacionales) * 100 
    : 0;

  // Retenciones aplicadas, lo que entra al banco, adelantos recibidos
  let totalRetencion = 0;
  let totalAdelanto = 0;
  
  currentVentas.forEach(v => {
    const isInt = v.tipo === 'Internacional';
    const valCop = v.precio_venta_unitario * v.cantidad * (v.moneda === 'USD' ? config.trm : 1);
    
    // Find client to get declarante status
    const clientobj = clientes.find(c => c.id === v.cliente_id);
    const esDeclarante = clientobj ? clientobj.declarante : true;
    
    // ReteFuente
    let reterate = 0;
    if (!isInt) {
      // Nacional: if exceeds min limit
      const minLimitCop = config.retencion_servicio_min_uvt * config.uvt;
      if (valCop >= minLimitCop) {
        reterate = esDeclarante ? config.tarifa_ret_declarante : config.tarifa_ret_no_declarante;
      }
    }
    const retencionCop = valCop * reterate;
    totalRetencion += retencionCop;
    totalAdelanto += (v.adelanto || 0);
  });

  const loQueEntraAlBanco = totalVentas - totalRetencion;
  const miSalarioNeto = metrics.prestaciones.salarioNeto;

  // Hourly value section (only if hours exist)
  const totalHoras = horas.reduce((sum, h) => {
    if (selectedMonth === 'Todos' || (h.fecha && h.fecha.startsWith(selectedMonth))) {
      return sum + h.horas;
    }
    return sum;
  }, 0);

  const horaCobradaObj = totalHoras > 0 ? totalVentas / totalHoras : 0;
  const horaRealObj = totalHoras > 0 ? utilidadNeta / totalHoras : 0;
  const horaObjetivoMinima = config.salario_propuesto / (config.horas_objetivo_mes || 160);

  // Semáforo Alertas Tributarias Anualizadas
  // Average monthly calculation based on all records
  const uniqueMonths = Array.from(new Set(ventas.map(v => v.fecha?.substring(0, 7)).filter(Boolean)));
  const recordsMonthsCount = uniqueMonths.length || 1;

  let totalAllTimeRevenues = 0;
  ventas.forEach(v => {
    totalAllTimeRevenues += v.precio_venta_unitario * v.cantidad * (v.moneda === 'USD' ? config.trm : 1);
  });
  const avgMonthlySales = totalAllTimeRevenues / recordsMonthsCount;
  const projectedAnnualSales = avgMonthlySales * 12;

  // Fiscal Limits 2026
  const limiteRentaVentas = config.tope_no_declarante_uvt * config.uvt;
  const limiteResponsableIva = config.tope_responsable_iva_uvt * config.uvt;
  const limitePagaRenta = config.tope_no_paga_renta_uvt * config.uvt;

  const pctRentaVentas = Math.min((projectedAnnualSales / limiteRentaVentas) * 100, 150);
  const pctIvaVentas = Math.min((projectedAnnualSales / limiteResponsableIva) * 100, 150);

  // Annualized profits projection
  const avgMonthlyNet = (utilidadAntesImpuestos / (selectedMonth === 'Todos' ? recordsMonthsCount : 1));
  const projectedAnnualNet = avgMonthlyNet * 12;
  const pctPagaRenta = projectedAnnualNet > 0 
    ? Math.min((projectedAnnualNet / limitePagaRenta) * 100, 150) 
    : 0;

  const getFiscalAlertColor = (pct: number) => {
    if (pct < 70) return { bar: '#a8c98a', text: tr('bajo control', 'under control'), border: 'border-l-emerald-500 bg-slate-50' }; // green
    if (pct < 100) return { bar: '#c9a961', text: tr('alerta preventiva', 'preventive alert'), border: 'border-l-blue-500 bg-slate-50' }; // gold
    return { bar: '#c97a61', text: tr('tope superado', 'threshold exceeded'), border: 'border-l-rose-500 bg-slate-50' }; // terracota/red
  };

  const alertRenta = getFiscalAlertColor(pctRentaVentas);
  const alertIva = getFiscalAlertColor(pctIvaVentas);
  const alertPagoRenta = getFiscalAlertColor(pctPagaRenta);

  // --- RECHARTS DATA PREPARATION ---
  // 1. Sales & Profit by Service
  const serviceProd = calcularProductividadServicios(data, selectedMonth);
  const chartServiceData = serviceProd.map(s => ({
    name: s.servicioNombre.length > 15 ? s.servicioNombre.substring(0, 12) + '...' : s.servicioNombre,
    fullName: s.servicioNombre,
    ventas: s.ingresosCop,
    utilidad: s.ingresosCop - (s.horasRegistradas * (s.ingresosCop > 0 ? (vcostByServiceId(s.servicioId) || 0) : 0)) // estimation
  }));

  function vcostByServiceId(id: string) {
    return data.servicios.find(s => s.id === id)?.costo_unitario || 0;
  }

  // 2. Monthly Evolution (ventas, costos, utilidad)
  // Group by month
  const monthlyMap = new Map<string, { ventas: number; costos: number }>();
  ventas.forEach(v => {
    if (!v.fecha) return;
    const m = v.fecha.substring(0, 7);
    const existing = monthlyMap.get(m) || { ventas: 0, costos: 0 };
    const valCop = v.precio_venta_unitario * v.cantidad * (v.moneda === 'USD' ? config.trm : 1);
    existing.ventas += valCop;
    existing.costos += v.costo_unitario * v.cantidad;
    monthlyMap.set(m, existing);
  });

  const evolutionData = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, val]) => ({
      month,
      ventas: val.ventas,
      costos: val.costos + (gastosOperativos / (recordsMonthsCount || 1)), // operational cost weight
      utilidad: val.ventas - val.costos - (gastosOperativos / (recordsMonthsCount || 1))
    }));

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">

      {/* 5-Level Utility Step Banner */}
      <div>
        <h3 className="text-xs font-mono tracking-[0.2em] text-slate-500 uppercase mb-4 flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-blue-500" /> {tr('Niveles de Utilidad', 'Profit levels')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          
          <div className="bg-white border border-slate-200 border-l-4 border-l-[#a39d8e] p-5 rounded-lg">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 block uppercase">{tr('Nivel 0', 'Level 0')}</span>
            <span className="text-sm font-sans font-medium text-slate-500 block mt-1">{tr('Ventas Totales', 'Total sales')}<MetricTooltip code="VENTAS_TOTALES" /></span>
            <div className="text-xl font-display font-semibold text-slate-900 mt-3">{formatCop(totalVentas)}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">{tr('100% de ingresos', '100% of income')}</div>
          </div>

          <div className="bg-white border border-slate-200 border-l-4 border-l-blue-500 p-5 rounded-lg">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 block uppercase">{tr('Nivel 1', 'Level 1')}</span>
            <span className="text-sm font-sans font-medium text-slate-500 block mt-1">{tr('Utilidad Bruta', 'Gross profit')}<MetricTooltip code="UTILIDAD_BRUTA" /></span>
            <div className="text-xl font-display font-semibold text-blue-500 mt-3">{formatCop(utilidadBruta)}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">{tr('Menos costos directos', 'Less direct costs')}</div>
          </div>

          <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-500 p-5 rounded-lg">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 block uppercase">{tr('Nivel 2', 'Level 2')}</span>
            <span className="text-sm font-sans font-medium text-slate-500 block mt-1">{tr('Utilidad Operacional', 'Operating profit')}<MetricTooltip code="UTILIDAD_OPERACIONAL" /></span>
            <div className="text-xl font-display font-semibold text-emerald-500 mt-3">{formatCop(utilidadOperacional)}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">{tr('Menos herramientas y fijos', 'Less tools and fixed costs')}</div>
          </div>

          <div className="bg-white border border-slate-200 border-l-4 border-l-rose-500 p-5 rounded-lg">
            <span className="text-[10px] font-mono tracking-wider text-slate-400 block uppercase">{tr('Nivel 3', 'Level 3')}</span>
            <span className="text-sm font-sans font-medium text-slate-500 block mt-1">{tr('Antes de Impuestos', 'Before taxes')}<MetricTooltip code="UTILIDAD_ANTES_IMPUESTOS" /></span>
            <div className="text-xl font-display font-semibold text-slate-900 mt-3">{formatCop(utilidadAntesImpuestos)}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">{tr('Menos salario Mafe', 'Less Mafe salary')}</div>
          </div>

          <div className="bg-white border border-slate-200 border-l-4 border-l-blue-500 p-5 rounded-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-bl-full pointer-events-none" />
            <span className="text-[10px] font-mono tracking-wider text-blue-500 block uppercase">{tr('Nivel 4 · Neto', 'Level 4 · Net')}</span>
            <span className="text-sm font-sans font-medium text-slate-900 block mt-1 font-semibold">{tr('Utilidad Neta Real', 'Actual net profit')}<MetricTooltip code="UTILIDAD_NETA" /></span>
            <div className="text-xl font-display font-bold text-emerald-500 mt-3">{formatCop(utilidadNeta)}</div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">{tr('Menos Renta DIAN Est.', 'Less est. DIAN income tax')}</div>
          </div>

        </div>
      </div>

      {/* 4 Cards: Retenciones, Banco, Salario Neto, Adelantos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white border border-slate-200 p-5 rounded-lg">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Retenciones Aplicadas', 'Withholding applied')}</span>
          <div className="text-2xl font-display font-medium text-rose-500 mt-2">{formatCop(totalRetencion)}</div>
          <p className="text-[11px] text-slate-400 font-sans mt-2">{tr('Deducido en la fuente por declarar.', 'Withheld at source, to be declared.')}</p>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Lo que entra al Banco', 'What reaches the bank')}</span>
          <div className="text-2xl font-display font-medium text-emerald-500 mt-2">{formatCop(loQueEntraAlBanco)}</div>
          <p className="text-[11px] text-slate-400 font-sans mt-2">{tr('Valor neto sin retenciones.', 'Net value after withholding.')}</p>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Control Salarial (Socio)', 'Salary control (partner)')}</span>
            <div className="flex items-baseline justify-between mt-2.5">
              <span className="text-xs text-slate-500">{tr('Real Pagado:', 'Actually paid:')}</span>
              <span className="text-xl font-display font-semibold text-emerald-500">{formatCop(metrics.salariosRealesPagados)}</span>
            </div>
          </div>
          <div className="border-t border-slate-200/50 pt-2 mt-2 space-y-1 text-[10px] font-mono">
            <div className="flex justify-between text-slate-500">
              <span>{tr('Propuesto:', 'Proposed:')}</span>
              <span className="text-blue-500">{formatCop(salarioPropuesto)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>{tr('Neto Retirable Est:', 'Est. net withdrawable:')}</span>
              <span className="text-slate-900">{formatCop(miSalarioNeto)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Adelantos Recibidos', 'Advances received')}</span>
          <div className="text-2xl font-display font-medium text-slate-900 mt-2">{formatCop(totalAdelanto)}</div>
          <p className="text-[11px] text-slate-400 font-sans mt-2">{tr('Suma de anticipos de clientes.', 'Total of client advance payments.')}</p>
        </div>

      </div>

      {/* Ventas Nacionales vs Internacionales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <div className="bg-white border border-slate-200 border-l-3 border-l-blue-500 p-6 rounded-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono tracking-widest text-slate-500 uppercase">{tr('Ventas Nacionales', 'Domestic sales')}</span>
              <span className="text-[10px] bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded font-mono font-semibold">CO</span>
            </div>
            <div className="text-2xl font-display font-bold text-slate-900 mt-4">{formatCop(ventasNacionales)}</div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {tr('Ventas en territorio colombiano. Sujetas a cobro de IVA y retenciones en la fuente según el estatuto.', 'Sales within Colombia. Subject to VAT (IVA) and withholding tax (retención en la fuente) under the tax statute.')}
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs font-mono text-slate-400">
            <span>{tr('Margen de contribución nacional:', 'Domestic contribution margin:')}</span>
            <span className="font-bold text-emerald-500">{margenNacional.toFixed(1)}%</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 border-l-3 border-[#8a8377] p-6 rounded-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono tracking-widest text-slate-500 uppercase">{tr('Ventas Internacionales', 'International sales')}</span>
              <span className="text-[10px] bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded font-mono font-semibold">GOB</span>
            </div>
            <div className="text-2xl font-display font-bold text-slate-900 mt-4">{formatCop(ventasInternacionales)}</div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {tr('Exportación de servicios digitales. Exentas de IVA por ley especial de exportación.', 'Export of digital services. Exempt from VAT (IVA) under the special export rules.')}
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs font-mono text-slate-400">
            <span>{tr('Nota de régimen tributario:', 'Tax regime note:')}</span>
            <span className="text-emerald-500 font-semibold">{tr('Exenta de IVA (Art. 481 ET)', 'VAT (IVA) exempt (Art. 481 ET)')}</span>
          </div>
        </div>

      </div>

      {/* Hour analysis (visible only if there are recorded hours) */}
      {totalHoras > 0 && (
        <div className="bg-white border border-slate-200 p-6 rounded-lg">
          <h4 className="text-xs font-mono tracking-[0.2em] text-slate-500 uppercase mb-4 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-blue-500" /> {tr('Análisis del Valor de Mi Hora', 'My hourly value analysis')}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="bg-white/[0.01] border border-slate-200 p-4 rounded-lg">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">{tr('Hora Cobrada Promedio', 'Average billed hour')}</span>
              <div className="text-xl font-display font-semibold text-slate-900 mt-2">{formatCop(horaCobradaObj)}</div>
              <p className="text-[11px] text-slate-400 mt-1 font-mono">{tr('Factura general / Total horas registradas', 'Total billed / Total hours logged')}</p>
            </div>

            <div className="bg-white/[0.01] border border-slate-200 p-4 rounded-lg">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">{tr('Hora Real', 'Actual hour')}</span>
              <div className="text-xl font-display font-semibold text-emerald-500 mt-2">{formatCop(horaRealObj)}</div>
              <p className="text-[11px] text-slate-400 mt-1 font-mono">{tr('Utilidad neta real / Total horas registradas', 'Actual net profit / Total hours logged')}</p>
            </div>

            <div className="bg-white/[0.01] border border-slate-200 p-4 rounded-lg">
              <span className="text-[10px] font-mono text-blue-500 uppercase block font-semibold">{tr('Hora Mínima Objetivo', 'Minimum target hour')}</span>
              <div className="text-xl font-display font-semibold text-blue-500 mt-2">{formatCop(horaObjetivoMinima)}</div>
              <p className="text-[11px] text-slate-400 mt-1 font-mono">{tr('Salario / Horas objetivo', 'Salary / Target hours')} ({config.horas_objetivo_mes || 160})</p>
            </div>

          </div>
        </div>
      )}

      {/* Tax alert progress lines (Anualizadas) */}
      <div className="bg-white border border-slate-200 p-6 rounded-lg">
        <h4 className="text-xs font-mono tracking-[0.2em] text-slate-500 uppercase mb-6 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-rose-500" /> {tr('Proyecciones de Carga e Impuestos DIAN', 'DIAN tax and burden projections')} {parametrosLegalesVigentes().anio}
        </h4>

        <div className="space-y-6">
          
          {/* Card 1: Declarar Renta */}
          <div className={`border-l-3 p-4 rounded ${alertRenta.border}`}>
            <div className="flex flex-col sm:flex-row justify-between text-xs font-mono mb-2">
              <span className="text-slate-900 uppercase font-semibold">{tr('1. Declaración de Renta Persona Natural', '1. Individual income tax return')}</span>
              <span className="text-slate-500">{tr('Ventas Anuales Proyectadas:', 'Projected annual sales:')} <b className="text-white">{formatCop(projectedAnnualSales)}</b> / {formatCop(limiteRentaVentas)} ({tr('1.400 UVT', '1,400 UVT')})</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-2">
              <div 
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(pctRentaVentas, 100)}%`, backgroundColor: alertRenta.bar }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 mt-2">
              <span>{tr('Porcentaje de cumplimiento del tope:', 'Share of threshold reached:')} {pctRentaVentas.toFixed(0)}%</span>
              <span className="uppercase tracking-wider font-semibold" style={{ color: alertRenta.bar }}>[{alertRenta.text}]</span>
            </div>
          </div>

          {/* Card 2: Responsante IVA */}
          <div className={`border-l-3 p-4 rounded ${alertIva.border}`}>
            <div className="flex flex-col sm:flex-row justify-between text-xs font-mono mb-2">
              <span className="text-slate-900 uppercase font-semibold">{tr('2. Responsabilidad de IVA (Art. 437 ET)', '2. VAT (IVA) responsibility (Art. 437 ET)')}</span>
              <span className="text-slate-500">{tr('Tope de Ingresos:', 'Income threshold:')} <b className="text-white">{formatCop(projectedAnnualSales)}</b> / {formatCop(limiteResponsableIva)} ({tr('3.500 UVT', '3,500 UVT')})</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-2">
              <div 
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(pctIvaVentas, 100)}%`, backgroundColor: alertIva.bar }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 mt-2">
              <span>{tr('Porcentaje de cumplimiento del tope:', 'Share of threshold reached:')} {pctIvaVentas.toFixed(0)}%</span>
              <span className="uppercase tracking-wider font-semibold" style={{ color: alertIva.bar }}>[{alertIva.text}]</span>
            </div>
          </div>

          {/* Card 3: Pagar Renta */}
          <div className={`border-l-3 p-4 rounded ${alertPagoRenta.border}`}>
            <div className="flex flex-col sm:flex-row justify-between text-xs font-mono mb-2">
              <span className="text-slate-900 uppercase font-semibold">{tr('3. Impuesto de Renta a Pagar', '3. Income tax payable')}</span>
              <span className="text-slate-500">{tr('Utilidad Gravable Anual:', 'Annual taxable profit:')} <b className="text-white">{formatCop(projectedAnnualNet)}</b> / {tr('Exento hasta', 'Exempt up to')} {formatCop(limitePagaRenta)} ({tr('1.090 UVT', '1,090 UVT')})</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-2">
              <div 
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(pctPagaRenta, 100)}%`, backgroundColor: alertPagoRenta.bar }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 mt-2">
              <span>{tr('Porcentaje de exención utilizado:', 'Share of exemption used:')} {pctPagaRenta.toFixed(0)}%</span>
              <span className="uppercase tracking-wider font-semibold" style={{ color: alertPagoRenta.bar }}>[{alertPagoRenta.text}]</span>
            </div>
          </div>

        </div>
      </div>

      {/* RECHARTS CHANNELS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Ventas por servicio */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg">
          <h4 className="text-xs font-mono tracking-widest text-slate-500 uppercase mb-6">
            {tr('Ventas por Servicio', 'Sales by service')}
          </h4>
          <div className="h-64">
            {chartServiceData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartServiceData}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${(v/1e6).toFixed(1)}M`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#0f172a', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(v: any) => [formatCop(v), tr('Facturado', 'Billed')]}
                  />
                  <Bar dataKey="ventas" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">{tr('Sin información', 'No data')}</div>
            )}
          </div>
        </div>

        {/* Utilidad por servicio */}
        <div className="bg-white border border-slate-200 p-6 rounded-lg">
          <h4 className="text-xs font-mono tracking-widest text-slate-500 uppercase mb-6">
            {tr('Utilidad Operativa Estimada por Servicio', 'Estimated operating profit by service')}
          </h4>
          <div className="h-64">
            {chartServiceData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartServiceData}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${(v / 1e6).toFixed(1)}M`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#0f172a', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(v: any) => [formatCop(v), tr('Utilidad', 'Profit')]}
                  />
                  <Bar dataKey="utilidad" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">{tr('Sin información', 'No data')}</div>
            )}
          </div>
        </div>

      </div>

      {/* Evolución Mensual (Ventas, Costos, Utilidad) */}
      <div className="bg-white border border-slate-200 p-6 rounded-lg">
        <h4 className="text-xs font-mono tracking-widest text-slate-500 uppercase mb-6">
          {tr('Evolución Mensual (Ventas vs Costos vs Utilidad Neta)', 'Monthly trend (Sales vs Costs vs Net profit)')}
        </h4>
        <div className="h-72">
          {evolutionData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={evolutionData}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${(v/1e6).toFixed(1)}M`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#0f172a', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  formatter={(v: any) => [formatCop(v)]}
                />
                <Legend textAnchor="middle" wrapperStyle={{ fontSize: 11, color: '#e8e3d8', paddingTop: 10 }} />
                <Line type="monotone" dataKey="ventas" name={tr('Ventas', 'Sales')} stroke="#2563eb" strokeWidth={2} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="costos" name={tr('Costos + Fijos', 'Costs + Fixed')} stroke="#dc2626" strokeWidth={1.5} />
                <Line type="monotone" dataKey="utilidad" name={tr('Utilidad Estimada', 'Estimated profit')} stroke="#16a34a" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">{tr('Sin información histórica suficiente', 'Not enough historical data')}</div>
          )}
        </div>
      </div>

    </div>
  );
}
