import React, { useEffect, useState } from 'react';
import { Config, Venta, Cliente, Hora, Servicio } from '../types';
import { configLegalDelPais, parametrosDelPais } from '../lib/parametrosPaises';
import { convertToCop } from '../lib/calculations';
import { fetchOfficialTrm } from '../lib/financeService';
import { Settings, Save, Clipboard, Landmark, Route, ShieldCheck, Download, AlertTriangle } from 'lucide-react';
import { copyText } from '../lib/clipboard';
import MigrarDatosPanel from './MigrarDatosPanel';
import { supabase } from '../lib/supabase';
import { requestAccountDeletion, cancelAccountDeletion, ACCOUNT_DELETION_GRACE_DAYS } from '../lib/businessProfileService';
import FiscalProfileSection from './FiscalProfileSection';
import BusinessProfileSettings from './BusinessProfileSettings';
import CollaboratorsManager from './CollaboratorsManager';
import OrganizationsManager from './OrganizationsManager';
import type { BusinessProfile } from '../lib/businessProfileService';
import { useToast, errMsg } from './ui/toast';
import { listActiveTaxRules, type TaxRule } from '../lib/taxRulesService';
import { useTr, useLocale } from '../i18n/locale';
import { intlLocale } from '../i18n/appLocale';

interface ConfigAdminProps {
  userId: string;
  businessProfile: BusinessProfile | null;
  onBusinessProfileUpdated: (profile: BusinessProfile) => void;
  config: Config;
  ventas: Venta[];
  clientes: Cliente[];
  horas: Hora[];
  servicios: Servicio[];
  onSaveConfig: (updated: Config) => Promise<void>;
  onSaveClientes: (updated: Cliente[]) => Promise<void>;
  onSaveServicios: (updated: Servicio[]) => Promise<void>;
  formatCop: (val: number) => string;
}

export default function ConfigAdmin({
  userId,
  businessProfile,
  onBusinessProfileUpdated,
  config,
  ventas,
  clientes,
  horas,
  servicios,
  onSaveConfig,
  onSaveClientes,
  onSaveServicios,
  formatCop
}: ConfigAdminProps) {
  const tr = useTr();
  const locale = useLocale();
  const { success: toastOk, error: toastErr } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedStatus, setCopiedStatus] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const [deletionScheduledFor, setDeletionScheduledFor] = useState<string | null>(businessProfile?.deletion_scheduled_for ?? null);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [deletionBusy, setDeletionBusy] = useState(false);
  const [fetchingTrm, setFetchingTrm] = useState(false);
  const [trmNotice, setTrmNotice] = useState<string | null>(null);
  const [taxRules, setTaxRules] = useState<TaxRule[] | null>(null);

  // Reglas tributarias versionadas (tax_rules, Manual maestro sección 17) --
  // panel de solo lectura por ahora; ningún cálculo las consume todavía (ver
  // docs/METRICS_CATALOG.md, Fase 3).
  // País del perfil fiscal: decide qué parámetros legales se muestran y cargan.
  // Fuera de Colombia nunca se usan valores colombianos (src/lib/parametrosPaises.ts).
  const [paisCodigo, setPaisCodigo] = useState<string>('CO');
  const pp = parametrosDelPais(paisCodigo);
  const esCO = pp.pais.codigo === 'CO';
  const valorLegal = (n: number) =>
    n ? `${n.toLocaleString(intlLocale(locale))} ${pp.pais.moneda}`.trim() : tr('sin dato (0)', 'no data (0)');

  useEffect(() => {
    listActiveTaxRules(pp.pais.codigo === 'OTRO' ? '--' : pp.pais.codigo, pp.anio).then(setTaxRules).catch(() => setTaxRules([]));
  }, [pp.pais.codigo, pp.anio]);

  // Form State
  const [trm, setTrm] = useState(config.trm);
  const [uvt, setUvt] = useState(config.uvt);
  const [smmlv, setSmmlv] = useState(config.smmlv);
  const [salarioPropuesto, setSalarioPropuesto] = useState(config.salario_propuesto);
  const [metaVentasMensual, setMetaVentasMensual] = useState(config.meta_ventas_mensual);
  const [horasObjetivoMes, setHorasObjetivoMes] = useState(config.horas_objetivo_mes);
  const [margenMinimoPct, setMargenMinimoPct] = useState(Math.round((config.margen_minimo ?? 0.30) * 100));

  const [topeNoDeclaranteUvt, setTopeNoDeclaranteUvt] = useState(config.tope_no_declarante_uvt ?? 0);
  const [topeNoPagaRentaUvt, setTopeNoPagaRentaUvt] = useState(config.tope_no_paga_renta_uvt ?? 0);
  const [topeResponsableIvaUvt, setTopeResponsableIvaUvt] = useState(config.tope_responsable_iva_uvt ?? 0);

  const [tarifaRetDeclarante, setTarifaRetDeclarante] = useState(config.tarifa_ret_declarante ?? 0);
  const [tarifaRetNoDeclarante, setTarifaRetNoDeclarante] = useState(config.tarifa_ret_no_declarante ?? 0);

  const handleFetchOfficialTrm = async () => {
    setFetchingTrm(true);
    setTrmNotice(null);
    try {
      const official = await fetchOfficialTrm();
      setTrm(official.trm);
      setTrmNotice(tr(`TRM oficial: $${official.trm.toLocaleString('es-CO')} (${official.source}${official.vigente_desde ? `, vigente desde ${official.vigente_desde.slice(0, 10)}` : ''}). Revisa y pulsa "Actualizar Parámetros" para guardarla.`, `Official TRM (exchange rate): $${official.trm.toLocaleString('es-CO')} (${official.source}${official.vigente_desde ? `, effective since ${official.vigente_desde.slice(0, 10)}` : ''}). Review it and click "Update parameters" to save it.`));
    } catch (err: any) {
      setTrmNotice(`${tr('No se pudo obtener la TRM oficial', 'Could not get the official TRM')}: ${errMsg(err)}`);
    } finally {
      setFetchingTrm(false);
    }
  };

  // Al cambiar de país: carga los valores legales de ese país (0 donde no hay dato)
  // y conserva las metas del negocio (sueldo, ventas, horas, margen).
  const aplicarPais = async (codigo: string) => {
    const legales = configLegalDelPais(codigo);
    const updated = { ...config, ...legales } as Config;
    if (parametrosDelPais(codigo).pais.codigo === 'CO' && !updated.trm) updated.trm = 4000;
    try {
      await onSaveConfig(updated);
      setUvt(updated.uvt);
      setSmmlv(updated.smmlv);
      setTrm(updated.trm);
      setTopeNoDeclaranteUvt(updated.tope_no_declarante_uvt);
      setTopeNoPagaRentaUvt(updated.tope_no_paga_renta_uvt);
      setTopeResponsableIvaUvt(updated.tope_responsable_iva_uvt);
      setTarifaRetDeclarante(updated.tarifa_ret_declarante);
      setTarifaRetNoDeclarante(updated.tarifa_ret_no_declarante);
      const p = parametrosDelPais(codigo);
      toastOk(p.verificar
        ? tr(`Cargamos los parámetros de ${p.pais.nombre[0]}. Verifícalos: los que no tenemos quedaron en 0.`, `We loaded the parameters for ${p.pais.nombre[1]}. Please verify them: the ones we don't have are set to 0.`)
        : tr(`Cargamos los parámetros oficiales de ${p.pais.nombre[0]} ${p.anio}.`, `We loaded the official ${p.pais.nombre[1]} ${p.anio} parameters.`));
    } catch (err: any) {
      toastErr(`${tr('No se pudieron cargar los parámetros del país', 'Could not load the country parameters')}: ${errMsg(err)}`);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const updated: Config = {
        trm: Number(trm),
        uvt: Number(uvt),
        smmlv: Number(smmlv),
        tope_no_declarante_uvt: Number(topeNoDeclaranteUvt),
        tope_no_paga_renta_uvt: Number(topeNoPagaRentaUvt),
        tope_responsable_iva_uvt: Number(topeResponsableIvaUvt),
        tarifa_ret_declarante: Number(tarifaRetDeclarante),
        tarifa_ret_no_declarante: Number(tarifaRetNoDeclarante),
        retencion_servicio_min_uvt: config.retencion_servicio_min_uvt ?? 0,
        salario_propuesto: Number(salarioPropuesto),
        meta_ventas_mensual: Number(metaVentasMensual),
        horas_objetivo_mes: Number(horasObjetivoMes),
        margen_minimo: Math.min(Math.max(Number(margenMinimoPct) / 100, 0), 0.99),
        umbral_perdida_horas: config.umbral_perdida_horas ?? 0.75,
        tarifa_salud: config.tarifa_salud ?? 0,
        tarifa_pension: config.tarifa_pension ?? 0,
        ibc_porcentaje: config.ibc_porcentaje ?? 0,
        tarifa_iva: config.tarifa_iva ?? 0
      };
      await onSaveConfig(updated);
      toastOk(tr(`Parámetros de ${pp.anio} actualizados correctamente.`, `${pp.anio} parameters updated successfully.`));
    } catch (err: any) {
      toastErr(`${tr('Ocurrió un error al guardar', 'An error occurred while saving')}: ${errMsg(err)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // TSV Clipboard triggers
  const triggerCopy = async (text: string, label: string) => {
    await copyText(text);
    setCopiedStatus(label);
    setTimeout(() => setCopiedStatus(null), 2500);
  };

  const exportVentasTsv = () => {
    const headers = ['Ref ID', 'Fecha', 'Cliente', 'Servicio', 'Cantidad', 'Precio Unitario', 'Moneda', 'Monto COP', 'Estado Cobro', 'Rete Fuente COP'];
    const rows = ventas.map(v => {
      const subOriginal = v.precio_venta_unitario * v.cantidad;
      const valCop = convertToCop(subOriginal, v.moneda, config.trm);
      
      let rCop = 0;
      if (v.tipo === 'Nacional' && valCop >= (config.retencion_servicio_min_uvt * config.uvt)) {
        const cliDef = clientes.find(c => c.id === v.cliente_id);
        const fee = cliDef?.declarante ? config.tarifa_ret_declarante : config.tarifa_ret_no_declarante;
        rCop = valCop * fee;
      }

      return [
        v.id,
        v.fecha,
        v.cliente_nombre,
        v.servicio_nombre,
        v.cantidad,
        v.precio_venta_unitario,
        v.moneda,
        valCop.toFixed(0),
        v.estado_pago,
        rCop.toFixed(0)
      ];
    });

    const body = [headers.join('\t'), ...rows.map(r => r.join('\t'))].join('\n');
    triggerCopy(body, tr('Ventas (TSV)', 'Sales (TSV)'));
  };

  const exportClientesTsv = () => {
    const headers = ['ID', 'Nombre', 'Tipo', 'Localidad', 'Declarante CO', 'Estado'];
    const rows = clientes.map(c => [
      c.id,
      c.nombre,
      c.tipo,
      c.tipo === 'Nacional' ? 'Colombia' : 'Internacional',
      c.declarante ? 'SI' : 'NO',
      c.activo ? 'ACTIVO' : 'INACTIVO'
    ]);
    const body = [headers.join('\t'), ...rows.map(r => r.join('\t'))].join('\n');
    triggerCopy(body, tr('Clientes (TSV)', 'Clients (TSV)'));
  };

  const exportHorasTsv = () => {
    const headers = ['Código', 'Fecha', 'Cliente ID', 'Cliente', 'Servicio', 'Horas Logged', 'Actividad'];
    const rows = horas.map(h => [
      h.id,
      h.fecha,
      h.cliente_id,
      h.cliente_nombre,
      h.servicio_nombre,
      h.horas,
      h.descripcion
    ]);
    const body = [headers.join('\t'), ...rows.map(r => r.join('\t'))].join('\n');
    triggerCopy(body, tr('Horas (TSV)', 'Hours (TSV)'));
  };

  // Portabilidad (Fase 6): descarga integral de TODOS los datos del usuario en
  // JSON abierto, vía la edge function account-export (que ancla todo a user_id).
  const exportAllData = async () => {
    setExportingAll(true);
    try {
      const { data, error } = await supabase.functions.invoke('account-export');
      if (error) throw error;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ferova-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toastOk(tr('Exportación lista. Se descargó tu copia completa en JSON.', 'Export ready. Your full JSON copy was downloaded.'));
    } catch (e) {
      toastErr(errMsg(e) || tr('No se pudo exportar. Intenta de nuevo.', 'Could not export. Try again.'));
    } finally {
      setExportingAll(false);
    }
  };

  // Eliminación de cuenta con período de gracia (Fase 6): no destruye nada de
  // inmediato; marca la intención y programa la purga, reversible mientras dure.
  const handleRequestDeletion = async () => {
    setDeletionBusy(true);
    try {
      const { scheduledFor } = await requestAccountDeletion(userId);
      setDeletionScheduledFor(scheduledFor);
      setConfirmingDeletion(false);
      toastOk(tr('Solicitud registrada. Puedes cancelarla durante el período de gracia.', 'Request registered. You can cancel it during the grace period.'));
    } catch (e) {
      toastErr(errMsg(e) || tr('No se pudo registrar la solicitud.', 'Could not register the request.'));
    } finally {
      setDeletionBusy(false);
    }
  };

  const handleCancelDeletion = async () => {
    setDeletionBusy(true);
    try {
      await cancelAccountDeletion(userId);
      setDeletionScheduledFor(null);
      toastOk(tr('Eliminación cancelada. Tu cuenta sigue activa.', 'Deletion cancelled. Your account is still active.'));
    } catch (e) {
      toastErr(errMsg(e) || tr('No se pudo cancelar la solicitud.', 'Could not cancel the request.'));
    } finally {
      setDeletionBusy(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">
      
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 className="text-xl font-display font-medium text-blue-500">{tr('Configuración de Ferova One', 'Ferova One settings')}</h2>
        <p className="text-xs text-slate-500 font-mono mt-1">{tr('Identidad, perfil fiscal, personalización y conexiones del negocio.', 'Identity, tax profile, personalization and business connections.')}</p></div>
        <button type="button" onClick={() => window.dispatchEvent(new Event('ferova:start-tour'))} className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Route className="h-4 w-4" />{tr('Repetir recorrido', 'Repeat tour')}</button>
      </div>

      <BusinessProfileSettings userId={userId} profile={businessProfile} onUpdated={onBusinessProfileUpdated} />

      <OrganizationsManager />

      <CollaboratorsManager />

      <FiscalProfileSection onCountryLoaded={setPaisCodigo} onCountryChange={async (codigo) => { setPaisCodigo(codigo); await aplicarPais(codigo); }} />

      {taxRules && taxRules.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> {tr('Reglas tributarias vigentes', 'Current tax rules')} {taxRules[0]?.effective_year}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">{tr('Fuente versionada y auditable (reemplaza el supuesto de "siempre los valores de hoy"). Todavía informativa: los cálculos de esta pantalla siguen usando los parámetros editables de abajo.', 'Versioned, auditable source (replaces the assumption of "always today\'s values"). Still informational: calculations on this screen keep using the editable parameters below.')}</p>
          </div>
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 font-mono uppercase text-[10px] border-b border-slate-200">
                <tr><th className="px-5 py-2.5">{tr('Regla', 'Rule')}</th><th className="px-5 py-2.5">{tr('Contribuyente', 'Taxpayer')}</th><th className="px-5 py-2.5 text-right">{tr('Valor', 'Value')}</th><th className="px-5 py-2.5">{tr('Base', 'Base')}</th><th className="px-5 py-2.5">{tr('Fuente', 'Source')}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {taxRules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-5 py-2 font-mono text-slate-700">{rule.tax_type}</td>
                    <td className="px-5 py-2 text-slate-500">{rule.taxpayer_type}</td>
                    <td className="px-5 py-2 text-right font-mono font-semibold text-slate-900">{rule.rate != null ? `${(rule.rate * 100).toFixed(1)}%` : rule.threshold?.toLocaleString('es-CO')}</td>
                    <td className="px-5 py-2 text-slate-500">{rule.base}</td>
                    <td className="px-5 py-2 text-slate-400">{rule.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Main Parameters Panel */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden pb-4">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4 flex items-center justify-between">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold flex items-center gap-2">
              <Settings className="w-4 h-4 text-blue-500" /> {tr('Parámetros tributarios', 'Tax parameters')} · {tr(...pp.pais.nombre)} · {tr(...pp.pais.jurisdiccion)} ({pp.anio})
            </h3>
          </div>

          <form onSubmit={handleFormSubmit} className="p-5 space-y-6 text-xs font-sans">
            {pp.verificar && (
              <div role="note" className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">{tr('Verifica estos datos antes de usarlos.', 'Verify these figures before using them.')}</p>
                  <p>
                    {esCO
                      ? tr('Algunos valores del año son provisionales hasta que salga la norma oficial.', 'Some values for this year are provisional until the official rule is published.')
                      : tr(
                          `Son los valores de ${pp.pais.nombre[0]} (${pp.pais.jurisdiccion[0]}) que tenemos cargados; confírmalos con la autoridad tributaria. Los que no tenemos aparecen en 0: complétalos tú.`,
                          `These are the values we have for ${pp.pais.nombre[1]} (${pp.pais.jurisdiccion[1]}); confirm them with the tax authority. The ones we don't have show as 0: fill them in yourself.`,
                        )}
                  </p>
                  <p className="mt-1 text-amber-800/80">{tr('Fuente', 'Source')}: {pp.fuente}</p>
                </div>
              </div>
            )}
            
            {/* Constantes del año vigente */}
            <div className="space-y-4">
              <h4 className="font-semibold text-blue-500 border-b border-slate-200 pb-1.5 uppercase font-mono text-[10px] tracking-wider">
                {esCO ? tr('1. Constantes DIAN oficiales', '1. Official DIAN constants') : tr('1. Valores legales del país', '1. Country legal values')} {pp.anio}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-sans">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr(...pp.pais.etiquetas.unidad)}</label>
                  <input 
                    type="number" 
                    value={uvt}
                    onChange={(e) => setUvt(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{tr('Oficial', 'Official')} {pp.anio}: {valorLegal(pp.valores.uvt)}{pp.provisional ? tr(' (provisional)', ' (provisional)') : ''}</span>
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr(...pp.pais.etiquetas.salarioMinimo)}</label>
                  <input 
                    type="number" 
                    value={smmlv}
                    onChange={(e) => setSmmlv(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{tr('Oficial', 'Official')} {pp.anio}: {valorLegal(pp.valores.smmlv)}{pp.provisional ? tr(' (provisional)', ' (provisional)') : ''}</span>
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{esCO ? tr('TRM Dolar Estimada', 'Estimated USD TRM (exchange rate)') : tr('Tasa de cambio a USD', 'Exchange rate to USD')}</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      value={trm}
                      onChange={(e) => setTrm(Number(e.target.value))}
                      required
                      className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                    />
                    {esCO && <button
                      type="button"
                      onClick={handleFetchOfficialTrm}
                      disabled={fetchingTrm}
                      title={tr('Traer TRM oficial de datos.gov.co', 'Fetch the official TRM from datos.gov.co')}
                      className="shrink-0 px-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded text-slate-600 disabled:opacity-50"
                    >
                      <Landmark className={`w-4 h-4 ${fetchingTrm ? 'animate-pulse' : ''}`} />
                    </button>}
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('COP por cada USD', 'COP per USD') : tr(`${pp.pais.moneda || 'Moneda local'} por cada USD. Sin dato: escríbela tú.`, `${pp.pais.moneda || 'Local currency'} per USD. No data: enter it yourself.`)}</span>
                  {trmNotice && (
                    <p className="text-[10px] text-blue-600 bg-blue-50 border border-blue-200 rounded p-1.5 mt-1.5 leading-relaxed">{trmNotice}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Topes en UVT */}
            <div className="space-y-4">
              <h4 className="font-semibold text-blue-500 border-b border-slate-200 pb-1.5 uppercase font-mono text-[10px] tracking-wider">
                {tr('2. Topes Anuales de Control (En UVT)', '2. Annual control thresholds (in UVT)')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-sans">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Declarar Renta (Ventas)', 'File income tax return (Sales)')}</label>
                  <input 
                    type="number" 
                    value={topeNoDeclaranteUvt}
                    onChange={(e) => setTopeNoDeclaranteUvt(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('Normalmente: 1.400 UVT', 'Usually: 1,400 UVT') : tr('Equivalente del país: verifícalo (0 si no aplica)', 'Country equivalent: verify it (0 if it does not apply)')}</span>
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Exento Pago de Renta', 'Exempt from income tax payment')}</label>
                  <input 
                    type="number" 
                    value={topeNoPagaRentaUvt}
                    onChange={(e) => setTopeNoPagaRentaUvt(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('Normalmente: 1.090 UVT', 'Usually: 1,090 UVT') : tr('Equivalente del país: verifícalo (0 si no aplica)', 'Country equivalent: verify it (0 if it does not apply)')}</span>
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Tope Responsable IVA', 'VAT (IVA) responsible threshold')}</label>
                  <input 
                    type="number" 
                    value={topeResponsableIvaUvt}
                    onChange={(e) => setTopeResponsableIvaUvt(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('Normalmente: 3.500 UVT', 'Usually: 3,500 UVT') : tr('Equivalente del país: verifícalo (0 si no aplica)', 'Country equivalent: verify it (0 if it does not apply)')}</span>
                </div>
              </div>
            </div>

            {/* Tarifas retencion */}
            <div className="space-y-4">
              <h4 className="font-semibold text-blue-500 border-b border-slate-200 pb-1.5 uppercase font-mono text-[10px] tracking-wider">
                {esCO ? tr('3. Porcentajes de Retención en la Fuente', '3. Withholding tax (retención en la fuente) rates') : `3. ${tr(...pp.pais.etiquetas.retencion)}`}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Cliente Declarante (Servicios)', 'Filer client (Services)')}</label>
                  <input 
                    type="number" 
                    value={tarifaRetDeclarante}
                    onChange={(e) => setTarifaRetDeclarante(Number(e.target.value))}
                    step="0.01"
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('Porcentaje: 0.04 (4%)', 'Rate: 0.04 (4%)') : tr('Equivalente del país: verifícalo (0 si no aplica)', 'Country equivalent: verify it (0 if it does not apply)')}</span>
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Cliente NO Declarante', 'Non-filer client')}</label>
                  <input 
                    type="number" 
                    value={tarifaRetNoDeclarante}
                    onChange={(e) => setTarifaRetNoDeclarante(Number(e.target.value))}
                    step="0.01"
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{esCO ? tr('Porcentaje: 0.06 (6%)', 'Rate: 0.06 (6%)') : tr('Equivalente del país: verifícalo (0 si no aplica)', 'Country equivalent: verify it (0 if it does not apply)')}</span>
                </div>
              </div>
            </div>

            {/* Metas Ferova */}
            <div className="space-y-4">
              <h4 className="font-semibold text-blue-500 border-b border-slate-200 pb-1.5 uppercase font-mono text-[10px] tracking-wider">
                {tr('4. Parámetros de operación', '4. Operating parameters')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Sueldo Base Deseado', 'Desired base salary')}</label>
                  <input
                    type="number"
                    value={salarioPropuesto}
                    onChange={(e) => setSalarioPropuesto(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Cuota Comercial Ventas / Mes', 'Monthly sales quota')}</label>
                  <input
                    type="number"
                    value={metaVentasMensual}
                    onChange={(e) => setMetaVentasMensual(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Objetivo Capacidad Horas / Mes', 'Target capacity hours / month')}</label>
                  <input
                    type="number"
                    value={horasObjetivoMes}
                    onChange={(e) => setHorasObjetivoMes(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-mono mb-1">{tr('Margen Mínimo por Defecto (%)', 'Default minimum margin (%)')}</label>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={margenMinimoPct}
                    onChange={(e) => setMargenMinimoPct(Number(e.target.value))}
                    required
                    className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">{tr('Se usa en Equilibrio por Servicio cuando ese servicio no tiene su propio margen objetivo.', 'Used in Break-even by service when that service has no target margin of its own.')}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-end">
              <button 
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded font-display text-xs transition cursor-pointer"
              >
                <Save className="w-4 h-4" /> {isSubmitting ? tr('Guardando...', 'Saving...') : tr('Actualizar Parámetros', 'Update parameters')}
              </button>
            </div>

          </form>
        </div>

        {/* Backups & Portapapeles side columns */}
        <div className="lg:col-span-4 space-y-6">
          
          <MigrarDatosPanel clientes={clientes} servicios={servicios} onSaveClientes={onSaveClientes} onSaveServicios={onSaveServicios} />

          {/* TSV Accountant copiers */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden pb-5">
            <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold flex items-center gap-2">
                <Clipboard className="w-4 h-4 text-blue-500" /> {tr('Portapapeles contable rápido (TSV)', 'Quick accounting clipboard (TSV)')}
              </h3>
            </div>

            <div className="p-5 space-y-4 font-sans text-xs">
              <p className="text-slate-500 leading-relaxed text-[11px]">
                {tr('Herramienta ágil sin descargas: copia las tres planillas principales en formato tabular listo para pegar directo en Microsoft Excel o Numbers para tu contador general:', 'Quick tool with no downloads: copy the three main sheets in tabular format, ready to paste straight into Microsoft Excel or Numbers for your accountant:')}
              </p>

              <div className="space-y-2">
                <button 
                  onClick={exportVentasTsv}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-[#0f0e0c] border border-slate-200 text-slate-900 rounded text-xs font-mono transition cursor-pointer"
                >
                  {tr('Planilla de Ventas', 'Sales sheet')} ({ventas.length} {tr('registros', 'records')})
                </button>

                <button 
                  onClick={exportClientesTsv}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-[#0f0e0c] border border-slate-200 text-slate-900 rounded text-xs font-mono transition cursor-pointer"
                >
                  {tr('Directorio Clientes', 'Client directory')} ({clientes.length} {tr('perfiles', 'profiles')})
                </button>

                <button 
                  onClick={exportHorasTsv}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-[#0f0e0c] border border-slate-200 text-slate-900 rounded text-xs font-mono transition cursor-pointer"
                >
                  {tr('Bitácora de Horas', 'Hours log')} ({horas.length} {tr('registros', 'records')})
                </button>
              </div>

              {copiedStatus && (
                <div className="mt-2 text-center p-2 bg-blue-500/10 text-blue-500 border border-blue-500/25 text-[10px] font-mono font-semibold rounded animate-pulse">
                  {tr(`📋 Planilla de "${copiedStatus}" copiada. ¡Pégala en Excel!`, `📋 "${copiedStatus}" sheet copied. Paste it into Excel!`)}
                </div>
              )}
            </div>
          </div>

          {/* Portabilidad: exportación integral en JSON abierto */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden pb-5">
            <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold flex items-center gap-2">
                <Download className="w-4 h-4 text-blue-500" /> {tr('Exportar todos mis datos', 'Export all my data')}
              </h3>
            </div>
            <div className="p-5 space-y-4 font-sans text-xs">
              <p className="text-slate-500 leading-relaxed text-[11px]">
                {tr('Descarga una copia completa de tu información en Ferova One (finanzas, CRM, planner, horas, memoria del negocio y más) en formato JSON abierto. Tus datos son tuyos: llévatelos cuando quieras.', 'Download a full copy of your information in Ferova One (finance, CRM, planner, hours, business memory and more) in open JSON format. Your data is yours: take it with you whenever you want.')}
              </p>
              <button
                onClick={exportAllData}
                disabled={exportingAll}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded text-xs font-mono font-semibold transition cursor-pointer"
              >
                {exportingAll ? tr('Preparando tu copia…', 'Preparing your copy…') : tr('Descargar copia completa (JSON)', 'Download full copy (JSON)')}
              </button>
            </div>
          </div>

          {/* Zona de peligro: eliminación de cuenta con período de gracia */}
          <div className="bg-white border border-rose-200 rounded-lg overflow-hidden pb-5">
            <div className="bg-rose-50/50 border-b border-rose-200 px-5 py-3.5">
              <h3 className="text-xs font-mono tracking-widest text-rose-600 uppercase font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-500" /> {tr('Eliminar mi cuenta', 'Delete my account')}
              </h3>
            </div>
            <div className="p-5 space-y-4 font-sans text-xs">
              {deletionScheduledFor ? (
                <>
                  <p className="text-slate-700 leading-relaxed text-[11px]">
                    {tr('Tu cuenta está programada para eliminarse el', 'Your account is scheduled to be deleted on')}{' '}
                    <strong>{new Date(deletionScheduledFor).toLocaleDateString(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.
                    {tr('Antes de esa fecha puedes cancelar y todo sigue igual. Al eliminarse se borran tus datos y los derivados (incluida la memoria del negocio).', 'Before that date you can cancel and everything stays the same. When it is deleted, your data and derived data (including business memory) are erased.')}
                  </p>
                  <button
                    onClick={handleCancelDeletion}
                    disabled={deletionBusy}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-black disabled:opacity-60 text-white rounded text-xs font-mono font-semibold transition cursor-pointer"
                  >
                    {deletionBusy ? tr('Cancelando…', 'Cancelling…') : tr('Cancelar eliminación · mantener mi cuenta', 'Cancel deletion · keep my account')}
                  </button>
                </>
              ) : (
                <>
                  <p className="text-slate-500 leading-relaxed text-[11px]">
                    {tr(<>Solicita eliminar tu cuenta y tus datos. Tienes un período de gracia de {ACCOUNT_DELETION_GRACE_DAYS} días para arrepentirte; después, la eliminación es definitiva. Si tienes una suscripción activa, recuerda cancelarla en Paddle. Considera <strong>exportar tus datos</strong> antes.</>, <>Request deletion of your account and your data. You have a grace period of {ACCOUNT_DELETION_GRACE_DAYS} days to change your mind; after that, deletion is permanent. If you have an active subscription, remember to cancel it in Paddle. Consider <strong>exporting your data</strong> first.</>)}
                  </p>
                  {confirmingDeletion ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        onClick={handleRequestDeletion}
                        disabled={deletionBusy}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded text-xs font-mono font-semibold transition cursor-pointer"
                      >
                        {deletionBusy ? tr('Registrando…', 'Registering…') : tr('Sí, programar la eliminación', 'Yes, schedule the deletion')}
                      </button>
                      <button
                        onClick={() => setConfirmingDeletion(false)}
                        disabled={deletionBusy}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 rounded text-xs font-mono font-semibold transition cursor-pointer"
                      >
                        {tr('Mejor no', 'Never mind')}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmingDeletion(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-rose-300 text-rose-600 hover:bg-rose-50 rounded text-xs font-mono font-semibold transition cursor-pointer"
                    >
                      {tr('Solicitar eliminación de mi cuenta', 'Request deletion of my account')}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
