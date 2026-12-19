import { todayLocal } from '../lib/localDate';
import React, { useState, useEffect } from 'react';
import { PagoEgreso, Config } from '../types';
import { listAccounts, type FinanceAccount } from '../lib/accountsService';
import {
  Coins,
  Trash2,
  Search,
  Filter,
  Check,
  ArrowDownCircle,
  TrendingDown,
  Paperclip,
  Edit2,
  X,
} from 'lucide-react';
import ComprobanteUpload from './ComprobanteUpload';
import { useToast, errMsg } from './ui/toast';
import { usePersistentState, clearDraftNamespace } from '../lib/usePersistentState';
import { inPeriod, type Period } from '../lib/period';
import { useTr } from '../i18n/locale';

interface PagosEgresosAdminProps {
  pagosEgresos: PagoEgreso[];
  config: Config;
  onSavePagosEgresos: (updated: PagoEgreso[]) => Promise<void>;
  /** Periodo de la cabecera. Recorta lo que se lista, no lo que se guarda. */
  period: Period;
  userId?: string;
}

export default function PagosEgresosAdmin({ pagosEgresos = [], config, onSavePagosEgresos, userId, period }: PagosEgresosAdminProps) {
  const tr = useTr();
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  useEffect(() => { if (userId) void listAccounts(userId).then(setAccounts).catch(() => setAccounts([])); }, [userId]);
  const { error: toastErr, confirm: askConfirm } = useToast();
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  // Borrador persistente (N1: no perder lo escrito al cambiar de pestaña).
  const [editingId, setEditingId] = usePersistentState<string | null>('pagosEgresos.editingId', null);

  // Form state
  const [fecha, setFecha] = usePersistentState('pagosEgresos.fecha', todayLocal());
  const [concepto, setConcepto] = usePersistentState('pagosEgresos.concepto', '');
  const [categoria, setCategoria] = usePersistentState<'Herramientas' | 'Salarios' | 'Contratistas' | 'MateriaPrima' | 'Empaques' | 'Administrativo' | 'Otros'>('pagosEgresos.categoria', 'Salarios');
  const [monto, setMonto] = usePersistentState<number | ''>('pagosEgresos.monto', '');
  const [moneda, setMoneda] = usePersistentState<'COP' | 'USD'>('pagosEgresos.moneda', 'COP');
  const [metodoPago, setMetodoPago] = usePersistentState('pagosEgresos.metodoPago', 'Bancolombia');
  const [notas, setNotas] = usePersistentState('pagosEgresos.notas', '');
  const [iva, setIva] = usePersistentState<number | ''>('pagosEgresos.iva', '');
  const [retencion, setRetencion] = usePersistentState<number | ''>('pagosEgresos.retencion', '');
  const [accountId, setAccountId] = usePersistentState('pagosEgresos.accountId', '');
  const [comprobanteUrl, setComprobanteUrl] = usePersistentState<string | undefined>('pagosEgresos.comprobanteUrl', undefined);
  const [comprobanteNombre, setComprobanteNombre] = usePersistentState<string | undefined>('pagosEgresos.comprobanteNombre', undefined);

  const resetForm = () => {
    setEditingId(null);
    setFecha(todayLocal());
    setConcepto('');
    setCategoria('Salarios');
    setMonto('');
    setMoneda('COP');
    setMetodoPago('Bancolombia');
    setNotas('');
    setIva('');
    setRetencion('');
    setAccountId('');
    setComprobanteUrl(undefined);
    setComprobanteNombre(undefined);
    clearDraftNamespace('pagosEgresos.');
  };

  // Filters state
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('all');

  // Format helper functions
  const formatCop = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(val);
  };

  const formatUsd = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(val);
  };

  const handleAddPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concepto.trim() || !monto || Number(monto) <= 0) {
      toastErr(tr('Por favor, indica un concepto de pago y un monto mayor que cero.', 'Please enter a payment concept and an amount greater than zero.'));
      return;
    }

    setSaving(true);
    setSuccessMsg('');

    const newPago: PagoEgreso = {
      id: editingId || `p_${Date.now().toString().slice(-6)}`,
      fecha,
      concepto: concepto.trim(),
      categoria,
      monto: Number(monto),
      moneda,
      metodo_pago: metodoPago,
      notas: notas.trim() || undefined,
      iva: iva === '' ? 0 : Number(iva),
      retencion: retencion === '' ? 0 : Number(retencion),
      account_id: accountId || null,
      comprobante_url: comprobanteUrl,
      comprobante_nombre: comprobanteNombre,
    };

    const updated = editingId
      ? pagosEgresos.map((p) => p.id === editingId ? newPago : p)
      : [newPago, ...pagosEgresos];

    try {
      await onSavePagosEgresos(updated);
      setSuccessMsg(editingId ? tr('Pago actualizado con éxito.', 'Payment updated successfully.') : tr('¡Pago registrado con éxito y sincronizado con Sheets!', 'Payment recorded successfully and synced with Sheets!'));
      resetForm();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      toastErr(`${tr('Error al registrar pago', 'Error recording payment')}: ${errMsg(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEditPago = (pago: PagoEgreso) => {
    setEditingId(pago.id);
    setFecha(pago.fecha);
    setConcepto(pago.concepto);
    setCategoria(pago.categoria);
    setMonto(pago.monto);
    setMoneda(pago.moneda);
    setMetodoPago(pago.metodo_pago);
    setNotas(pago.notas || '');
    setIva(pago.iva ?? '');
    setRetencion(pago.retencion ?? '');
    setAccountId(pago.account_id || '');
    setComprobanteUrl(pago.comprobante_url);
    setComprobanteNombre(pago.comprobante_nombre);
  };

  const handleDeletePago = async (id: string) => {
    if (!(await askConfirm({ description: tr('¿Estás seguro de que deseas eliminar este registro de pago?', 'Are you sure you want to delete this payment record?'), destructive: true, confirmText: tr('Sí, continuar', 'Yes, continue') }))) return;
    setSaving(true);
    setSuccessMsg('');
    const updated = pagosEgresos.filter(p => p.id !== id);
    try {
      await onSavePagosEgresos(updated);
      setSuccessMsg(tr('Registro de pago eliminado con éxito.', 'Payment record deleted successfully.'));
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      toastErr(`${tr('Error al eliminar', 'Error deleting')}: ${errMsg(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const CAT_LABEL: Record<string, [string, string]> = {
    Herramientas: ['SaaS / Herramientas', 'SaaS / Tools'],
    Salarios: ['Salarios / Socios', 'Salaries / Partners'],
    Contratistas: ['Contratistas Externos', 'External contractors'],
    MateriaPrima: ['Materia prima e insumos', 'Raw materials and supplies'],
    Empaques: ['Empaques y logística', 'Packaging and logistics'],
    Administrativo: ['Costos Oficina', 'Office costs'],
    Otros: ['Gastos Varios / Otros', 'Miscellaneous / Other'],
  };
  const catOptions = Object.keys(CAT_LABEL).map((k) => <option key={k} value={k}>{tr(CAT_LABEL[k][0], CAT_LABEL[k][1])}</option>);

  // Filter payments
  // Igual que en Ventas: el periodo recorta lo que se LISTA. La lista completa
  // es la que se manda a guardar, y filtrarla en origen borraría de la base los
  // egresos de otros meses.
  const filteredPagos = pagosEgresos.filter(p => {
    if (!inPeriod(p.fecha, period)) return false;
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      p.concepto.toLowerCase().includes(term) || 
      (p.notas && p.notas.toLowerCase().includes(term)) ||
      p.metodo_pago.toLowerCase().includes(term);
    
    const matchesCategory = categoryFilter === 'all' || p.categoria === categoryFilter;
    const matchesCurrency = currencyFilter === 'all' || p.moneda === currencyFilter;

    return matchesSearch && matchesCategory && matchesCurrency;
  });

  // Calculate totals
  const totalPagadoCop = filteredPagos
    .filter(p => p.moneda === 'COP')
    .reduce((r, p) => r + p.monto, 0);

  const totalPagadoUsd = filteredPagos
    .filter(p => p.moneda === 'USD')
    .reduce((r, p) => r + p.monto, 0);

  // Convert USD to COP using TRM for cumulative total
  const trmValue = config.trm || 4000;
  const totalEgresoConsolidadoCop = totalPagadoCop + (totalPagadoUsd * trmValue);

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-display font-medium text-blue-700 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-blue-700" /> {tr('Registro de Prácticas de Egreso (Pagos Efectuados)', 'Expense log (payments made)')}
          </h2>
          <p className="text-xs text-slate-500 font-mono mt-1">
            {tr('Lleva el control cronológico de los desembolsos reales de heramientas (SaaS), nómina/salarios de socios, pagos a contratistas externos y costos administrativos.', 'Keep a chronological record of actual disbursements for tools (SaaS), partner payroll/salaries, external contractor payments and administrative costs.')}
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 p-4 rounded-lg flex items-center gap-2 font-mono">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Aggregate metrics bento widget cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{tr('Egresos en Pesos (COP)', 'Expenses in pesos (COP)')}</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono text-blue-700 font-bold">
              {formatCop(totalPagadoCop)}
            </span>
            <span className="text-[10px] font-mono text-slate-500">{tr('reales', 'actual')}</span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-2 block">{tr('Suma de pagos efectuados en COP.', 'Total of payments made in COP.')}</span>
        </div>

        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{tr('Egresos en Dólares (USD)', 'Expenses in dollars (USD)')}</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono text-blue-700 font-bold">
              {formatUsd(totalPagadoUsd)}
            </span>
            <span className="text-[10px] font-mono text-slate-500">{tr('moneda extranjera', 'foreign currency')}</span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-2 block">{tr('Suma de pagos de herramientas (SaaS) y proveedores.', 'Total of payments for tools (SaaS) and suppliers.')}</span>
        </div>

        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">{tr('Egreso Consolidado (COP)', 'Consolidated expenses (COP)')}</span>
            <span className="text-[9px] font-mono text-blue-700 bg-blue-600/10 px-1.5 py-0.2 rounded">TRM: {formatCop(trmValue)}</span>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono text-rose-600 font-bold">
              {formatCop(totalEgresoConsolidadoCop)}
            </span>
            <span className="text-[10px] font-mono text-slate-500">{tr('total', 'total')}</span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-2 block">{tr('Egreso global unificado a tasa TRM del mes.', 'Overall expenses unified at the month\'s TRM (exchange rate).')}</span>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Form to Log payment */}
        <div className="lg:col-span-4 bg-slate-50 border border-slate-200 p-5 rounded-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <ArrowDownCircle className="w-4h-4 text-blue-700" />
            <span className="text-xs font-mono uppercase tracking-widest text-slate-500 font-bold">{editingId ? tr('Editar Desembolso', 'Edit disbursement') : tr('Registrar Desembolso', 'Record disbursement')}</span>
          </div>

          <form onSubmit={handleAddPago} className="space-y-4 text-xs">
            
            {/* Concepto */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Concepto / Detalle del Pago', 'Payment concept / details')}</label>
              <input 
                type="text"
                required
                placeholder={tr('Ej. Liquidación Juan C. (SEO Copywriter)', 'E.g. Final settlement Juan C. (SEO copywriter)')}
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                className="w-full bg-white/50 text-white border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Fecha */}
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Fecha de Pago', 'Payment date')}</label>
                <input 
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="w-full bg-white/50 text-slate-900 border border-slate-200 p-2 rounded focus:outline-none"
                />
              </div>

              {/* Categoria */}
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Tipo / Categoría', 'Type / Category')}</label>
                <select 
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as any)}
                  className="w-full bg-white text-white border border-slate-200 p-2 rounded focus:outline-none font-medium"
                >
                  {catOptions}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Monto */}
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Monto Pagado', 'Amount paid')}</label>
                <input 
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-white/50 text-emerald-600 border border-slate-200 p-2 rounded font-mono focus:outline-none font-semibold text-xs"
                />
              </div>

              {/* Moneda */}
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Divisa', 'Currency')}</label>
                <div className="grid grid-cols-2 gap-1 bg-white/40 p-1 rounded border border-slate-200">
                  <button 
                    type="button" 
                    onClick={() => setMoneda('COP')}
                    className={`p-1 text-[10px] font-mono rounded font-bold transition cursor-pointer ${moneda === 'COP' ? 'bg-blue-600 text-black' : 'text-slate-500 hover:text-white'}`}
                  >
                    COP
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setMoneda('USD')}
                    className={`p-1 text-[10px] font-mono rounded font-bold transition cursor-pointer ${moneda === 'USD' ? 'bg-blue-600 text-black' : 'text-slate-500 hover:text-white'}`}
                  >
                    USD
                  </button>
                </div>
              </div>
            </div>

            {/* Cuenta de la que sale el dinero */}
            {accounts.length > 0 && (
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Cuenta (de dónde sale)', 'Account (where it comes from)')}</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full bg-white/50 text-white border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
                >
                  <option value="">{tr('— Sin cuenta —', '— No account —')}</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </div>
            )}

            {/* Metodo de Pago */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Método de Pago / Origen', 'Payment method / Source')}</label>
              <input
                type="text"
                placeholder={tr('Ej. Transferencia Bancolombia, Tarjeta de Crédito, Efectivo, Pyg', 'E.g. Bancolombia transfer, credit card, cash, Pyg')}
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value)}
                className="w-full bg-white/50 text-white border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
            </div>

            {/* IVA y Retención (opcional) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('IVA pagado (descontable)', 'VAT (IVA) paid (deductible)')}</label>
                <input
                  type="number" min="0" step="any" placeholder="0"
                  value={iva}
                  onChange={(e) => setIva(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-white/50 text-white border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Retención practicada', 'Withholding tax applied (retención)')}</label>
                <input
                  type="number" min="0" step="any" placeholder="0"
                  value={retencion}
                  onChange={(e) => setRetencion(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-white/50 text-white border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
                />
              </div>
            </div>

            {/* Notas opcionales */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Notas / Comprobante (Opcional)', 'Notes / Receipt (optional)')}</label>
              <textarea 
                rows={2}
                placeholder={tr('Nro. Factura, cuenta de cobro, link a comprobante drive...', 'Invoice no., billing statement, link to receipt in Drive...')}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full bg-white/50 text-white border border-slate-200 p-2 rounded focus:outline-none placeholder-blue-400/20 font-sans text-xs"
              />
            </div>

            {/* Comprobante del pago recibido, subido al Drive del propio usuario */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[9px]">{tr('Comprobante de pago (Opcional)', 'Payment receipt (optional)')}</label>
              <ComprobanteUpload
                currentUrl={comprobanteUrl}
                currentNombre={comprobanteNombre}
                onUploaded={(url, nombre) => { setComprobanteUrl(url); setComprobanteNombre(nombre); }}
                label={tr('Adjuntar comprobante', 'Attach receipt')}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 text-black font-semibold font-mono tracking-wide py-2.5 rounded transition font-bold cursor-pointer"
            >
              {saving ? tr('Guardando...', 'Saving...') : editingId ? tr('Guardar Cambios', 'Save changes') : tr('Registrar Pago de Egreso', 'Record expense payment')}
            </button>
            {editingId && <button type="button" onClick={resetForm} className="w-full border border-slate-200 text-slate-500 hover:text-white font-mono py-2 rounded transition inline-flex items-center justify-center gap-2"><X className="w-3.5 h-3.5" /> {tr('Cancelar edición', 'Cancel editing')}</button>}

          </form>
        </div>

        {/* Right Column: Payments Log */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* Filters Bar */}
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
            
            {/* Search input */}
            <div className="relative w-full md:w-60">
              <input 
                type="text"
                placeholder={tr('Buscar pagos por concepto...', 'Search payments by concept...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white/65 text-slate-900 border border-slate-200 pl-8.5 pr-3 py-1.5 rounded focus:outline-none focus:border-blue-300 text-xs"
              />
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto md:justify-end">
              
              {/* Category Filter */}
              <div className="flex items-center gap-1.5 bg-white/50 px-2 py-1 rounded border border-slate-200">
                <Filter className="w-3 h-3 text-blue-700" />
                <select 
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-transparent text-white focus:outline-none text-[11px] font-mono cursor-pointer"
                >
                  <option value="all">{tr('Categoría (Todas)', 'Category (All)')}</option>
                  {catOptions}
                </select>
              </div>

              {/* Currency Filter */}
              <div className="flex items-center gap-1.5 bg-white/50 px-2 py-1 rounded border border-slate-200">
                <Coins className="w-3 h-3 text-blue-700" />
                <select 
                  value={currencyFilter}
                  onChange={(e) => setCurrencyFilter(e.target.value)}
                  className="bg-transparent text-white focus:outline-none text-[11px] font-mono cursor-pointer"
                >
                  <option value="all">{tr('Divisa (Todas)', 'Currency (All)')}</option>
                  <option value="COP">COP ($)</option>
                  <option value="USD">USD (US$)</option>
                </select>
              </div>

            </div>

          </div>

          {/* Table list */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-white/[0.02] border-b border-slate-200 px-4 py-3 text-xs font-mono font-bold tracking-wider text-slate-500 flex justify-between items-center">
              <span>{tr('Registro Cronológico de Salidas', 'Chronological log of outflows')}</span>
              <span className="text-[10px] text-slate-500 font-semibold">{filteredPagos.length} {tr('registros', 'records')}</span>
            </div>

            <div className="overflow-x-auto">
              {filteredPagos.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 font-mono italic">
                  {tr('No se encontraron registros de egresos con los parámetros de búsqueda indicados.', 'No expense records found with the given search parameters.')}
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-white/[0.01] border-b border-slate-200 text-slate-500 font-mono text-[10px]">
                      <th className="p-3 pl-4">{tr('Fecha', 'Date')}</th>
                      <th className="p-3">{tr('Detalle & Concepto', 'Details & Concept')}</th>
                      <th className="p-3">{tr('Categoría', 'Category')}</th>
                      <th className="p-3">{tr('Monto de Salida', 'Outflow amount')}</th>
                      <th className="p-3">{tr('Medio Pago', 'Payment method')}</th>
                      <th className="p-3 text-right pr-4">{tr('Acción', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/45">
                    {filteredPagos.map((p) => {
                      const isHighGasto = p.moneda === 'COP' ? p.monto >= 2000000 : p.monto >= 500;
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.01] transition-colors">
                          <td className="p-3 pl-4 font-mono select-all text-slate-500">
                            {p.fecha}
                          </td>
                          <td className="p-3 max-w-[200px]">
                            <span className="font-semibold text-slate-900 leading-snug inline-flex items-center gap-1.5">
                              {p.concepto}
                              {p.comprobante_url && (
                                <a href={p.comprobante_url} target="_blank" rel="noreferrer" aria-label={`${tr('Ver comprobante de', 'View receipt for')} ${p.concepto}`} title={p.comprobante_nombre || tr('Ver comprobante', 'View receipt')} className="text-blue-400 hover:text-blue-300">
                                  <Paperclip className="w-3 h-3" />
                                </a>
                              )}
                            </span>
                            {p.notas && (
                              <span className="block text-[10px] text-slate-500 leading-tight pt-0.5">{p.notas}</span>
                            )}
                          </td>
                          <td className="p-3 font-mono">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                              p.categoria === 'Salarios'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : p.categoria === 'Herramientas'
                                ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                : p.categoria === 'Contratistas'
                                ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                                : p.categoria === 'Administrativo'
                                ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                                : 'bg-neutral-500/10 text-neutral-400 border border-neutral-500/20'
                            }`}>
                              {p.categoria === 'MateriaPrima' ? tr('Materia prima', 'Raw materials') : CAT_LABEL[p.categoria] ? tr(CAT_LABEL[p.categoria][0], CAT_LABEL[p.categoria][1]) : p.categoria}
                            </span>
                          </td>
                          <td className="p-3 font-semibold font-mono">
                            <span className={isHighGasto ? 'text-rose-600' : 'text-emerald-600'}>
                              {p.moneda === 'USD' ? formatUsd(p.monto) : formatCop(p.monto)}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-[11px] text-slate-500">
                            {p.metodo_pago}
                          </td>
                          <td className="p-3 text-right pr-4">
                            {/* Los egresos que genera pagar una deuda o una
                                cuenta por pagar se editan desde donde nacieron.
                                Dejar los botones aquí engañaría: al guardar,
                                esta pantalla sólo gobierna lo escrito a mano, y
                                la fila borrada reaparecería al recargar. */}
                            {(p.origen ?? 'manual') !== 'manual' ? (
                              <span
                                className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[9px] uppercase text-slate-500"
                                title={p.origen === 'deuda'
                                  ? tr('Generado al registrar el pago de una deuda. Se edita en Deudas.', 'Generated when recording a debt payment. Edit it in Debts.')
                                  : tr('Generado al pagar una cuenta por pagar. Se edita en Cuentas por pagar.', 'Generated when paying an account payable. Edit it in Accounts payable.')}
                              >
                                {p.origen === 'deuda' ? tr('Desde deuda', 'From debt') : tr('Desde cuenta por pagar', 'From account payable')}
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleEditPago(p)}
                                  className="text-slate-500 hover:text-blue-700 p-1.5 transition rounded hover:bg-blue-600/5 inline-flex cursor-pointer"
                                  title={tr('Editar este pago de egreso', 'Edit this expense payment')}
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePago(p.id)}
                                  className="text-slate-500 hover:text-rose-600 p-1.5 transition rounded hover:bg-rose-600/5 inline-flex cursor-pointer"
                                  title={tr('Eliminar este pago de egreso', 'Delete this expense payment')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
