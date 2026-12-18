import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Sheet, Upload, Link2, Loader2 } from 'lucide-react';
import type { Cliente, Servicio } from '../types';
import { downloadPlantillaCargaInicial } from '../lib/plantillaCargaInicial';
import { parseClientesCsv, parseServiciosCsv } from '../lib/csvImportExport';
import { leerPlantillaDesdeGoogleSheets } from '../lib/sheets/plantillaSheets';
import { useToast, errMsg } from './ui/toast';

/**
 * Migrar mis datos: una sola tarjeta con dos caminos, Excel o Google Sheets.
 * Los dos usan la MISMA plantilla (Clientes + Productos y servicios) y los
 * mismos importadores que las pantallas de Clientes y Servicios, así que lo
 * que entra por aquí queda igual que si se hubiera subido allá.
 *
 * Se quitó el respaldo y la importación "desde mi Drive": dependían de un
 * permiso de Google (Sheets/Drive) que el inicio de sesión de Lovable Cloud no
 * entrega (Google sólo recibe openid email profile), así que nunca funcionaron.
 */

interface Props {
  clientes: Cliente[];
  servicios: Servicio[];
  onSaveClientes: (updated: Cliente[]) => Promise<void>;
  onSaveServicios: (updated: Servicio[]) => Promise<void>;
}

type Via = 'excel' | 'sheets' | null;

export default function MigrarDatosPanel({ clientes, servicios, onSaveClientes, onSaveServicios }: Props) {
  const { success: toastOk, error: toastErr } = useToast();
  const [via, setVia] = useState<Via>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState('');
  const clientesInput = useRef<HTMLInputElement>(null);
  const serviciosInput = useRef<HTMLInputElement>(null);

  const subirCsv = async (tipo: 'clientes' | 'servicios', file: File | undefined) => {
    if (!file) return;
    setBusy(tipo);
    try {
      const text = await file.text();
      if (tipo === 'clientes') {
        const merged = parseClientesCsv(text, clientes);
        await onSaveClientes(merged);
        toastOk(`Clientes cargados: ${merged.length - clientes.length} nuevos, ${merged.length} en total.`);
      } else {
        const merged = parseServiciosCsv(text, servicios);
        await onSaveServicios(merged);
        toastOk(`Productos y servicios cargados: ${merged.length - servicios.length} nuevos, ${merged.length} en total.`);
      }
    } catch (err) {
      toastErr(`No se pudo cargar el archivo: ${errMsg(err)}`);
    } finally {
      setBusy(null);
      if (clientesInput.current) clientesInput.current.value = '';
      if (serviciosInput.current) serviciosInput.current.value = '';
    }
  };

  const importarSheets = async () => {
    setBusy('sheets');
    try {
      const { clientesCsv, serviciosCsv, avisos } = await leerPlantillaDesdeGoogleSheets(sheetUrl);
      let resumen: string[] = [];
      if (clientesCsv) {
        const merged = parseClientesCsv(clientesCsv, clientes);
        await onSaveClientes(merged);
        resumen.push(`${merged.length - clientes.length} clientes nuevos`);
      }
      if (serviciosCsv) {
        const merged = parseServiciosCsv(serviciosCsv, servicios);
        await onSaveServicios(merged);
        resumen.push(`${merged.length - servicios.length} productos o servicios nuevos`);
      }
      if (!resumen.length) throw new Error(avisos.join(' ') || 'La hoja no tiene datos para cargar.');
      toastOk(`Listo: ${resumen.join(' y ')}.${avisos.length ? ' ' + avisos.join(' ') : ''}`);
    } catch (err) {
      toastErr(`No se pudo importar la hoja: ${errMsg(err)}`);
    } finally {
      setBusy(null);
    }
  };

  const botonVia = (id: Exclude<Via, null>, label: string, Icon: typeof FileSpreadsheet) => (
    <button
      type="button"
      onClick={() => setVia(via === id ? null : id)}
      aria-pressed={via === id}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
        via === id ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden pb-5">
      <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-3.5">
        <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold flex items-center gap-2">
          <Upload className="w-4 h-4 text-blue-500" /> Migrar mis datos
        </h3>
      </div>
      <div className="p-5 space-y-4 text-xs">
        <p className="text-[11px] leading-relaxed text-slate-500">
          Trae tus clientes y tus productos o servicios de una vez. ¿Dónde los tienes hoy?
        </p>
        <div className="flex gap-2">
          {botonVia('excel', 'Excel', FileSpreadsheet)}
          {botonVia('sheets', 'Google Sheets', Sheet)}
        </div>

        {via === 'excel' && (
          <ol className="space-y-3 text-[11px] leading-relaxed text-slate-600">
            <li>
              <span className="font-semibold text-slate-800">1. Descarga la plantilla</span> y llena las hojas Clientes y Productos y servicios. Borra la fila de ejemplo.
              <button type="button" onClick={downloadPlantillaCargaInicial} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" /> Descargar plantilla (Excel)
              </button>
            </li>
            <li>
              <span className="font-semibold text-slate-800">2. Guarda cada hoja como CSV</span> (Archivo → Guardar como → CSV) y súbela aquí:
              <div className="mt-2 grid gap-2">
                <input ref={clientesInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => subirCsv('clientes', e.target.files?.[0])} />
                <input ref={serviciosInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => subirCsv('servicios', e.target.files?.[0])} />
                <button type="button" disabled={!!busy} onClick={() => clientesInput.current?.click()} className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {busy === 'clientes' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Subir Clientes (CSV)
                </button>
                <button type="button" disabled={!!busy} onClick={() => serviciosInput.current?.click()} className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {busy === 'servicios' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Subir Productos y servicios (CSV)
                </button>
              </div>
            </li>
            <li className="text-slate-400">Lo que ya existe no se borra: un id igual actualiza, un id vacío crea.</li>
          </ol>
        )}

        {via === 'sheets' && (
          <ol className="space-y-3 text-[11px] leading-relaxed text-slate-600">
            <li>
              <span className="font-semibold text-slate-800">1. Prepara la hoja.</span> Descarga la plantilla y súbela a Google Drive (o crea pestañas llamadas <span className="font-mono">Clientes</span> y <span className="font-mono">Productos y servicios</span> con los mismos encabezados). Borra la fila de ejemplo.
              <button type="button" onClick={downloadPlantillaCargaInicial} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" /> Descargar plantilla
              </button>
            </li>
            <li>
              <span className="font-semibold text-slate-800">2. Compártela</span> con “Cualquier persona con el enlace” como lector (botón Compartir de Google Sheets).
            </li>
            <li>
              <span className="font-semibold text-slate-800">3. Pega el enlace</span> e importa:
              <input
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/…/edit"
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <button type="button" disabled={!!busy || !sheetUrl.trim()} onClick={importarSheets} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                {busy === 'sheets' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} {busy === 'sheets' ? 'Importando…' : 'Importar desde este enlace'}
              </button>
            </li>
            <li className="text-slate-400">Lo que ya existe no se borra: un id igual actualiza, un id vacío crea.</li>
          </ol>
        )}
      </div>
    </div>
  );
}
