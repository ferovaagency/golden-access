import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { AppData } from '../types';
import { buildFinancialStatement, financialStatementCsv } from '../lib/financialStatement';
import { getAccessToken } from '../lib/supabase';
import { syncFinancialStatementToSheets } from '../lib/sheetsService';
import { useFiscalProfile } from '../hooks/useFiscalProfile';
import { useToast } from './ui/toast';
import { useLocale, useTr } from '../i18n/locale';
import { intlLocale } from '../i18n/appLocale';

interface Props {
  userId: string;
  appData: AppData;
  period: string;
  formatCop: (value: number) => string;
}

const buttonClass = 'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

export default function FinancialStatement({ userId, appData, period, formatCop }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const { success: toastOk, error: toastErr } = useToast();
  const { profile } = useFiscalProfile(userId);
  const [syncing, setSyncing] = useState(false);
  const statement = useMemo(() => buildFinancialStatement(appData, period, profile), [appData, period, profile]);

  const downloadCsv = () => {
    const blob = new Blob(['\uFEFF', financialStatementCsv(statement)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${tr('estado-financiero', 'financial-statement')}-${period}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const printStatement = () => {
    const safe = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character] || character));
    const rows = statement.rows.map((row) => `<tr class="${row.total ? 'total' : ''}"><td>${safe(row.section)}</td><td>${safe(row.concept)}</td><td>${safe(formatCop(row.amount))}</td></tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safe(tr('Estado financiero', 'Financial statement'))} ${safe(period)}</title><style>body{font-family:Arial,sans-serif;color:#0f172a;padding:40px}h1{margin:0}p{color:#64748b}table{border-collapse:collapse;width:100%;margin-top:24px}td,th{border-bottom:1px solid #e2e8f0;padding:10px;text-align:left}td:last-child,th:last-child{text-align:right}.total{font-weight:700;background:#f8fafc}.note{font-size:12px;margin-top:20px}@media print{button{display:none}}</style></head><body><h1>Ferova One · ${safe(tr('Estado financiero básico', 'Basic financial statement'))}</h1><p>${safe(tr('Periodo', 'Period'))}: ${safe(period)} · ${safe(tr('Generado', 'Generated'))}: ${safe(new Date(statement.generatedAt).toLocaleString(intlLocale(locale)))}</p><table><thead><tr><th>${safe(tr('Sección', 'Section'))}</th><th>${safe(tr('Concepto', 'Item'))}</th><th>${safe(tr('Valor', 'Amount'))}</th></tr></thead><tbody>${rows}</tbody></table>${statement.fiscalNotice ? `<p class="note">${safe(statement.fiscalNotice)}</p>` : ''}<p class="note">${safe(tr('Documento gerencial informativo. No reemplaza estados financieros certificados por un contador.', 'Informational management document. It does not replace financial statements certified by an accountant.'))}</p><button onclick="window.print()">${safe(tr('Guardar como PDF / imprimir', 'Save as PDF / print'))}</button></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) toastErr(tr('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes e inténtalo de nuevo.', 'Your browser blocked the print window. Allow pop-ups and try again.'));
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const syncToSheets = async () => {
    const token = getAccessToken();
    if (!token) {
      toastErr(tr('Conecta nuevamente Google desde Ajustes para guardar este estado en Sheets. El acceso no se conserva en el navegador por seguridad.', 'Reconnect Google from Settings to save this statement to Sheets. Access is not kept in the browser for security.'));
      return;
    }
    setSyncing(true);
    try {
      await syncFinancialStatementToSheets(token, statement);
      toastOk(tr('Estado financiero guardado en la pestaña EstadoFinanciero de tu Google Sheet.', 'Financial statement saved to the EstadoFinanciero tab of your Google Sheet.'));
    } catch (error: any) {
      toastErr(`${tr('No se pudo guardar en Sheets', 'Could not save to Sheets')}: ${error?.message || error}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{tr('Estado financiero básico', 'Basic financial statement')}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">{tr('Vista gerencial de resultados y pagos reales. Puedes llevarla a Sheets, Excel o PDF.', 'Management view of results and actual payments. You can take it to Sheets, Excel or PDF.')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={syncToSheets} disabled={syncing}><FileSpreadsheet className="h-4 w-4" />{syncing ? tr('Guardando…', 'Saving…') : tr('Guardar en Sheets', 'Save to Sheets')}</button>
            <button type="button" className={buttonClass} onClick={downloadCsv}><Download className="h-4 w-4" />{tr('Descargar para Excel', 'Download for Excel')}</button>
            <button type="button" className={buttonClass} onClick={printStatement}><Printer className="h-4 w-4" />{tr('PDF / imprimir', 'PDF / print')}</button>
          </div>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="py-2">{tr('Sección', 'Section')}</th><th>{tr('Concepto', 'Item')}</th><th className="text-right">{tr('Valor', 'Amount')}</th></tr></thead>
            <tbody>{statement.rows.map((row) => <tr key={`${row.section}-${row.concept}`} className={`border-b border-slate-100 ${row.total ? 'bg-slate-50 font-bold text-slate-950' : 'text-slate-700'}`}><td className="py-2 text-xs text-slate-500">{row.section}</td><td>{row.concept}</td><td className={`text-right ${row.amount < 0 ? 'text-red-600' : ''}`}>{formatCop(row.amount)}</td></tr>)}</tbody>
          </table>
        </div>
        {statement.fiscalNotice && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">{statement.fiscalNotice}</p>}
        <p className="mt-4 text-[11px] text-slate-400">{tr('Documento gerencial informativo; no reemplaza estados financieros certificados.', 'Informational management document; it does not replace certified financial statements.')}</p>
      </section>
    </div>
  );
}
