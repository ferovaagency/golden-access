import { Servicio, Herramienta, Cliente, Venta, Config } from '../types';
import { convertToCop, calcularCostosHerramientas } from '../lib/calculations';
import { calcularPrecioIdeal } from '../lib/pricingIdeal';
import { type Period, inPeriod } from '../lib/period';
import { Sparkles } from 'lucide-react';
import { useTr } from '../i18n/locale';

interface EquilibrioServicioProps {
  servicios: Servicio[];
  herramientas: Herramienta[];
  clientes: Cliente[];
  ventas: Venta[];
  config: Config;
  period: Period;
  formatCop: (val: number) => string;
}

export default function EquilibrioServicio({
  servicios,
  herramientas,
  clientes,
  ventas,
  config,
  period,
  formatCop
}: EquilibrioServicioProps) {
  const tr = useTr();
  const currentVentas = ventas.filter(v => inPeriod(v.fecha, period));

  const clientesActivosCount = clientes.filter(c => c.activo).length;

  // Calculamos el costo global mensual de herramientas por servicio
  const toolsComputed = calcularCostosHerramientas(herramientas, clientesActivosCount, config.trm);
  
  // Distribute other overheads (Salario Mafe + Otros Gastos) equally among services
  const totalOtrosOverheads = config.salario_propuesto; // simple base
  const overheadSocioPorServicio = servicios.length > 0 
    ? totalOtrosOverheads / servicios.length 
    : totalOtrosOverheads;

  return (
    <div className="space-y-8 animate-fade-in text-[#e8e3d8]">
      
      {/* Visual Header */}
      <div className="border-b border-[#2a2620] pb-5">
        <h2 className="text-xl font-display font-medium text-blue-500">{tr('Equilibrio por Línea de Servicio', 'Break-even by service line')}</h2>
        <p className="text-xs text-[#a39d8e] font-mono mt-1">{tr('Análisis de autosuficiencia y metas de venta física unitarias', 'Self-sufficiency analysis and unit sales goals')}</p>
      </div>

      {servicios.length === 0 ? (
        <div className="bg-[#161412] border border-[#2a2620] p-8 text-center rounded text-[#8a8377] font-mono">
          {tr('No hay líneas de servicio creadas en el sistema. Agrégalas en Configuración.', 'No service lines have been created yet. Add them in Settings.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {servicios.map(srv => {
            // Find tools assigned to this specific service
            const assignedTools = toolsComputed.filter(t => t.serviciosLinked.includes(srv.id));
            const toolsCostSrv = assignedTools.reduce((sum, current) => sum + current.costoAsignadoPorServicio, 0);

            // Total fijos asignados a este servicio = Tools cost mapped + overhead share
            const costoFijoAsignadoSrv = toolsCostSrv + overheadSocioPorServicio;

            // Average sales price of this service in our ledger
            const srvSales = currentVentas.filter(v => v.servicio_id === srv.id);
            const totalQuantitySoldSrv = srvSales.reduce((sum, v) => sum + v.cantidad, 0);
            
            const totalRevenueCopSrv = srvSales.reduce((sum, v) => {
              return sum + convertToCop(v.precio_venta_unitario * v.cantidad, v.moneda, config.trm);
            }, 0);

            // Precio promedio por unidad. Si aún no hay ventas, usa el precio de
            // REFERENCIA del propio servicio (no un número mágico): precio habitual
            // configurado, o el ofrecido, o un estimado sobre el costo directo.
            const precioReferenciaCop = srv.precio_habitual != null
              ? convertToCop(srv.precio_habitual, srv.precio_habitual_moneda || 'COP', config.trm)
              : (srv.precio_ofrecido ?? (srv.costo_unitario > 0 ? srv.costo_unitario * 2 : 0));
            const averagePriceCop = totalQuantitySoldSrv > 0
              ? totalRevenueCopSrv / totalQuantitySoldSrv
              : precioReferenciaCop;

            // Margin of contribution per unit = Average Price - Direct Cost
            const directCostCop = srv.costo_unitario; // in COP
            const margenContribucionUnitario = averagePriceCop - directCostCop;

            // Break-even units
            const unidadesEquilibrioEstimadas = margenContribucionUnitario > 0 
              ? Math.max(Math.ceil(costoFijoAsignadoSrv / margenContribucionUnitario), 1)
              : 1;

            const porcentajeCumplido = Math.min((totalQuantitySoldSrv / unidadesEquilibrioEstimadas) * 100, 150);
            const metBreakeven = totalQuantitySoldSrv >= unidadesEquilibrioEstimadas;

            return (
              <div key={srv.id} className="bg-[#161412] border border-[#2a2620] pb-6 rounded-lg overflow-hidden flex flex-col justify-between">
                
                {/* Header */}
                <div className="bg-white/[0.02] border-b border-[#2a2620] px-5 py-4 flex justify-between items-center">
                  <h3 className="text-sm font-display font-semibold text-[#e8e3d8]">
                    {srv.nombre}
                  </h3>
                  <span className="text-[10px] font-mono bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded uppercase font-bold tracking-wider">
                    {tr('Análisis', 'Analysis')}
                  </span>
                </div>

                {/* Main statistics body */}
                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/[0.01] border border-[#2a2620]/80 p-3 rounded">
                      <span className="font-mono text-[#8a8377] text-[10px] uppercase block">{tr('Unidades Equilibrio', 'Break-even units')}</span>
                      <span className="font-display font-bold text-blue-500 text-lg mt-1 block">
                        {unidadesEquilibrioEstimadas} <span className="text-xs font-sans text-[#a39d8e]">{tr('uds/mes', 'units/mo')}</span>
                      </span>
                    </div>

                    <div className="bg-white/[0.01] border border-[#2a2620]/80 p-3 rounded">
                      <span className="font-mono text-[#8a8377] text-[10px] uppercase block">{tr('Unidades Vendidas', 'Units sold')}</span>
                      <span className="font-display font-bold text-white text-lg mt-1 block" style={{ color: metBreakeven ? 'var(--success)' : 'var(--text)' }}>
                        {totalQuantitySoldSrv} <span className="text-xs font-sans text-[#a39d8e]">{tr('uds', 'units')}</span>
                      </span>
                    </div>
                  </div>

                  {/* Progressive indicator */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between font-mono text-[10px] text-[#a39d8e]">
                      <span>{tr('Avance de Equilibrio por Contrato:', 'Break-even progress per contract:')}</span>
                      <span className={`font-semibold ${metBreakeven ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {porcentajeCumplido.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full bg-[#2a2620] h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-300"
                        style={{ 
                          width: `${Math.min(porcentajeCumplido, 100)}%`, 
                          backgroundColor: metBreakeven ? '#a8c98a' : '#c9a961' 
                        }}
                      />
                    </div>
                  </div>

                  {/* Direct costs table */}
                  <div className="border-t border-[#2a2620] pt-4.5 space-y-2">
                    <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#a39d8e]">{tr('Matriz de Estructura de Costos del Servicio (Mensual)', 'Service cost structure matrix (monthly)')}</h4>
                    <div className="bg-[#0f0e0c]/40 border border-[#2a2620]/80 rounded p-3 space-y-2 font-mono text-[11px] text-[#a39d8e]">
                      <div className="flex justify-between">
                        <span>{tr('Costo Directo Unitario (Entrega / Infra):', 'Direct unit cost (delivery / infrastructure):')}</span>
                        <span className="text-white">{formatCop(directCostCop)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{tr('Herramientas SaaS Asignadas:', 'Assigned SaaS tools:')}</span>
                        <span className="text-white">{formatCop(toolsCostSrv)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{tr('Gastos y Nómina Prorrateada:', 'Prorated expenses and payroll:')}</span>
                        <span className="text-white">{formatCop(overheadSocioPorServicio)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#2a2620]/60 pt-1.5 text-[#e8e3d8] font-semibold">
                        <span>{tr('Total Carga Estructural:', 'Total structural load:')}</span>
                        <span>{formatCop(costoFijoAsignadoSrv)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Precio ideal recomendado */}
                  {(() => {
                    const overheadUnit = totalQuantitySoldSrv > 0
                      ? costoFijoAsignadoSrv / totalQuantitySoldSrv
                      : costoFijoAsignadoSrv / Math.max(unidadesEquilibrioEstimadas, 1);
                    // vsHabitual compara en COP -- si el precio de referencia está en
                    // USD, se convierte primero o la comparación queda mal escalada.
                    const precioHabitualCop = srv.precio_habitual != null
                      ? convertToCop(srv.precio_habitual, srv.precio_habitual_moneda || 'COP', config.trm)
                      : null;
                    const ideal = calcularPrecioIdeal({ ...srv, precio_habitual: precioHabitualCop }, overheadUnit, config.margen_minimo);
                    if (!ideal.precioIdeal) return null;
                    const brechaHabitual = ideal.vsHabitual;
                    return (
                      <div className="border-t border-[#2a2620] pt-4 space-y-2">
                        <h4 className="text-[10px] font-mono uppercase tracking-wider text-[#a39d8e] flex items-center gap-1.5">
                          <Sparkles className="h-3 w-3 text-blue-500" /> {tr('Precio Ideal Recomendado', 'Recommended ideal price')}
                        </h4>
                        <div className="bg-blue-500/5 border border-blue-500/25 rounded p-3 space-y-1.5 font-mono text-[11px]">
                          <div className="flex justify-between text-[#e8e3d8]">
                            <span>{tr('Precio ideal', 'Ideal price')} ({tr('margen', 'margin')} {(ideal.margenAplicado * 100).toFixed(0)}%):</span>
                            <span className="font-display font-bold text-blue-500 text-base">{formatCop(ideal.precioIdeal)}</span>
                          </div>
                          <div className="text-[10px] text-[#8a8377]">{ideal.formulaHumana}</div>
                          {precioHabitualCop != null && brechaHabitual != null && (
                            <div className="flex justify-between text-[#a39d8e] pt-1 border-t border-[#2a2620]/60">
                              <span>{tr('vs precio habitual', 'vs. usual price')} ({srv.precio_habitual_moneda === 'USD' ? `US$${srv.precio_habitual!.toLocaleString('en-US')} · ` : ''}{formatCop(precioHabitualCop)}):</span>
                              <span className={brechaHabitual > 0 ? 'text-amber-500' : 'text-emerald-500'}>
                                {brechaHabitual > 0 ? tr('↑ subir ', '↑ raise ') : tr('↓ bajar ', '↓ lower ')}{formatCop(Math.abs(brechaHabitual))}
                              </span>
                            </div>
                          )}
                          {ideal.notas.length > 0 && (
                            <div className="text-[10px] text-amber-500 pt-1">{ideal.notas.join(' ')}</div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Footer note */}
                <div className="px-5 py-3 border-t border-[#2a2620]/75 text-[11px] font-mono text-[#8a8377] flex items-center justify-between">
                  <span>{tr('Precio de venta de referencia:', 'Reference sale price:')}</span>
                  <span className="text-white font-medium">{formatCop(averagePriceCop)}</span>
                </div>

              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
