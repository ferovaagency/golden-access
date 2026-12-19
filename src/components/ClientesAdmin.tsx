import React, { useRef, useState } from 'react';
import { Cliente, Venta, Hora, Config } from '../types';
import { Search, Download, Upload } from 'lucide-react';
import { useToast, errMsg } from './ui/toast';
import { InlineDeleteConfirm } from './ui/InlineDeleteConfirm';
import { downloadClientesTemplate, parseClientesCsv } from '../lib/csvImportExport';
import { usePersistentState, clearDraftNamespace } from '../lib/usePersistentState';
import { convertToCop } from '../lib/calculations';
import { useTr } from '../i18n/locale';

interface ClientesAdminProps {
  clientes: Cliente[];
  ventas: Venta[];
  horas: Hora[];
  config: Config;
  onSaveClientes: (updated: Cliente[]) => Promise<void>;
  formatCop: (val: number) => string;
  formatUsd: (val: number) => string;
}

const COUNTRIES = [
  { code: 'CO', name: 'Colombia', nameEn: 'Colombia', flag: '🇨🇴', currency: 'COP' },
  { code: 'PE', name: 'Perú', nameEn: 'Peru', flag: '🇵🇪', currency: 'USD' },
  { code: 'ES', name: 'España', nameEn: 'Spain', flag: '🇪🇸', currency: 'USD' },
  { code: 'US', name: 'Estados Unidos', nameEn: 'United States', flag: '🇺🇸', currency: 'USD' },
  { code: 'BR', name: 'Brasil', nameEn: 'Brazil', flag: '🇧🇷', currency: 'USD' },
];

export default function ClientesAdmin({ 
  clientes, 
  ventas, 
  horas, 
  config, 
  onSaveClientes, 
  formatCop, 
  formatUsd 
}: ClientesAdminProps) {
  const tr = useTr();
  const { success: toastOk, error: toastErr } = useToast();
  // Form State
  // Borrador persistente (N1: no perder lo escrito al cambiar de pestaña).
  const [nombre, setNombre] = usePersistentState('clientes.nombre', '');
  const [id, setId] = usePersistentState('clientes.id', '');
  const [pais, setPais] = usePersistentState('clientes.pais', 'CO');
  const [declarante, setDeclarante] = usePersistentState('clientes.declarante', true);
  const [activo, setActivo] = usePersistentState('clientes.activo', true);
  const [notas, setNotas] = usePersistentState('clientes.notas', '');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteCliId, setConfirmDeleteCliId] = useState<string | null>(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const handleCsvUpload = async (file: File) => {
    setUploadingCsv(true);
    try {
      const text = await file.text();
      const merged = parseClientesCsv(text, clientes);
      await onSaveClientes(merged);
      {
        const added = merged.length - clientes.length >= 0 ? merged.length - clientes.length : 0;
        toastOk(tr(`Importados ${added} clientes nuevos (${merged.length} en total).`, `Imported ${added} new clients (${merged.length} in total).`));
      };
    } catch (err: any) {
      toastErr(`${tr('Error importando el CSV', 'Error importing the CSV')}: ${errMsg(err)}`);
    } finally {
      setUploadingCsv(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  // Handle country changes to set currency automatically
  const handleCountryChange = (pCode: string) => {
    setPais(pCode);
  };

  // Resolve derived currency and client type (CO -> Nacional, otherwise -> Internacional)
  const isNacional = pais === 'CO';
  const tipo = isNacional ? 'Nacional' : 'Internacional';

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    if (clientes.some(c => c.id.toLowerCase() === id.toLowerCase())) {
      toastErr(tr('Ya existe un cliente con este ID único.', 'A client with this unique ID already exists.'));
      return;
    }

    const uniqueId = id.trim() || `cli_${Date.now().toString().slice(-4)}`;

    const newClient: Cliente = {
      id: uniqueId,
      nombre: nombre.trim(),
      tipo,
      declarante: isNacional ? declarante : false,
      activo,
      fecha_creacion: new Date().toISOString().split('T')[0],
      notas: notas.trim() || `${COUNTRIES.find(c => c.code === pais)?.flag} Ubicado en ${COUNTRIES.find(c => c.code === pais)?.name}`,
    };

    const updated = [...clientes, newClient];
    await onSaveClientes(updated);

    // Reset form
    setNombre('');
    setId('');
    setNotas('');
    clearDraftNamespace('clientes.');
  };

  const handleDeleteClient = async (cliId: string) => {
    const updated = clientes.filter(c => c.id !== cliId);
    await onSaveClientes(updated);
    setConfirmDeleteCliId(null);
  };

  // Toggle active/inactive status quickly
  const toggleClientActiveStatus = async (cliId: string) => {
    const updated = clientes.map(c => {
      if (c.id === cliId) {
        return { ...c, activo: !c.activo };
      }
      return c;
    });
    await onSaveClientes(updated);
  };

  // Calculations for tables
  const getClientTotals = (cliId: string) => {
    // Ingresos del cliente convertidos a COP (antes se sumaban COP y USD sin
    // convertir → montos mezclados y mal). COP es la moneda canónica del sistema.
    const totalRevenueCop = ventas
      .filter(v => v.cliente_id === cliId)
      .reduce((sum, v) => sum + convertToCop(v.precio_venta_unitario * v.cantidad, v.moneda, config.trm), 0);

    // Total hours logged
    const totalHrs = horas
      .filter(h => h.cliente_id === cliId)
      .reduce((sum, h) => sum + h.horas, 0);

    return {
      revenueStr: formatCop(totalRevenueCop),
      hours: totalHrs
    };
  };

  const filteredClientes = clientes.filter(c => 
    c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">

      {/* Title block */}
      <div className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-medium text-blue-600">{tr('Maestro de Clientes', 'Client master list')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">{tr('Configuración fiscal y de localización por cliente', 'Tax and location settings per client')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={downloadClientesTemplate} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> {tr('Plantilla CSV', 'CSV template')}
          </button>
          <button type="button" onClick={() => csvInputRef.current?.click()} disabled={uploadingCsv} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            <Upload className="w-3.5 h-3.5" /> {uploadingCsv ? tr('Subiendo...', 'Uploading...') : tr('Subir CSV', 'Upload CSV')}
          </button>
          <input ref={csvInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleCsvUpload(f); }} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Form panel */}
        <form onSubmit={handleCreateClient} className="lg:col-span-4 bg-white border border-slate-200 pb-6 rounded-lg overflow-hidden space-y-4">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
              {tr('Nuevo Perfil de Cliente', 'New client profile')}
            </h3>
          </div>

          <div className="px-5 space-y-4 text-xs font-sans">
            
            {/* ID */}
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('ID Único / RUT NIT', 'Unique ID / RUT NIT')}</label>
              <input 
                type="text"
                placeholder={tr('Ej: 901234567-8 o RUTA_N', 'E.g. 901234567-8 or RUTA_N')}
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none focus:border-blue-300"
              />
            </div>

            {/* Nombre */}
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Nombre Comercial', 'Business name')}</label>
              <input 
                type="text"
                placeholder={tr('Ej: Ruta N S.A.S', 'E.g. Ruta N S.A.S')}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
            </div>

            {/* País */}
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Ubicación y Jurisdicción', 'Location and jurisdiction')}</label>
              <select 
                value={pais}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              >
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.code} className="bg-white">
                    {c.flag} {tr(c.name, c.nameEn)} ({c.currency})
                  </option>
                ))}
              </select>
            </div>

            {/* If CO, declare Renta filter */}
            {isNacional && (
              <div className="bg-slate-100 border border-slate-200 p-3 rounded flex items-center justify-between">
                <div>
                  <span className="block font-semibold">{tr('Declarante de Renta', 'Income tax filer (declarante de renta)')}</span>
                  <span className="text-[10px] text-slate-400 block">{tr('Aplica tarifa 4% (SI) o 6% (NO)', 'Applies 4% rate (YES) or 6% rate (NO)')}</span>
                </div>
                <input 
                  type="checkbox"
                  checked={declarante}
                  onChange={(e) => setDeclarante(e.target.checked)}
                  className="w-4.5 h-4.5 accent-blue-600 cursor-pointer"
                />
              </div>
            )}

            {/* Activo / Inactivo */}
            <div className="bg-slate-100 border border-slate-200 p-3 rounded flex items-center justify-between">
              <div>
                <span className="block font-semibold">{tr('Cliente Activo', 'Active client')}</span>
                <span className="text-[10px] text-slate-400 block">{tr('Aparece en listas de facturación', 'Shows up in billing lists')}</span>
              </div>
              <input 
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="w-4.5 h-4.5 accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Notas */}
            <div>
              <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Notas Internas', 'Internal notes')}</label>
              <textarea 
                rows={2}
                placeholder={tr('Persona de contacto, observaciones clave...', 'Contact person, key notes...')}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              />
            </div>

            <button 
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-black font-semibold font-display py-3 rounded transition cursor-pointer"
            >
              {tr('Registrar Perfil', 'Save profile')}
            </button>

          </div>
        </form>

        {/* List ledger */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between">
          <div>
            <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
                {tr('Directorio Corporativo de Clientes', 'Corporate client directory')}
              </h3>

              <div className="relative text-xs">
                <input 
                  type="text"
                  placeholder={tr('Buscar por nombre o ID...', 'Search by name or ID...')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-slate-50 text-slate-900 border border-slate-200 max-w-sm pl-8 pr-4 py-1.5 rounded focus:outline-none focus:border-blue-300 font-sans"
                />
                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-slate-100 text-slate-500 uppercase tracking-wider font-semibold font-mono border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">ID / RUT</th>
                    <th className="px-5 py-3.5">{tr('Nombre Razon', 'Legal name')}</th>
                    <th className="px-5 py-3.5">{tr('Localidad', 'Location')}</th>
                    <th className="px-5 py-3.5">{tr('Fórmula Fiscal (Rete)', 'Tax formula (withholding)')}</th>
                    <th className="px-5 py-3.5">{tr('Pactado Tot. Periodo', 'Agreed total (period)')}</th>
                    <th className="px-5 py-3.5">{tr('Dedicación Horas', 'Hours spent')}</th>
                    <th className="px-5 py-3.5 text-right">{tr('Estado', 'Status')}</th>
                    <th className="px-5 py-3.5 text-right">{tr('Borrar', 'Delete')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/40">
                  {filteredClientes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-slate-400 font-mono">
                        {tr('Aún no se han configurado perfiles de clientes.', 'No client profiles have been set up yet.')}
                      </td>
                    </tr>
                  ) : (
                    filteredClientes.map(c => {
                      const computedStats = getClientTotals(c.id);
                      
                      // Resolve country flag representation
                      // Try to deduce country from notas or use simple defaults
                      // We can search COUNTRIES table or look for flag
                      let cFlag = '🇨🇴';
                      if (c.tipo === 'Internacional') {
                        if (c.notas?.includes('🇺🇸') || c.notas?.includes('US')) cFlag = '🇺🇸';
                        else if (c.notas?.includes('🇵🇪') || c.notas?.includes('PE')) cFlag = '🇵🇪';
                        else if (c.notas?.includes('🇪🇸') || c.notas?.includes('ES')) cFlag = '🇪🇸';
                        else if (c.notas?.includes('🇧🇷') || c.notas?.includes('BR')) cFlag = '🇧🇷';
                        else cFlag = '🌎';
                      }

                      return (
                        <tr key={c.id} className="hover:bg-white/[0.01]/70 transition">
                          <td className="px-5 py-4 font-mono text-slate-500">{c.id}</td>
                          <td className="px-5 py-4 font-semibold text-slate-900">{c.nombre}</td>
                          <td className="px-5 py-4">
                            <span className="font-mono flex items-center gap-1.5">
                              <span>{cFlag}</span>
                              <span className="text-[10px] text-slate-500 font-semibold">{c.tipo === 'Internacional' ? tr('Internacional', 'International') : tr('Nacional', 'Domestic')}</span>
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {c.tipo === 'Internacional' ? (
                              <span className="text-slate-400 italic">{tr('Exportado / Rete 0%', 'Exported / Withholding 0%')}</span>
                            ) : c.declarante ? (
                              <span className="text-emerald-600 bg-emerald-600/10 border border-emerald-300/20 px-2 py-0.5 rounded text-[10px] font-semibold">
                                {tr('CO Declarante (4%)', 'CO filer (4%)')}
                              </span>
                            ) : (
                              <span className="text-amber-600 bg-amber-600/10 border border-amber-300/25 px-2 py-0.5 rounded text-[10px] font-semibold">
                                {tr('CO No Declarante (6%)', 'CO non-filer (6%)')}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 font-mono font-bold text-slate-900">
                            {computedStats.revenueStr}
                          </td>
                          <td className="px-5 py-4 font-mono text-slate-500">
                            {computedStats.hours > 0 ? (
                              <span className="font-semibold text-blue-600">{computedStats.hours.toFixed(1)} {tr('hs', 'hrs')}</span>
                            ) : (
                              <span className="text-slate-400 italic">-</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button 
                              onClick={() => toggleClientActiveStatus(c.id)}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono tracking-wider font-semibold cursor-pointer ${
                                c.activo 
                                  ? 'text-emerald-600 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-300/30' 
                                  : 'text-slate-400 bg-white/[0.02] hover:bg-white/[0.04] border border-slate-200'
                              }`}
                            >
                              {c.activo ? tr('ACTIVO', 'ACTIVE') : tr('BAJA', 'INACTIVE')}
                            </button>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <InlineDeleteConfirm
                              confirming={confirmDeleteCliId === c.id}
                              onRequestConfirm={() => setConfirmDeleteCliId(c.id)}
                              onConfirm={() => handleDeleteClient(c.id)}
                              onCancel={() => setConfirmDeleteCliId(null)}
                              className="justify-end max-w-[70px] ml-auto"
                            />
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

    </div>
  );
}
