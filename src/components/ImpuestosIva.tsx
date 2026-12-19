import { useState, useEffect, useMemo } from 'react';
import { AppData } from '../types';
import { parametrosLegalesVigentes } from '../lib/parametrosLegales';
import { FinancialMetrics, convertToCop, proyeccionAnualDelAnio } from '../lib/calculations';
import { ShieldCheck, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import { useTr } from '../i18n/locale';

interface ImpuestosIvaProps {
  data: AppData;
  metrics: FinancialMetrics;
  formatCop: (val: number) => string;
}

export default function ImpuestosIva({ data, metrics, formatCop }: ImpuestosIvaProps) {
  const tr = useTr();
  const { config, ventas, servicios } = data;

  // IVA Generado real: suma del IVA de las ventas cuyo servicio marca `aplica_iva`.
  // Solo ventas nacionales causan IVA (las exportaciones de servicios son exentas,
  // Art. 481 ET). El precio registrado es la base antes de IVA.
  const ivaGeneradoCalculado = useMemo(() => {
    const tarifa = config.tarifa_iva ?? 0.19;
    return ventas.reduce((sum, v) => {
      // Si la venta trae un IVA indicado a mano, se respeta; si no, se estima
      // desde el servicio (solo ventas nacionales con aplica_iva).
      if (v.iva && v.iva > 0) return sum + convertToCop(v.iva, v.moneda, config.trm);
      const srv = servicios.find((s) => s.id === v.servicio_id);
      if (!srv?.aplica_iva) return sum;
      if (v.tipo !== 'Nacional') return sum;
      const baseCop = convertToCop(v.precio_venta_unitario * v.cantidad, v.moneda, config.trm);
      return sum + baseCop * tarifa;
    }, 0);
  }, [ventas, servicios, config.tarifa_iva, config.trm]);

  // IVA descontable real: suma del IVA indicado en los pagos/egresos.
  const ivaDescontableCalculado = useMemo(() => {
    return (data.pagosEgresos || []).reduce((sum, p) => sum + (p.iva && p.iva > 0 ? convertToCop(p.iva, p.moneda, config.trm) : 0), 0);
  }, [data.pagosEgresos, config.trm]);

  // Calculamos ingresos anualizados proyectados para evaluar tope del Art 437 (3500 uvt)
  // El tope de 3.500 UVT es anual: se proyecta con el año en curso, no con el período elegido.
  const { proyeccionAnual: proyeccionAnualIngresos } = proyeccionAnualDelAnio(data);

  // Antes era un literal `3500` -- ahora lee config.tope_responsable_iva_uvt,
  // igual que AlertasTributarias.tsx, para que ambas pantallas queden en
  // sincronía si el umbral se actualiza (mismo valor por defecto: 3500 UVT).
  const limite3500Uvt = config.tope_responsable_iva_uvt * config.uvt;

  // Checklist state for DIAN Art. 437 criteria (simplificando obligaciones)
  const isIngresosTopeSuperado = proyeccionAnualIngresos >= limite3500Uvt;

  const [criteria1, setCriteria1] = useState(!isIngresosTopeSuperado);
  const [criteria2, setCriteria2] = useState(true); // No más de un establecimiento
  const [criteria3, setCriteria3] = useState(true); // No franquicias en local
  const [criteria4, setCriteria4] = useState(true); // No usuario aduanero
  const [criteria5, setCriteria5] = useState(true); // No contratos individuales >= 3500 uvt
  const [criteria6, setCriteria6] = useState(true); // No consignaciones totales >= 3500 uvt

  useEffect(() => {
    setCriteria1(!isIngresosTopeSuperado);
  }, [isIngresosTopeSuperado]);

  // Cruce de IVA Simulator State. El IVA generado se precarga con el real de las
  // ventas; si la persona lo edita a mano dejamos de sobrescribirlo (ivaGenTouched).
  const [ivaGeneradoInput, setIvaGeneradoInput] = useState<number>(0);
  const [ivaGenTouched, setIvaGenTouched] = useState(false);
  const [ivaDescontableInput, setIvaDescontableInput] = useState<number>(0);
  const [ivaDescTouched, setIvaDescTouched] = useState(false);

  useEffect(() => {
    if (!ivaGenTouched) setIvaGeneradoInput(Math.round(ivaGeneradoCalculado));
  }, [ivaGeneradoCalculado, ivaGenTouched]);
  useEffect(() => {
    if (!ivaDescTouched) setIvaDescontableInput(Math.round(ivaDescontableCalculado));
  }, [ivaDescontableCalculado, ivaDescTouched]);

  const saldoIvaNettoValue = ivaGeneradoInput - ivaDescontableInput;
  const esSaldoAPagar = saldoIvaNettoValue > 0;
  const esSaldoAFavor = saldoIvaNettoValue < 0;

  // Fuera de Colombia no aplicamos el Estatuto Tributario ni el cruce de IVA.
  if (metrics.fiscalApplies === false) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="border-b border-slate-200 pb-5">
          <h2 className="text-xl font-display font-medium text-slate-900">{tr('Control de IVA y Obligaciones DIAN', 'VAT (IVA) and DIAN obligations control')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">{tr('Reglas tributarias locales aún no configuradas', 'Local tax rules not configured yet')}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-sm text-amber-800">
          <p className="font-semibold mb-1">{tr('Configuración fiscal pendiente', 'Tax setup pending')}</p>
          <p>{metrics.fiscalNotice || tr(`Las reglas del país ${metrics.fiscalCountry} no están cargadas. IVA, retenciones y topes se ocultan hasta cargar el régimen local.`, `The rules for ${metrics.fiscalCountry} are not loaded. VAT (IVA), withholding and thresholds are hidden until the local regime is loaded.`)}</p>
          <p className="mt-2 text-xs">{tr(<>Ajusta tu país en <b>Configuración → Perfil fiscal</b> o vuelve a Colombia (CO) para ver el Estatuto Tributario y el simulador de IVA.</>, <>Set your country in <b>Settings → Tax profile</b> or switch back to Colombia (CO) to see the Tax Statute (Estatuto Tributario) and the VAT (IVA) simulator.</>)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in text-[#e8e3d8]">

      {/* Header */}
      <div className="border-b border-[#2a2620] pb-5">
        <h2 className="text-xl font-display font-medium text-blue-500">{tr('Control de IVA y Obligaciones DIAN', 'VAT (IVA) and DIAN obligations control')}</h2>
        <p className="text-xs text-[#a39d8e] font-mono mt-1">{tr('Evaluación de responsabilidad tributaria bajo el Estatuto Tributario vigente en', 'Tax liability assessment under the Tax Statute (Estatuto Tributario) in force in')} {parametrosLegalesVigentes().anio}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* A. Criterios de responsabilidad Art. 437 ET */}
        <div className="lg:col-span-6 bg-[#161412] border border-[#2a2620] rounded-lg overflow-hidden pb-6">
          <div className="bg-white/[0.02] border-b border-[#2a2620] px-5 py-4 flex items-center justify-between">
            <h3 className="text-xs font-mono tracking-widest text-[#a39d8e] uppercase font-semibold">
              {tr('Chequeo del Art. 437 del Estatuto Tributario', 'Article 437 Tax Statute check')}
            </h3>
            <span className="text-[10px] font-mono bg-amber-500/10 text-blue-500 px-2 py-0.5 rounded uppercase font-bold">
              {tr('Límite: 3.500 UVT', 'Limit: 3,500 UVT')} ({formatCop(limite3500Uvt)})
            </span>
          </div>

          <div className="p-5 space-y-4 text-xs font-sans">
            <p className="text-[11px] text-[#a39d8e] leading-relaxed">
              {tr('Para permanecer en el **Régimen Simplificado (No responsable de IVA)** en Colombia, Mafe debe cumplir con TODOS los siguientes requisitos simultáneos. Si alguno falla, pasas a Régimen Común.', 'To stay in the **Simplified Regime (not responsible for VAT/IVA)** in Colombia, Mafe must meet ALL of the following requirements at the same time. If any one fails, you move to the Common Regime.')}
            </p>

            <div className="space-y-3 pt-2">
              
              {/* Criterion 1 */}
              <div className={`p-3 rounded border flex items-start gap-3 transition ${criteria1 ? 'bg-white/[0.01] border-[#2a2620]' : 'bg-rose-500/5 border-rose-500/35'}`}>
                <input 
                  type="checkbox"
                  checked={criteria1}
                  onChange={(e) => setCriteria1(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-1">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('1. Ventas anuales por debajo de 3.500 UVT', '1. Annual sales below 3,500 UVT')}</span>
                  <span className="text-[11px] text-[#8a8377] block">
                    {tr('Tus ventas anualizadas estimadas son de', 'Your estimated annualized sales are')} <b className={isIngresosTopeSuperado ? 'text-rose-500' : 'text-slate-900'}>{formatCop(proyeccionAnualIngresos)}</b>. {tr('Límite', 'Limit')}: {formatCop(limite3500Uvt)}.
                  </span>
                  {isIngresosTopeSuperado && (
                    <span className="text-[10px] text-rose-500 font-mono font-bold block">
                      {tr('⚠ ALERTA: Has superado el tope automático legal del periodo.', '⚠ ALERT: You have exceeded the automatic legal threshold for the period.')}
                    </span>
                  )}
                </div>
              </div>

              {/* Criterion 2 */}
              <div className="p-3 rounded border bg-white/[0.01] border-[#2a2620] flex items-start gap-3">
                <input 
                  type="checkbox"
                  checked={criteria2}
                  onChange={(e) => setCriteria2(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('2. Establecimientos de comercio', '2. Commercial establishments')}</span>
                  <span className="text-[11px] text-[#8a8377] block">{tr('No poseer más de un establecimiento de comercio, oficina o local físico comercial.', 'Do not own more than one commercial establishment, office or physical business premises.')}</span>
                </div>
              </div>

              {/* Criterion 3 */}
              <div className="p-3 rounded border bg-white/[0.01] border-[#2a2620] flex items-start gap-3">
                <input 
                  type="checkbox"
                  checked={criteria3}
                  onChange={(e) => setCriteria3(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('3. Actividades operadas bajo Franquicia', '3. Activities operated under a franchise')}</span>
                  <span className="text-[11px] text-[#8a8377] block">{tr('Que en el local no se desarrollen actividades bajo franquicia, regalía ni concesión marcaria.', 'No activities at the premises may be run under a franchise, royalty or trademark concession.')}</span>
                </div>
              </div>

              {/* Criterion 4 */}
              <div className="p-3 rounded border bg-white/[0.01] border-[#2a2620] flex items-start gap-3">
                <input 
                  type="checkbox"
                  checked={criteria4}
                  onChange={(e) => setCriteria4(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('4. Calidad de Usuario Aduanero', '4. Customs user status')}</span>
                  <span className="text-[11px] text-[#8a8377] block">{tr('No ser calificado como usuario aduanero (los exportadores de servicios exentos Art. 481 están autorizados).', 'Not being classified as a customs user (exempt service exporters under Art. 481 are allowed).')}</span>
                </div>
              </div>

              {/* Criterion 5 */}
              <div className="p-3 rounded border bg-white/[0.01] border-[#2a2620] flex items-start gap-3">
                <input 
                  type="checkbox"
                  checked={criteria5}
                  onChange={(e) => setCriteria5(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('5. Contratos individuales menores a 3.500 UVT', '5. Individual contracts below 3,500 UVT')}</span>
                  <span className="text-[11px] text-[#8a8377] block">{tr('No haber celebrado contratos de venta individuales mayor o igual a', 'Not having signed individual sales contracts of')} {formatCop(limite3500Uvt)} {tr('en este ejercicio fiscal.', 'or more in this fiscal year.')}</span>
                </div>
              </div>

              {/* Criterion 6 */}
              <div className="p-3 rounded border bg-white/[0.01] border-[#2a2620] flex items-start gap-3">
                <input 
                  type="checkbox"
                  checked={criteria6}
                  onChange={(e) => setCriteria6(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold block text-[#e8e3d8]">{tr('6. Consignaciones bancarias anuales', '6. Annual bank deposits')}</span>
                  <span className="text-[11px] text-[#8a8377] block">{tr('Consignaciones, depósitos o inversiones financieras totales en el año deben ser menores a 3.500 UVT.', 'Total deposits, bank transfers in or financial investments during the year must be below 3,500 UVT.')}</span>
                </div>
              </div>

            </div>

            {/* General compliance recommendation */}
            {criteria1 && criteria2 && criteria3 && criteria4 && criteria5 && criteria6 ? (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded text-emerald-500 flex items-center gap-2 mt-4 font-mono text-[11px]">
                <ShieldCheck className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                <span>{tr('Cumples con todo el estatuto simplificado. No eres responsable de IVA.', 'You meet every simplified-regime requirement. You are not responsible for VAT (IVA).')}</span>
              </div>
            ) : (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded text-rose-500 flex items-center gap-2 mt-4 font-mono text-[11px]">
                <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0" />
                <span>{tr('Déficit normativo: Eres o debes registrarte legalmente como responsable de IVA.', 'Compliance gap: you are, or must legally register as, responsible for VAT (IVA).')}</span>
              </div>
            )}

          </div>
        </div>

        {/* B. Cruce de IVA (Simulator) */}
        <div className="lg:col-span-6 bg-[#161412] border border-[#2a2620] rounded-lg overflow-hidden pb-6">
          <div className="bg-white/[0.02] border-b border-[#2a2620] px-5 py-4 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-500" />
            <h3 className="text-xs font-mono tracking-widest text-[#a39d8e] uppercase font-semibold">
              {tr('Simulador del Cruce de IVA Bimestral', 'Bimonthly VAT (IVA) offset simulator')}
            </h3>
          </div>

          <div className="p-5 space-y-5 text-xs font-sans">
            <p className="text-[11px] text-[#a39d8e] leading-relaxed">
              {tr('En el régimen común, debes realizar una declaración bimestral restando el IVA que pagas en tus compras de servicios o insumos (IVA Descontable) del IVA que le cobraste a tus clientes nacionales (IVA Generado).', 'Under the common regime, you must file a bimonthly return subtracting the VAT you pay on purchases of services or supplies (deductible VAT) from the VAT you charged your domestic clients (VAT generated).')}
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-[#a39d8e] text-[10px] uppercase font-mono mb-1.5">{tr('IVA Generado (Tus Ventas)', 'VAT generated (your sales)')}</label>
                <input
                  type="number"
                  min="0"
                  value={ivaGeneradoInput}
                  onChange={(e) => { setIvaGenTouched(true); setIvaGeneradoInput(Number(e.target.value)); }}
                  className="w-full bg-[#0f0e0c]/50 text-white font-mono p-2.5 rounded border border-[#2a2620] focus:outline-none"
                  placeholder="300000"
                />
                <p className="mt-1.5 text-[10px] text-[#8a8377] leading-snug">
                  {tr('Calculado de tus ventas nacionales con IVA:', 'Calculated from your domestic sales with VAT:')} <b className="text-blue-500">{formatCop(Math.round(ivaGeneradoCalculado))}</b>
                  {ivaGenTouched && (
                    <button type="button" onClick={() => { setIvaGenTouched(false); }} className="ml-1 text-blue-500 underline hover:no-underline">{tr('usar este', 'use this')}</button>
                  )}
                </p>
              </div>

              <div>
                <label className="block text-[#a39d8e] text-[10px] uppercase font-mono mb-1.5">{tr('IVA Descontable (Tus Compras)', 'Deductible VAT (your purchases)')}</label>
                <input
                  type="number"
                  min="0"
                  value={ivaDescontableInput}
                  onChange={(e) => { setIvaDescTouched(true); setIvaDescontableInput(Number(e.target.value)); }}
                  className="w-full bg-[#0f0e0c]/50 text-white font-mono p-2.5 rounded border border-[#2a2620] focus:outline-none"
                  placeholder="100000"
                />
                <p className="mt-1.5 text-[10px] text-[#8a8377] leading-snug">
                  {tr('Calculado del IVA indicado en tus pagos/egresos:', 'Calculated from the VAT listed in your payments/expenses:')} <b className="text-blue-500">{formatCop(Math.round(ivaDescontableCalculado))}</b>
                  {ivaDescTouched && (
                    <button type="button" onClick={() => setIvaDescTouched(false)} className="ml-1 text-blue-500 underline hover:no-underline">{tr('usar este', 'use this')}</button>
                  )}
                </p>
              </div>
            </div>

            {/* Calculations Balance Block */}
            <div className="bg-[#13110f] border border-[#2a2620] p-4 rounded-lg space-y-4">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8a8377] block text-center border-b border-[#2a2620]/50 pb-2">{tr('Resultado Matemático Fiscal', 'Tax calculation result')}</span>
              
              <div className="flex justify-between items-center text-[#e8e3d8]">
                <span>{tr('Saldo Bruto Netiado:', 'Gross netted balance:')}</span>
                <span className="font-mono font-bold text-lg" style={{ color: esSaldoAPagar ? 'var(--danger)' : (esSaldoAFavor ? 'var(--success)' : 'var(--text)') }}>
                  {formatCop(Math.abs(saldoIvaNettoValue))}
                </span>
              </div>

              {esSaldoAPagar && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded text-rose-500 leading-relaxed text-[11px]">
                  <strong>{tr('📋 Pago a la DIAN', '📋 Payment to the DIAN')}</strong>: {tr('Debes presentar declaración de IVA y consignar un saldo de', 'You must file a VAT (IVA) return and pay a balance of')} <strong>{formatCop(saldoIvaNettoValue)}</strong>. {tr('Esto es dinero recaudado de tus clientes, no un costo directo de Ferova.', 'This is money collected from your clients, not a direct cost for Ferova.')}
                </div>
              )}

              {esSaldoAFavor && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded text-emerald-500 leading-relaxed text-[11px]">
                  <strong>{tr('🌟 Saldo a Favor', '🌟 Credit balance')}</strong>: {tr('Tienes un saldo a favor de', 'You have a credit balance of')} <strong>{formatCop(Math.abs(saldoIvaNettoValue))}</strong>. {tr('Puedes compensarlo o arrastrarlo en el próximo bimestre para pagar menos IVA descontando compras futuras.', 'You can offset it or carry it into the next bimonthly period to pay less VAT (IVA) by deducting future purchases.')}
                </div>
              )}

              {saldoIvaNettoValue === 0 && (
                <div className="p-3 bg-white/[0.02] border border-[#2a2620] rounded text-[#8a8377] text-center text-[11px]">
                  {tr('Ingresa montos simulados de IVA para evaluar el cruce.', 'Enter simulated VAT (IVA) amounts to evaluate the offset.')}
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
