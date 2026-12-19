import React, { useRef, useState } from 'react';
import { Servicio, Venta, Hora, Config } from '../types';
import { convertToCop } from '../lib/calculations';
import { semaforoMargen } from '../lib/engine/financialEngine';
import { Clock, Edit2, Download, Upload } from 'lucide-react';
import { useToast, errMsg } from './ui/toast';
import { InlineDeleteConfirm } from './ui/InlineDeleteConfirm';
import { downloadServiciosTemplate, parseServiciosCsv } from '../lib/csvImportExport';
import { useTr } from '../i18n/locale';

// Semáforo de 4 niveles del manual (Parte 4.5): <15% crítico, 15-29% bajo,
// 30-49% saludable, >=50% alto. "sin_ventas" es el estado sin datos, no un
// nivel de margen real.
// Variables del tema unificado: los estilos inline no pasan por el remap CSS
// de .ferova-light-theme, por eso se usan var(--...) y no hex directos.
const SEMAFORO_COLOR: Record<string, string> = {
  critico: 'var(--danger)',
  bajo: 'var(--warning)',
  saludable: 'var(--primary)',
  alto: 'var(--success)',
  sin_ventas: 'var(--muted)',
};
const SEMAFORO_LABEL: Record<string, [string, string]> = {
  critico: ['Crítico', 'Critical'],
  bajo: ['Bajo', 'Low'],
  saludable: ['Saludable', 'Healthy'],
  alto: ['Alto', 'High'],
  sin_ventas: ['Sin ventas', 'No sales'],
};

interface ServiciosAdminProps {
  servicios: Servicio[];
  ventas: Venta[];
  horas: Hora[];
  config: Config;
  onSaveServicios: (updated: Servicio[]) => Promise<void>;
  formatCop: (val: number) => string;
}

export default function ServiciosAdmin({
  servicios,
  ventas,
  horas,
  config,
  onSaveServicios,
  formatCop
}: ServiciosAdminProps) {
  const tr = useTr();
  const { success: toastOk, error: toastErr } = useToast();
  // Form State
  const [srvNombre, setSrvNombre] = useState('');
  const [srvId, setSrvId] = useState('');
  const [srvCostoUnitario, setSrvCostoUnitario] = useState(0);
  const [srvMargenPct, setSrvMargenPct] = useState(''); // vacío = sin margen propio, usa el margen mínimo por defecto
  const [srvPrecioHabitual, setSrvPrecioHabitual] = useState(''); // vacío = no informado
  const [srvPrecioHabitualMoneda, setSrvPrecioHabitualMoneda] = useState<'COP' | 'USD'>('COP');
  const [srvAplicaIva, setSrvAplicaIva] = useState(false);
  // Producto o servicio: el catálogo es el mismo (mismos campos), pero saberlo
  // permite que la pantalla de ventas filtre y hable el idioma del negocio.
  const [srvTipo, setSrvTipo] = useState<'producto' | 'servicio'>('servicio');
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [confirmDeleteSrvId, setConfirmDeleteSrvId] = useState<string | null>(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const handleCsvUpload = async (file: File) => {
    setUploadingCsv(true);
    try {
      const text = await file.text();
      const merged = parseServiciosCsv(text, servicios);
      await onSaveServicios(merged);
      {
        const added = merged.length - servicios.length >= 0 ? merged.length - servicios.length : 0;
        toastOk(tr(`Importados ${added} servicios nuevos (${merged.length} en total).`, `Imported ${added} new services (${merged.length} in total).`));
      };
    } catch (err: any) {
      toastErr(`${tr('Error importando el CSV', 'Error importing the CSV')}: ${errMsg(err)}`);
    } finally {
      setUploadingCsv(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const handleStartEdit = (s: Servicio) => {
    setEditingServiceId(s.id);
    setSrvId(s.id);
    setSrvNombre(s.nombre);
    setSrvCostoUnitario(s.costo_unitario);
    setSrvMargenPct(s.margen_objetivo != null ? String(Math.round(s.margen_objetivo * 100)) : '');
    setSrvPrecioHabitual(s.precio_habitual != null ? String(s.precio_habitual) : '');
    setSrvPrecioHabitualMoneda(s.precio_habitual_moneda || 'COP');
    setSrvAplicaIva(Boolean(s.aplica_iva));
    setSrvTipo(s.tipo === 'producto' ? 'producto' : 'servicio');
  };

  const handleCancelEdit = () => {
    setEditingServiceId(null);
    setSrvId('');
    setSrvNombre('');
    setSrvCostoUnitario(0);
    setSrvMargenPct('');
    setSrvPrecioHabitual('');
    setSrvPrecioHabitualMoneda('COP');
    setSrvAplicaIva(false);
  };

  const handleCreateServicio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvNombre.trim()) return;

    const margenObjetivo = srvMargenPct.trim() === '' ? null : Number(srvMargenPct) / 100;
    const precioHabitual = srvPrecioHabitual.trim() === '' ? null : Number(srvPrecioHabitual);

    if (editingServiceId) {
      // Mode Edit
      const updated = servicios.map(s => {
        if (s.id === editingServiceId) {
          return {
            ...s,
            nombre: srvNombre.trim(),
            tipo: srvTipo,
            costo_unitario: Number(srvCostoUnitario),
            margen_objetivo: margenObjetivo,
            precio_habitual: precioHabitual,
            precio_habitual_moneda: srvPrecioHabitualMoneda,
            aplica_iva: srvAplicaIva,
            descripcion: s.descripcion || `Línea de servicio general para ${srvNombre.trim()}`
          };
        }
        return s;
      });

      await onSaveServicios(updated);
      handleCancelEdit();
    } else {
      // Mode Create
      if (servicios.some(s => s.id.toLowerCase() === srvId.trim().toLowerCase())) {
        toastErr(tr('Ya existe un servicio configurado con este identificador.', 'A service with this identifier already exists.'));
        return;
      }

      const uniqueId = srvId.trim() || `srv_${Date.now().toString().slice(-4)}`;

      const newSrv: Servicio = {
        id: uniqueId,
        nombre: srvNombre.trim(),
        tipo: srvTipo,
        costo_unitario: Number(srvCostoUnitario),
        margen_objetivo: margenObjetivo,
        precio_habitual: precioHabitual,
        precio_habitual_moneda: srvPrecioHabitualMoneda,
        aplica_iva: srvAplicaIva,
        descripcion: `Línea de servicio general para ${srvNombre.trim()}`
      };

      const updated = [...servicios, newSrv];
      await onSaveServicios(updated);

      // Reset Form
      setSrvNombre('');
      setSrvId('');
      setSrvCostoUnitario(0);
      setSrvMargenPct('');
      setSrvPrecioHabitual('');
      setSrvPrecioHabitualMoneda('COP');
      setSrvAplicaIva(false);
    }
  };

  const handleDeleteServicio = async (id: string) => {
    const updated = servicios.filter(s => s.id !== id);
    await onSaveServicios(updated);
    if (editingServiceId === id) {
      handleCancelEdit();
    }
    setConfirmDeleteSrvId(null);
  };

  // Derive total physical sales and hours for each service
  const getServiceStats = (service: Servicio) => {
    // Sales Revenue in COP
    const srvSales = ventas.filter(v => v.servicio_id === service.id);
    const totalQty = srvSales.reduce((sum, v) => sum + v.cantidad, 0);
    const srvRevenueCop = srvSales.reduce((sum, v) => {
      return sum + convertToCop(v.precio_venta_unitario * v.cantidad, v.moneda, config.trm);
    }, 0);

    // Cost of goods sold (COGS): costo directo pactado en cada venta.
    const srvCogsCop = srvSales.reduce((sum, v) => sum + (v.costo_unitario * v.cantidad), 0);

    // Total hours logged to this service.
    const totalHrs = horas
      .filter(h => h.servicio_id === service.id)
      .reduce((sum, h) => sum + h.horas, 0);

    // Costo del TIEMPO real dedicado (mano de obra interna): horas × costo/hora.
    // Antes se ignoraba: un servicio podía verse rentable en COGS pero perder
    // plata al contar las horas. Ahora el margen y el semáforo SÍ lo incluyen.
    const costoInternoPorHora = config.salario_propuesto / (config.horas_objetivo_mes || 160);
    const srvCostTimeCop = totalHrs * costoInternoPorHora;

    // Margen REAL = ingresos − costo directo − costo del tiempo dedicado.
    const srvMarginCop = srvRevenueCop - srvCogsCop - srvCostTimeCop;
    const marginPct = srvRevenueCop > 0 ? (srvMarginCop / srvRevenueCop) * 100 : 0;

    return {
      totalQty,
      srvRevenueCop,
      srvCogsCop,
      srvCostTimeCop,
      srvMarginCop,
      marginPct,
      // Motor centralizado (Parte 4.5): semáforo de 4 niveles sobre el margen REAL.
      semaforo: srvRevenueCop > 0 ? semaforoMargen(marginPct / 100) : null,
      totalHrs,
      // A sale stores the direct cost agreed at the moment it was recorded.
      // Its weighted average is the actual unit cost and is never rewritten by
      // later catalogue changes; before any sale, show the configured estimate.
      unitDirectCost: totalQty > 0 ? srvCogsCop / totalQty : service.costo_unitario,
    };
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">

      {/* Header */}
      <div className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-medium text-blue-600">{tr('Portafolio de Líneas de Servicio', 'Service line portfolio')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">{tr('Configuración de precios de referencia, costos directos y rentabilidades por servicio', 'Reference prices, direct costs and profitability per service')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={downloadServiciosTemplate} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> {tr('Plantilla CSV', 'CSV template')}
          </button>
          <button type="button" onClick={() => csvInputRef.current?.click()} disabled={uploadingCsv} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            <Upload className="w-3.5 h-3.5" /> {uploadingCsv ? tr('Subiendo...', 'Uploading...') : tr('Subir CSV', 'Upload CSV')}
          </button>
          <input ref={csvInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleCsvUpload(f); }} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Registration & Edit Form */}
        <form onSubmit={handleCreateServicio} className="lg:col-span-4 bg-white border border-slate-200 pb-6 rounded-lg overflow-hidden space-y-4">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
              {editingServiceId ? tr('Editar Línea de Servicio', 'Edit service line') : tr('Nuevo Catálogo de Servicio', 'New service catalog entry')}
            </h3>
          </div>

          <div className="px-5 space-y-4 text-xs font-sans">
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Identificador Corto', 'Short identifier')}</label>
              <input 
                type="text"
                placeholder={tr('Ej: SERV_SEO o DES_WEB', 'E.g. SERV_SEO or WEB_DEV')}
                value={srvId}
                onChange={(e) => setSrvId(e.target.value)}
                required
                disabled={!!editingServiceId}
                className={`w-full font-mono border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300 ${
                  editingServiceId 
                    ? 'bg-neutral-900 border-slate-200/50 text-neutral-500 cursor-not-allowed opacity-70' 
                    : 'bg-slate-50 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Nombre Comercial de Línea', 'Line business name')}</label>
              <input 
                type="text"
                placeholder={tr('Ej: Posicionamiento GEO & SEO', 'E.g. GEO & SEO positioning')}
                value={srvNombre}
                onChange={(e) => setSrvNombre(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
              {/* Producto o servicio: mismos campos, pero al vender se filtra
                  por esto y el formulario deja de llamar "servicio" a un
                  producto. */}
              <div className="mt-2 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {([['servicio', tr('Servicio', 'Service')], ['producto', tr('Producto', 'Product')]] as const).map(([valor, etiqueta]) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setSrvTipo(valor)}
                    aria-pressed={srvTipo === valor}
                    className={`rounded px-3 py-1 text-[11px] font-semibold transition ${srvTipo === valor ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Costo Unitario Directo (COP)', 'Direct unit cost (COP)')}</label>
              <input 
                type="number"
                min="0"
                placeholder={tr('Ej: 300000', 'E.g. 300000')}
                value={srvCostoUnitario}
                onChange={(e) => setSrvCostoUnitario(Number(e.target.value))}
                required
                className="w-full bg-slate-50 text-slate-900 font-mono border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
              <p className="text-[10px] text-slate-400 mt-1">{tr('Costo de entrega de un desarrollador externo o aprovisionamiento técnico.', 'Delivery cost of an external developer or technical provisioning.')}</p>
            </div>

            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Margen objetivo (%) — opcional', 'Target margin (%) — optional')}</label>
              <input
                type="number"
                min="0"
                max="99"
                placeholder={tr('Ej: 40', 'E.g. 40')}
                value={srvMargenPct}
                onChange={(e) => setSrvMargenPct(e.target.value)}
                className="w-full bg-slate-50 text-slate-900 font-mono border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
              <p className="text-[10px] text-slate-400 mt-1">{tr('Define el precio ideal sugerido en Equilibrio por Servicio. Cada servicio puede tener su propio %; si lo dejas vacío, se usa el margen mínimo de tu configuración.', 'Sets the suggested ideal price in Break-even by service. Each service can have its own %; if you leave it empty, the minimum margin from your settings is used.')}</p>
            </div>

            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Precio de venta de referencia — opcional', 'Reference sale price — optional')}</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder={tr('Ej: 950000', 'E.g. 950000')}
                  value={srvPrecioHabitual}
                  onChange={(e) => setSrvPrecioHabitual(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-50 text-slate-900 font-mono border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
                />
                <select
                  value={srvPrecioHabitualMoneda}
                  onChange={(e) => setSrvPrecioHabitualMoneda(e.target.value as 'COP' | 'USD')}
                  className="w-20 shrink-0 bg-slate-50 text-slate-900 font-mono border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
                >
                  <option value="COP">COP</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{tr('Lo que cobrás hoy por esta línea. Equilibrio por Servicio lo compara contra el precio ideal (costo + margen) y te dice si deberías subirlo o bajarlo.', 'What you charge today for this line. Break-even by service compares it with the ideal price (cost + margin) and tells you whether to raise or lower it.')}</p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <input type="checkbox" checked={srvAplicaIva} onChange={(e) => setSrvAplicaIva(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600" />
              <span><span className="block font-semibold">{tr('Este servicio cobra IVA', 'This service charges VAT (IVA)')}</span><span className="mt-0.5 block text-[10px] text-slate-500">{tr('El precio de referencia se considera antes de IVA; al facturar se mostrará el valor del impuesto por separado.', 'The reference price is considered before VAT (IVA); when invoicing, the tax amount will be shown separately.')}</span></span>
            </label>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-black font-semibold font-display py-3 rounded transition cursor-pointer"
            >
              {editingServiceId ? tr('Guardar Cambios', 'Save changes') : tr('Registrar Línea', 'Save line')}
            </button>

            {editingServiceId && (
              <button 
                type="button"
                onClick={handleCancelEdit}
                className="w-full bg-transparent border border-slate-200 hover:bg-white/[0.02] text-slate-500 hover:text-slate-900 font-semibold font-display py-2.5 rounded transition cursor-pointer text-xs"
              >
                {tr('Cancelar Edición', 'Cancel editing')}
              </button>
            )}
          </div>
        </form>

        {/* Directory Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
              {tr('Estructura Corporativa de Servicios', 'Corporate service structure')} ({servicios.length})
            </h3>
          </div>

          <div className="overflow-x-auto text-xs font-sans">
            <table className="w-full text-left">
              <thead className="bg-slate-100 text-slate-500 font-mono uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">{tr('ID Servicio', 'Service ID')}</th>
                  <th className="px-5 py-3">{tr('Nombre Comercial', 'Business name')}</th>
                  <th className="px-5 py-3 font-mono text-right">{tr('Costo Unitario Directo', 'Direct unit cost')}</th>
                  <th className="px-5 py-3 font-mono text-right">{tr('Venta Acumulada Periodo', 'Cumulative sales (period)')}</th>
                  <th className="px-5 py-3 font-mono text-right">{tr('Horas de dedicación', 'Hours spent')}</th>
                  <th className="px-5 py-3 font-mono text-right">{tr('Margen Bruto (%)', 'Gross margin (%)')}</th>
                  <th className="px-5 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/40">
                {servicios.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-400 font-mono">
                      {tr('No hay servicios configurados.', 'No services configured.')}
                    </td>
                  </tr>
                ) : (
                  servicios.map(s => {
                    const stats = getServiceStats(s);
                    const isServiceEditing = editingServiceId === s.id;
                    return (
                      <tr key={s.id} className={`hover:bg-white/[0.01]/70 transition ${isServiceEditing ? 'bg-blue-600/5 border-l-2 border-blue-300' : ''}`}>
                        <td className="px-5 py-4 font-mono text-slate-500">{s.id}</td>
                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {s.nombre}
                          <span className="block text-[9px] font-normal text-slate-400">
                            {tr('Margen objetivo', 'Target margin')}: {s.margen_objetivo != null ? `${Math.round(s.margen_objetivo * 100)}%` : `${Math.round((config.margen_minimo ?? 0.30) * 100)}% ${tr('(mínimo por defecto)', '(default minimum)')}`}
                          </span>
                          {s.precio_habitual != null && (
                            <span className="block text-[9px] font-normal text-slate-400">
                              {tr('Vende a', 'Sells at')}: {s.precio_habitual_moneda === 'USD' ? `US$${s.precio_habitual.toLocaleString('en-US')}` : formatCop(s.precio_habitual)}
                              {/* Con IVA activo el precio de lista es antes de impuesto: mostramos también el total a facturar. */}
                              {s.aplica_iva && s.precio_habitual_moneda !== 'USD' && ` · ${tr('con IVA', 'with VAT (IVA)')} ${formatCop(Math.round(s.precio_habitual * (1 + (config.tarifa_iva ?? 0))))}`}
                            </span>
                          )}
                          <span className={`mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${s.aplica_iva ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{s.aplica_iva ? `${tr('IVA', 'VAT (IVA)')} ${Math.round(config.tarifa_iva * 100)}%` : tr('Sin IVA', 'No VAT (IVA)')}</span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-slate-900">
                          {formatCop(stats.unitDirectCost)}
                          <span className="block text-[9px] text-slate-400">{stats.totalQty > 0 ? tr('real según ventas', 'actual from sales') : tr('estimado configurado', 'configured estimate')}</span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-bold text-blue-600">
                          {formatCop(stats.srvRevenueCop)}
                          <span className="text-[9px] text-slate-400 block font-mono">({stats.totalQty} {tr('uds vendidas', 'units sold')})</span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-slate-500">
                          {stats.totalHrs > 0 ? (
                            <span className="text-slate-900 font-medium flex items-center justify-end gap-1">
                              <Clock className="w-3.5 h-3.5 text-blue-600" /> {stats.totalHrs.toFixed(1)} {tr('hs', 'hrs')}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">-</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-bold" style={{ color: SEMAFORO_COLOR[stats.semaforo || 'sin_ventas'] }}>
                          {stats.srvRevenueCop > 0 ? `${stats.marginPct.toFixed(0)}%` : tr('Sin ventas', 'No sales')}
                          {stats.srvRevenueCop > 0 && (
                            <span className="block text-[9px] font-normal text-slate-400">
                              {formatCop(stats.srvMarginCop)} · {tr(...SEMAFORO_LABEL[stats.semaforo || 'sin_ventas'])}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => handleStartEdit(s)}
                              title={tr('Editar servicio', 'Edit service')}
                              className="bg-white/40 text-blue-600 hover:text-slate-900 p-1.5 transition rounded-lg hover:bg-blue-600/10 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <InlineDeleteConfirm
                              confirming={confirmDeleteSrvId === s.id}
                              onRequestConfirm={() => setConfirmDeleteSrvId(s.id)}
                              onConfirm={() => handleDeleteServicio(s.id)}
                              onCancel={() => setConfirmDeleteSrvId(null)}
                              requestTitle={tr('Eliminar servicio', 'Delete service')}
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

      </div>

    </div>
  );
}
