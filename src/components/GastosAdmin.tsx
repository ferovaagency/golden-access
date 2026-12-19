import React, { useState } from 'react';
import { Herramienta, OtroGasto, Servicio, Cliente, Config } from '../types';
import { parametrosLegalesVigentes } from '../lib/parametrosLegales';
import { convertToCop, calcularPrestaciones, calcularCostosHerramientas, isColombiaFiscal, type FiscalContext } from '../lib/calculations';
import { PenTool, LayoutGrid, Edit2, Paperclip, Info } from 'lucide-react';
import ComprobanteUpload from './ComprobanteUpload';
import { InlineDeleteConfirm } from './ui/InlineDeleteConfirm';
import { usePersistentState, clearDraftNamespace } from '../lib/usePersistentState';
import { useTr } from '../i18n/locale';

interface GastosAdminProps {
  herramientas: Herramienta[];
  otrosGastos: OtroGasto[];
  servicios: Servicio[];
  clientes: Cliente[];
  config: Config;
  fiscalProfile?: FiscalContext;
  onSaveHerramientas: (updated: Herramienta[]) => Promise<void>;
  onSaveOtrosGastos: (updated: OtroGasto[]) => Promise<void>;
  onSaveConfig: (updated: Partial<Config>) => Promise<void>;
  formatCop: (val: number) => string;
  formatUsd: (val: number) => string;
}

export default function GastosAdmin({
  herramientas,
  otrosGastos,
  servicios,
  clientes,
  config,
  fiscalProfile,
  onSaveHerramientas,
  onSaveOtrosGastos,
  onSaveConfig,
  formatCop,
  formatUsd
}: GastosAdminProps) {
  const tr = useTr();
  // A. Mi Salario State
  const [salarioInput, setSalarioInput] = useState(config.salario_propuesto);
  const [isUpdatingSalario, setIsUpdatingSalario] = useState(false);

  // B. Herramientas Form State
  // Borradores persistentes (N1: no perder lo escrito al cambiar de pestaña).
  const [toolNombre, setToolNombre] = usePersistentState('gastos.tool.nombre', '');
  const [toolMonto, setToolMonto] = usePersistentState('gastos.tool.monto', 0);
  const [toolMoneda, setToolMoneda] = usePersistentState<'COP' | 'USD'>('gastos.tool.moneda', 'COP');
  const [toolTipoCobro, setToolTipoCobro] = usePersistentState<'global' | 'porCliente'>('gastos.tool.tipoCobro', 'global');
  const [selectedServices, setSelectedServices] = usePersistentState<string[]>('gastos.tool.selectedServices', []);
  const [editingToolId, setEditingToolId] = usePersistentState<string | null>('gastos.tool.editingId', null);
  const [confirmDeleteToolId, setConfirmDeleteToolId] = useState<string | null>(null);

  // C. Otros Gastos Form State
  const [otroNombre, setOtroNombre] = usePersistentState('gastos.otro.nombre', '');
  const [otroMonto, setOtroMonto] = usePersistentState('gastos.otro.monto', 0);
  const [otroMoneda, setOtroMoneda] = usePersistentState<'COP' | 'USD'>('gastos.otro.moneda', 'COP');
  const [otroCategoria, setOtroCategoria] = usePersistentState<'Operativo' | 'MateriaPrima' | 'Administrativo' | 'Otros'>('gastos.otro.categoria', 'Operativo');
  const [otroComprobanteUrl, setOtroComprobanteUrl] = usePersistentState<string | undefined>('gastos.otro.comprobanteUrl', undefined);
  const [otroComprobanteNombre, setOtroComprobanteNombre] = usePersistentState<string | undefined>('gastos.otro.comprobanteNombre', undefined);
  const [editingOtroId, setEditingOtroId] = usePersistentState<string | null>('gastos.otro.editingId', null);
  const [confirmDeleteOtroId, setConfirmDeleteOtroId] = useState<string | null>(null);

  // --- CALCULATIONS ---
  const CATEGORIA_LABEL: Record<string, [string, string]> = {
    Operativo: ['Operativo', 'Operating'],
    MateriaPrima: ['MateriaPrima', 'Raw materials'],
    Administrativo: ['Administrativo', 'Administrative'],
    Otros: ['Otros', 'Other'],
  };
  const clientesActivosCount = clientes.filter(c => c.activo).length;

  // Prestaciones: sólo aplican en CO. Para otros países la función devuelve
  // ceros con applies=false y renderizamos un aviso de configuración pendiente.
  const prestaciones = calcularPrestaciones(config.salario_propuesto, config.smmlv, fiscalProfile);
  const fiscalCO = isColombiaFiscal(fiscalProfile);

  // Herramientas costs
  const toolsComputed = calcularCostosHerramientas(herramientas, clientesActivosCount, config.trm);
  const totalToolsCop = toolsComputed.reduce((sum, h) => sum + h.costoMensualTotal, 0);

  // Otros Gastos
  const totalOtrosCop = otrosGastos.reduce((sum, g) => sum + convertToCop(g.monto, g.moneda, config.trm), 0);

  const totalOverheadFijos = totalToolsCop + totalOtrosCop + config.salario_propuesto;

  // --- ACTIONS ---
  // A. Update Salario
  const handleUpdateSalario = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingSalario(true);
    try {
      await onSaveConfig({ salario_propuesto: Number(salarioInput) });
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingSalario(false);
    }
  };

  // B. Save Tool
  const handleAddTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolNombre) return;

    if (editingToolId) {
      const updated = herramientas.map(h => {
        if (h.id === editingToolId) {
          return {
            ...h,
            nombre: toolNombre.trim(),
            monto: Number(toolMonto),
            moneda: toolMoneda,
            tipo_cobro: toolTipoCobro,
            servicios_ids: selectedServices.join(','),
            notas: `SaaS vinculado a ${selectedServices.length} servicios`
          };
        }
        return h;
      });
      await onSaveHerramientas(updated);
      handleCancelEditTool();
    } else {
      const newTool: Herramienta = {
        id: `tool_${Date.now().toString().slice(-4)}`,
        nombre: toolNombre.trim(),
        monto: Number(toolMonto),
        moneda: toolMoneda,
        tipo_cobro: toolTipoCobro,
        servicios_ids: selectedServices.join(','),
        notas: `SaaS vinculado a ${selectedServices.length} servicios`
      };

      const updated = [...herramientas, newTool];
      await onSaveHerramientas(updated);

      // Reset Form
      setToolNombre('');
      setToolMonto(0);
      setSelectedServices([]);
      clearDraftNamespace('gastos.tool.');
    }
  };

  const handleStartEditTool = (h: Herramienta) => {
    setEditingToolId(h.id);
    setToolNombre(h.nombre);
    setToolMonto(h.monto);
    setToolMoneda(h.moneda);
    setToolTipoCobro(h.tipo_cobro);
    setSelectedServices(h.servicios_ids ? h.servicios_ids.split(',').filter(Boolean) : []);
  };

  const handleCancelEditTool = () => {
    setEditingToolId(null);
    setToolNombre('');
    setToolMonto(0);
    setToolMoneda('COP');
    setToolTipoCobro('global');
    setSelectedServices([]);
    clearDraftNamespace('gastos.tool.');
  };

  const handleDeleteTool = async (id: string) => {
    const updated = herramientas.filter(h => h.id !== id);
    await onSaveHerramientas(updated);
    if (editingToolId === id) {
      handleCancelEditTool();
    }
    setConfirmDeleteToolId(null);
  };

  // C. Save Otro Gasto
  const handleAddOtro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otroNombre) return;

    if (editingOtroId) {
      const updated = otrosGastos.map(g => {
        if (g.id === editingOtroId) {
          return {
            ...g,
            nombre: otroNombre.trim(),
            monto: Number(otroMonto),
            moneda: otroMoneda,
            categoria: otroCategoria,
            comprobante_url: otroComprobanteUrl,
            comprobante_nombre: otroComprobanteNombre,
          };
        }
        return g;
      });
      await onSaveOtrosGastos(updated);
      handleCancelEditOtro();
    } else {
      const newGasto: OtroGasto = {
        id: `gasto_${Date.now().toString().slice(-4)}`,
        nombre: otroNombre.trim(),
        monto: Number(otroMonto),
        moneda: otroMoneda,
        categoria: otroCategoria,
        comprobante_url: otroComprobanteUrl,
        comprobante_nombre: otroComprobanteNombre,
      };

      const updated = [...otrosGastos, newGasto];
      await onSaveOtrosGastos(updated);

      // Reset Form
      setOtroNombre('');
      setOtroMonto(0);
      setOtroComprobanteUrl(undefined);
      setOtroComprobanteNombre(undefined);
      clearDraftNamespace('gastos.otro.');
    }
  };

  const handleStartEditOtro = (g: OtroGasto) => {
    setEditingOtroId(g.id);
    setOtroNombre(g.nombre);
    setOtroMonto(g.monto);
    setOtroMoneda(g.moneda);
    setOtroCategoria(g.categoria);
    setOtroComprobanteUrl(g.comprobante_url);
    setOtroComprobanteNombre(g.comprobante_nombre);
  };

  const handleCancelEditOtro = () => {
    setEditingOtroId(null);
    setOtroNombre('');
    setOtroMonto(0);
    setOtroMoneda('COP');
    setOtroCategoria('Operativo');
    setOtroComprobanteUrl(undefined);
    setOtroComprobanteNombre(undefined);
    clearDraftNamespace('gastos.otro.');
  };

  const handleDeleteOtro = async (id: string) => {
    const updated = otrosGastos.filter(o => o.id !== id);
    await onSaveOtrosGastos(updated);
    if (editingOtroId === id) {
      handleCancelEditOtro();
    }
    setConfirmDeleteOtroId(null);
  };

  // Toggle service selection in tools form
  const toggleServiceLabel = (srvId: string) => {
    if (selectedServices.includes(srvId)) {
      setSelectedServices(selectedServices.filter(id => id !== srvId));
    } else {
      setSelectedServices([...selectedServices, srvId]);
    }
  };

  // D. Costos de Herramientas Distribuidos por Servicio
  const distributedMap = new Map<string, number>();
  // Init all services
  servicios.forEach(s => distributedMap.set(s.id, 0));

  toolsComputed.forEach(t => {
    const linked = t.serviciosLinked;
    if (linked.length === 0) return;
    linked.forEach(sId => {
      const currentVal = distributedMap.get(sId) || 0;
      distributedMap.set(sId, currentVal + t.costoAsignadoPorServicio);
    });
  });

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">
      
      {/* Visual Header */}
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-display font-medium text-blue-600">{tr('Gestión de Costos y Gastos Fijos', 'Costs and fixed expenses')}</h2>
        <p className="text-xs text-slate-500 font-mono mt-1">{tr('Nómina personal, herramientas SaaS indexadas y fijos de operación', 'Personal payroll, indexed SaaS tools and fixed operating costs')}</p>
      </div>

      {/* E. Resumen final (4 horizontal cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white border border-slate-200 p-5 rounded-lg border-l-3 border-l-blue-500">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Mi Salario Base', 'My base salary')}</span>
          <div className="text-2xl font-display font-semibold text-slate-900 mt-2">{formatCop(config.salario_propuesto)}</div>
          <span className="text-[10px] text-slate-400 font-mono block mt-1">{tr('Carga mensual de nómina', 'Monthly payroll load')}</span>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg border-l-3 border-l-emerald-500">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Carga Herramientas SaaS', 'SaaS tools load')}</span>
          <div className="text-2xl font-display font-semibold text-emerald-600 mt-2">{formatCop(totalToolsCop)}</div>
          <span className="text-[10px] text-slate-400 font-mono block mt-1">{tr('Herramientas globales y prorrateadas', 'Global and prorated tools')}</span>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg border-l-3 border-l-rose-500">
          <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase block">{tr('Otros Gastos Generales', 'Other general expenses')}</span>
          <div className="text-2xl font-display font-semibold text-slate-900 mt-2">{formatCop(totalOtrosCop)}</div>
          <span className="text-[10px] text-slate-400 font-mono block mt-1">{tr('Overhead de oficina o administrativos', 'Office or administrative overhead')}</span>
        </div>

        <div className="bg-slate-50 border border-slate-200 p-5 rounded-lg border-l-3 border-l-blue-500 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-600/5 rounded-bl-full pointer-events-none" />
          <span className="text-[10px] font-mono tracking-wider text-blue-600 uppercase block font-semibold">{tr('Total Costos Fijos', 'Total fixed costs')}</span>
          <div className="text-2xl font-display font-bold text-blue-600 mt-2">{formatCop(totalOverheadFijos)}</div>
          <span className="text-[10px] text-slate-400 font-mono block mt-1">{tr('Gasto estructural mensual de Ferova', 'Ferova\'s monthly structural spending')}</span>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        
        {/* A. Mi salario y prestaciones */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div>
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase flex items-center gap-2 font-semibold">
              <PenTool className="w-4 h-4 text-blue-600" /> {tr('Mi Salario y Liquidación de Prestaciones', 'My salary and benefits settlement')}
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              {tr('Define tu sueldo básico deseado en pesos colombianos. El sistema calculará el Ingreso Base de Cotización (IBC) reglamentario y las cotizaciones obligatorias de ley vigentes en', 'Set your desired base salary in Colombian pesos. The system will calculate the regulatory contribution base income (IBC) and the mandatory contributions in force in')} {parametrosLegalesVigentes().anio}.
            </p>
          </div>

          <form onSubmit={handleUpdateSalario} className="flex gap-3">
            <div className="relative w-full">
              <input 
                type="number"
                min="0"
                value={salarioInput}
                onChange={(e) => setSalarioInput(Number(e.target.value))}
                className="w-full bg-white/60 text-slate-900 font-mono text-xs border border-slate-200 pl-10 pr-4 py-2.5 rounded focus:outline-none focus:border-blue-300"
              />
              <span className="absolute left-3.5 top-3 text-slate-400 font-mono text-xs">COP</span>
            </div>
            <button 
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-black font-semibold font-display text-xs px-4 rounded transition cursor-pointer shrink-0"
            >
              {isUpdatingSalario ? tr('Guardando...', 'Saving...') : tr('Fijar Sueldo', 'Set salary')}
            </button>
          </form>

          {/* Prestaciones display box — sólo Colombia. */}
          {fiscalCO ? (
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg space-y-3.5 text-xs text-slate-500 font-sans">
            <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
              <span>{tr('Ingreso Base de Cotización (IBC 40%):', 'Contribution base income (IBC 40%):')}</span>
              <span className="font-mono text-slate-900 font-medium">{formatCop(prestaciones.ibc)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span>{tr('Salud mensual aportes (12.5%):', 'Monthly health contributions (12.5%):')}</span>
              <span className="font-mono text-rose-600">{formatCop(prestaciones.salud)}</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-200/40 pb-2">
              <span>{tr('Pensión pensión contribución (16%):', 'Pension contribution (16%):')}</span>
              <span className="font-mono text-rose-600">{formatCop(prestaciones.pension)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-900 font-bold">
              <span>{tr('Liquidación Prestaciones Totales:', 'Total benefits settlement:')}</span>
              <span className="font-mono text-rose-600">{formatCop(prestaciones.totalPrestaciones)}</span>
            </div>
            <div className="bg-emerald-600/5 border border-emerald-300/10 p-3 rounded text-center text-[11px] leading-normal text-emerald-600">
              <span>{tr('Salario Neto Retirable (Libre de prestaciones)', 'Withdrawable net salary (free of benefits)')}: <strong>{formatCop(prestaciones.salarioNeto)}</strong></span>
            </div>
            <div className="bg-blue-600/5 border border-blue-300/10 p-3.5 rounded text-left text-[11px] leading-relaxed text-blue-600 space-y-1.5">
              <span className="font-semibold block font-mono uppercase tracking-wide text-[9px]">{tr('Diferencia de Concepto Salarial:', 'Salary concept difference:')}</span>
              <p className="text-slate-500">
                {tr(<>Este sueldo fijado arriba es de carácter <strong>propuesto / proyectado</strong> (usado para diseñar las cotizaciones de precios, punto de equilibrio y alertar topes tributarios).</>, <>The salary set above is <strong>proposed / projected</strong> (used to design price quotes, break-even point and tax threshold alerts).</>)}
              </p>
              <p className="text-slate-500">
                {tr(<>El salario real que te transfieres mes a mes se registra como un <strong>desembolso definitivo (Egreso)</strong> con la categoría de "Salarios" dentro de la pestaña de <b className="text-slate-900">Pagos & Egresos</b>.</>, <>The actual salary you pay yourself each month is recorded as a <strong>final disbursement (expense)</strong> under the "Salaries" category in the <b className="text-slate-900">Payments & Expenses</b> tab.</>)}
              </p>
            </div>
          </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg text-xs text-amber-800 flex gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{tr('Las prestaciones sociales (salud/pensión) se calculan sólo con reglas colombianas. Tu perfil fiscal está en', 'Social benefits (health/pension) are calculated only with Colombian rules. Your tax profile is set to')} <b>{(fiscalProfile?.country || '').toUpperCase() || tr('otro país', 'another country')}</b>{tr(': configura tus reglas locales para verlas.', ': set up your local rules to see them.')}</span>
            </div>
          )}
        </div>

        {/* B. Herramientas form */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
            {editingToolId ? tr('Editar Herramienta SaaS', 'Edit SaaS tool') : tr('Configurar Herramientas y Suscripciones SaaS', 'Set up SaaS tools and subscriptions')}
          </h3>
          
          <form onSubmit={handleAddTool} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Nombre SaaS', 'SaaS name')}</label>
                <input 
                  type="text"
                  placeholder={tr('Ej: Google Workspace o Vercel', 'E.g. Google Workspace or Vercel')}
                  value={toolNombre}
                  onChange={(e) => setToolNombre(e.target.value)}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Monto de Licencia', 'License amount')}</label>
                <input 
                  type="number"
                  placeholder="20"
                  value={toolMonto}
                  onChange={(e) => setToolMonto(Number(e.target.value))}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Moneda', 'Currency')}</label>
                <select 
                  value={toolMoneda}
                  onChange={(e) => setToolMoneda(e.target.value as 'COP' | 'USD')}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                >
                  <option value="COP" className="bg-white">COP ($)</option>
                  <option value="USD" className="bg-white">USD ($.)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Tipo de Cobro', 'Billing type')}</label>
                <select 
                  value={toolTipoCobro}
                  onChange={(e) => setToolTipoCobro(e.target.value as 'global' | 'porCliente')}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                >
                  <option value="global" className="bg-white">{tr('Global (Tarifa única)', 'Global (flat rate)')}</option>
                  <option value="porCliente" className="bg-white">{tr('Por Cliente (monto x clientes activos)', 'Per client (amount x active clients)')}</option>
                </select>
              </div>
            </div>

            {/* Services multi-checkbox */}
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-2">{tr('Prorratear entre Líneas de Servicio', 'Prorate across service lines')}</label>
              <div className="grid grid-cols-2 gap-2 bg-white/40 border border-slate-200/60 p-3 rounded max-h-32 overflow-y-auto">
                {servicios.map(s => (
                  <label key={s.id} className="flex items-center gap-2 text-[11px] text-slate-900 cursor-pointer selection:bg-transparent">
                    <input 
                      type="checkbox"
                      checked={selectedServices.includes(s.id)}
                      onChange={() => toggleServiceLabel(s.id)}
                      className="accent-blue-500"
                    />
                    <span>{s.nombre}</span>
                  </label>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{tr('El costo total del SaaS se dividirá equitativamente entre los servicios seleccionados.', 'The total SaaS cost will be split evenly across the selected services.')}</p>
            </div>

            <div className="space-y-2">
              <button 
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-black font-semibold font-display py-2.5 rounded transition cursor-pointer"
              >
                {editingToolId ? tr('Guardar Cambios SaaS', 'Save SaaS changes') : tr('Registrar Herramientas SaaS', 'Register SaaS tools')}
              </button>
              {editingToolId && (
                <button 
                  type="button"
                  onClick={handleCancelEditTool}
                  className="w-full bg-transparent border border-slate-200 hover:bg-white/[0.02] text-slate-500 hover:text-slate-900 font-semibold font-display py-2.5 rounded transition cursor-pointer text-xs"
                >
                  {tr('Cancelar Edición', 'Cancel editing')}
                </button>
              )}
            </div>
          </form>
        </div>

      </div>

      {/* B. Herramientas table display */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
            {tr('Inventario General de Herramientas SaaS', 'SaaS tools inventory')} ({herramientas.length})
          </h3>
        </div>
        <div className="overflow-x-auto text-xs font-sans">
          <table className="w-full text-left">
            <thead className="bg-slate-100 text-slate-500 font-mono uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">{tr('Nombre Tool', 'Tool name')}</th>
                <th className="px-5 py-3">{tr('Monto Base', 'Base amount')}</th>
                <th className="px-5 py-3">Tipo Cobro</th>
                <th className="px-5 py-3 font-mono">{tr('Servicios Vinculados', 'Linked services')}</th>
                <th className="px-5 py-3">{tr('Costo Prorrateado / Servicio', 'Prorated cost / service')}</th>
                <th className="px-5 py-3">{tr('Costo Estructural Mensual', 'Monthly structural cost')}</th>
                <th className="px-5 py-3 text-right">{tr('Acción', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40">
              {toolsComputed.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400 font-mono">{tr('Sin herramientas registradas.', 'No tools registered.')}</td>
                </tr>
              ) : (
                toolsComputed.map(h => {
                  const originalTool = herramientas.find(item => item.id === h.id);
                  const baseMonto = originalTool ? originalTool.monto : 0;
                  const baseMoneda = originalTool ? originalTool.moneda : 'COP';
                  const isToolEditing = editingToolId === h.id;

                  return (
                    <tr key={h.id} className={`hover:bg-white/[0.01]/70 transition ${isToolEditing ? 'bg-blue-600/5 border-l-2 border-blue-300' : ''}`}>
                      <td className="px-5 py-3.5 font-medium text-slate-900">{h.nombre}</td>
                      <td className="px-5 py-3.5 font-mono">
                        {baseMoneda === 'USD' ? formatUsd(baseMonto) : formatCop(baseMonto)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="uppercase text-[9px] font-mono font-bold text-slate-500">
                          {originalTool?.tipo_cobro === 'porCliente' ? tr('POR CLIENTE (SaaS)', 'PER CLIENT (SaaS)') : tr('GLOBALSTRUCT', 'GLOBAL')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-slate-500 max-w-xs truncate">
                        {h.serviciosLinked.length > 0 ? (
                          h.serviciosLinked.map(sId => servicios.find(s => s.id === sId)?.nombre || sId).join(', ')
                        ) : (
                          <span className="text-rose-600 font-semibold">{tr('Ninguno vinculado (No se deduce)', 'None linked (not deducted)')}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-blue-600">
                        {formatCop(h.costoAsignadoPorServicio)}
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-emerald-600">
                        {formatCop(h.costoMensualTotal)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {originalTool && (
                            <button 
                              type="button"
                              onClick={() => handleStartEditTool(originalTool)}
                              title={tr('Editar herramienta', 'Edit tool')}
                              className="bg-white/40 text-blue-600 hover:text-slate-900 p-1.5 transition rounded-lg hover:bg-blue-600/10 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <InlineDeleteConfirm
                            confirming={confirmDeleteToolId === h.id}
                            onRequestConfirm={() => setConfirmDeleteToolId(h.id)}
                            onConfirm={() => handleDeleteTool(h.id)}
                            onCancel={() => setConfirmDeleteToolId(null)}
                            requestTitle={tr('Eliminar herramienta', 'Delete tool')}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        
        {/* C. Otros gastos simples */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
            {editingOtroId ? tr('Editar Gasto Estructural', 'Edit structural expense') : tr('Otros Gastos Operacionales (Fijos)', 'Other operating expenses (fixed)')}
          </h3>

          <form onSubmit={handleAddOtro} className="space-y-4 text-xs font-sans">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Concepto o Destino', 'Concept or destination')}</label>
                <input 
                  type="text"
                  placeholder={tr('Ej: Hosting general o publicidad', 'E.g. General hosting or advertising')}
                  value={otroNombre}
                  onChange={(e) => setOtroNombre(e.target.value)}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Monto / Valor', 'Amount / Value')}</label>
                <input 
                  type="number"
                  placeholder="50000"
                  value={otroMonto}
                  onChange={(e) => setOtroMonto(Number(e.target.value))}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Moneda', 'Currency')}</label>
                <select 
                  value={otroMoneda}
                  onChange={(e) => setOtroMoneda(e.target.value as 'COP' | 'USD')}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                >
                  <option value="COP" className="bg-white">COP ($)</option>
                  <option value="USD" className="bg-white">USD ($/USD)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Categoría Gasto', 'Expense category')}</label>
                <select 
                  value={otroCategoria}
                  onChange={(e) => setOtroCategoria(e.target.value as any)}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                >
                  <option value="Operativo" className="bg-white">{tr('Gasto Operativo', 'Operating expense')}</option>
                  <option value="MateriaPrima" className="bg-white">{tr('Materia prima e insumos', 'Raw materials and supplies')}</option>
                  <option value="Administrativo" className="bg-white">{tr('Gasto Administrativo', 'Administrative expense')}</option>
                  <option value="Otros" className="bg-white">{tr('Varios', 'Miscellaneous')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Factura pagada (opcional)', 'Paid invoice (optional)')}</label>
              <ComprobanteUpload
                currentUrl={otroComprobanteUrl}
                currentNombre={otroComprobanteNombre}
                onUploaded={(url, nombre) => { setOtroComprobanteUrl(url); setOtroComprobanteNombre(nombre); }}
                label={tr('Adjuntar factura', 'Attach invoice')}
              />
            </div>

            <div className="space-y-2">
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-black font-semibold font-display py-2.5 rounded transition cursor-pointer"
              >
                {editingOtroId ? tr('Guardar Cambios Gasto', 'Save expense changes') : tr('Registrar Gasto estructural', 'Register structural expense')}
              </button>
              {editingOtroId && (
                <button 
                  type="button"
                  onClick={handleCancelEditOtro}
                  className="w-full bg-transparent border border-slate-200 hover:bg-white/[0.02] text-slate-500 hover:text-slate-900 font-semibold font-display py-2.5 rounded transition cursor-pointer text-xs"
                >
                  {tr('Cancelar Edición', 'Cancel editing')}
                </button>
              )}
            </div>
          </form>

          {/* Otros Gastos Table */}
          <div className="overflow-x-auto text-[11px] pt-3 font-sans">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-500 font-mono uppercase text-[9px] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2">{tr('Concepto', 'Concept')}</th>
                  <th className="px-4 py-2">{tr('Categoría', 'Category')}</th>
                  <th className="px-4 py-2">{tr('Monto Base', 'Base amount')}</th>
                  <th className="px-4 py-2 text-right">{tr('COP Equivalente', 'COP equivalent')}</th>
                  <th className="px-4 py-2 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/30">
                {otrosGastos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-5 text-center text-slate-400 font-mono">{tr('Sin otros gastos', 'No other expenses')}</td>
                  </tr>
                ) : (
                  otrosGastos.map(g => {
                    const isOtroEditing = editingOtroId === g.id;
                    return (
                      <tr key={g.id} className={`hover:bg-white/[0.01] ${isOtroEditing ? 'bg-blue-600/5 border-l-2 border-blue-300' : ''}`}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <span className="inline-flex items-center gap-1.5">
                            {g.nombre}
                            {g.comprobante_url && (
                              <a href={g.comprobante_url} target="_blank" rel="noreferrer" aria-label={`${tr('Ver comprobante de', 'View receipt for')} ${g.nombre}`} title={g.comprobante_nombre || tr('Ver comprobante', 'View receipt')} className="text-blue-500 hover:text-blue-700">
                                <Paperclip className="w-3 h-3" />
                              </a>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">{tr(...(CATEGORIA_LABEL[g.categoria] ?? [g.categoria, g.categoria]))}</td>
                        <td className="px-4 py-3 font-mono">
                          {g.moneda === 'USD' ? formatUsd(g.monto) : formatCop(g.monto)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-rose-600">
                          {formatCop(convertToCop(g.monto, g.moneda, config.trm))}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              type="button"
                              onClick={() => handleStartEditOtro(g)}
                              title={tr('Editar gasto', 'Edit expense')}
                              className="text-blue-600 hover:text-slate-900 p-1 rounded cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            
                            <InlineDeleteConfirm
                              confirming={confirmDeleteOtroId === g.id}
                              onRequestConfirm={() => setConfirmDeleteOtroId(g.id)}
                              onConfirm={() => handleDeleteOtro(g.id)}
                              onCancel={() => setConfirmDeleteOtroId(null)}
                              requestTitle={tr('Eliminar gasto', 'Delete expense')}
                              size="sm"
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* D. Costos de Herramientas Distribuidos por Servicio */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase flex items-center gap-2 font-semibold">
              <LayoutGrid className="w-4 h-4 text-emerald-600" /> {tr('Distribuido Prorrateado por Línea de Servicio', 'Prorated distribution by service line')}
            </h3>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              {tr('Consolidación del costo de suscripciones asignadas de forma equitativa por unidad o por contrato a cada línea de producto o servicio en Ferova:', 'Consolidated cost of subscriptions assigned evenly per unit or per contract to each product or service line in Ferova:')}
            </p>
          </div>

          <div className="overflow-x-auto text-xs font-sans pt-2">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-500 font-mono uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">{tr('Línea de Servicio', 'Service line')}</th>
                  <th className="px-5 py-3 text-right">{tr('Sobrecarga Mensual Herramientas', 'Monthly tools overhead')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/40">
                {Array.from(distributedMap.entries()).map(([sId, weightCop]) => {
                  const srv = servicios.find(s => s.id === sId);
                  return (
                    <tr key={sId} className="hover:bg-white/[0.01]/70 transition">
                      <td className="px-5 py-3.5 font-medium text-slate-900">{srv?.nombre || sId}</td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-600">
                        {formatCop(weightCop)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
}
