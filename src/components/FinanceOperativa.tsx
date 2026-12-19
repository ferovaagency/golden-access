import { Fragment, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { AppData } from '../types';
import { listPaymentMethods, createPaymentMethod, deletePaymentMethod, updatePaymentMethod, type PaymentMethod, type PaymentMethodType } from '../lib/paymentMethodsService';
import { listAccounts, createAccount, deleteAccount, updateAccount, type FinanceAccount, type AccountType } from '../lib/accountsService';
import { listDebts, listDebtPayments, createDebt, deleteDebt, updateDebt, addDebtPayment, debtBalance, type Debt, type DebtPayment, type DebtStatus } from '../lib/debtsService';
import { listReceivables, listReceivablePayments, createReceivable, deleteReceivable, updateReceivable, addReceivablePayment, receivableBalance, type Receivable, type ReceivablePayment, type ReceivableStatus } from '../lib/receivablesService';
import { listPayables, createPayable, deletePayable, updatePayable, registerPayablePayment, payableDifference, type Payable, type PayableStatus } from '../lib/payablesService';
import { listBudget, upsertBudgetLine, deleteBudgetLine, seedBudget, type BudgetLine } from '../lib/budgetService';
import { buildCashflow, type CashflowSnapshot } from '../lib/cashflowService';
import { calculateWeightedReceivable } from '../lib/engine/financialEngine';
import { convertToCop } from '../lib/calculations';
import { Loader2, Plus, Trash2, AlertTriangle, RefreshCcw, Edit2, X, ExternalLink } from 'lucide-react';
import ComprobanteUpload from './ComprobanteUpload';
import { getAccessToken } from '../lib/supabase';
import { syncPayablesToSheets, syncReceivablesToSheets } from '../lib/sheetsService';
import FinancialStatement from './FinancialStatement';
import { useToast } from './ui/toast';
import { useTr } from '../i18n/locale';

export type SubTab = 'estado' | 'cuentas' | 'metodos' | 'deudas' | 'cobrar' | 'pagar' | 'presupuesto' | 'flujo';

const cardClass = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm';
const inputClass = 'w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
const btnPrimary = 'inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700';
const btnGhost = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50';

function currentPeriodo(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const ALL_TABS: SubTab[] = ['flujo', 'estado', 'cuentas', 'metodos', 'deudas', 'cobrar', 'pagar', 'presupuesto'];

/**
 * Finanzas operativas. Desde nov 2026 el menú la muestra en tres vistas
 * (Caja y bancos, Cobrar y pagar, Estado y presupuesto): cada una pasa el
 * subconjunto de pestañas que le toca en `tabs`. Sin `tabs`, muestra todas.
 */
export default function FinanceOperativa({ user, appData, formatCop, tabs = ALL_TABS, title = 'Finanzas operativas', description = 'Cuentas, deudas, por cobrar, por pagar, presupuesto y flujo de caja en un solo lugar.' }: { user: User; appData: AppData; formatCop: (n: number) => string; tabs?: SubTab[]; title?: string; description?: string }) {
  const tr = useTr();
  const [selected, setTab] = useState<SubTab>(tabs[0]);
  const tab = tabs.includes(selected) ? selected : tabs[0];
  const [periodo, setPeriodo] = useState(currentPeriodo());

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{tr(title, KNOWN_PROP_TEXT[title] ?? title)}</h1>
        <p className="text-sm text-slate-500">{tr(description, KNOWN_PROP_TEXT[description] ?? description)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        {tabs.length > 1 && tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${tab === t ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {tr(labels[t][0], labels[t][1])}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
          <span>{tr('Periodo', 'Period')}</span>
          <input type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs" />
        </div>
      </div>

      {tab === 'flujo' && <FlujoTab userId={user.id} periodo={periodo} appData={appData} formatCop={formatCop} />}
      {tab === 'estado' && <FinancialStatement userId={user.id} appData={appData} period={periodo} formatCop={formatCop} />}
      {tab === 'cuentas' && <AccountsTab userId={user.id} appData={appData} formatCop={formatCop} />}
      {tab === 'metodos' && <PaymentMethodsTab userId={user.id} />}
      {tab === 'deudas' && <DebtsTab userId={user.id} appData={appData} formatCop={formatCop} />}
      {tab === 'cobrar' && <ReceivablesTab userId={user.id} appData={appData} formatCop={formatCop} />}
      {tab === 'pagar' && <PayablesTab userId={user.id} appData={appData} formatCop={formatCop} />}
      {tab === 'presupuesto' && <BudgetTab userId={user.id} appData={appData} periodo={periodo} formatCop={formatCop} />}
    </div>
  );
}

const labels: Record<SubTab, [string, string]> = {
  flujo: ['Flujo de caja', 'Cash flow'],
  estado: ['Estado financiero', 'Financial statement'],
  cuentas: ['Cuentas', 'Accounts'],
  metodos: ['Métodos de pago', 'Payment methods'],
  deudas: ['Deudas', 'Debts'],
  cobrar: ['Por cobrar', 'Accounts receivable'],
  pagar: ['Por pagar', 'Accounts payable'],
  presupuesto: ['Presupuesto', 'Budget'],
};

// Etiquetas de valores guardados (se muestran traducidos, el valor guardado no cambia).
const ACCOUNT_TYPE_LABEL: Record<string, [string, string]> = {
  banco: ['Banco', 'Bank'], efectivo: ['Efectivo', 'Cash'], tarjeta_credito: ['Tarjeta de crédito', 'Credit card'], credito_prestamo: ['Crédito / préstamo', 'Credit / loan'],
};
const METHOD_TYPE_LABEL: Record<string, [string, string]> = {
  credito: ['Crédito', 'Credit'], debito: ['Débito', 'Debit'], efectivo: ['Efectivo', 'Cash'], transferencia: ['Transferencia', 'Transfer'], otro: ['Otro', 'Other'],
};
const STATUS_LABEL: Record<string, [string, string]> = {
  activo: ['activo', 'active'], pagado: ['pagado', 'paid'], en_mora: ['en mora', 'overdue'], cancelado: ['cancelado', 'cancelled'],
  pendiente: ['pendiente', 'pending'], parcial: ['parcial', 'partial'], pagada: ['pagada', 'paid'], vencida: ['vencida', 'overdue'], cancelada: ['cancelada', 'cancelled'],
};
// Textos que App.tsx todavía pasa en español por props.
const KNOWN_PROP_TEXT: Record<string, string> = {
  'Finanzas operativas': 'Operating finances',
  'Cuentas, deudas, por cobrar, por pagar, presupuesto y flujo de caja en un solo lugar.': 'Accounts, debts, receivables, payables, budget and cash flow in one place.',
  'Caja y bancos': 'Cash and banks',
  'Flujo de caja, saldos por cuenta y métodos de pago.': 'Cash flow, balances per account and payment methods.',
  'Cobrar y pagar': 'Receivables and payables',
  'Lo que te deben, lo que debes y tus deudas.': 'What you are owed, what you owe and your debts.',
  'Estado y presupuesto': 'Statement and budget',
  'Estado de resultados del período y presupuesto.': 'Income statement for the period and budget.',
};

/* ------------------ FLUJO ------------------ */
function FlujoTab({ userId, periodo, appData, formatCop }: { userId: string; periodo: string; appData: AppData; formatCop: (n: number) => string }) {
  const tr = useTr();
  const [snap, setSnap] = useState<CashflowSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    buildCashflow(userId, periodo, appData).then(setSnap).finally(() => setLoading(false));
  }, [userId, periodo, appData]);
  if (loading || !snap) return <Loader />;
  const kpis: Array<[string, string, string?]> = [
    [tr('Saldo actual estimado', 'Estimated current balance'), formatCop(snap.saldo_actual)],
    [tr('Caja disponible', 'Available cash'), formatCop(snap.caja_disponible)],
    [tr('Caja proyectada', 'Projected cash'), formatCop(snap.caja_proyectada)],
    [tr('Cobros esperados', 'Expected collections'), formatCop(snap.cobros_esperados)],
    [tr('Ingresos reales (cobros)', 'Actual income (collections)'), formatCop(snap.ingresos_reales)],
    [tr('Cuentas por cobrar', 'Accounts receivable'), formatCop(snap.ingresos_pendientes)],
    [tr('Gastos reales', 'Actual expenses'), formatCop(snap.gastos_reales)],
    [tr('Obligaciones próximas', 'Upcoming obligations'), formatCop(snap.obligaciones_proximas)],
    [tr('Deuda total', 'Total debt'), formatCop(snap.deuda_total)],
  ];
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">{tr('Vista de solo lectura: resume lo que ya cargaste en Cuentas, Deudas, Por cobrar, Por pagar y Presupuesto. No se edita nada aquí — para cambiar un número, ve a la pestaña correspondiente.', 'Read-only view: summarizes what you already loaded in Accounts, Debts, Accounts receivable, Accounts payable and Budget. Nothing is edited here — to change a number, go to the corresponding tab.')}</p>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {kpis.map(([label, value]) => (
          <div key={label} className={cardClass}>
            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">{label}</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{value}</p>
          </div>
        ))}
      </div>
      <div className={cardClass}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-slate-900">{tr('Presupuesto vs. gasto real', 'Budget vs. actual spending')}</h3>
          <span className={`text-xs font-semibold ${Math.abs(snap.desviacion_pct) > 20 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {snap.presupuesto_total > 0 ? `${snap.desviacion_pct >= 0 ? '+' : ''}${snap.desviacion_pct.toFixed(1)}%` : tr('Sin presupuesto', 'No budget')}
          </span>
        </div>
        <div className="text-sm text-slate-600">
          {tr('Presupuesto', 'Budget')}: <strong>{formatCop(snap.presupuesto_total)}</strong> · {tr('Gasto real', 'Actual spending')}: <strong>{formatCop(snap.gastos_reales)}</strong>
        </div>
      </div>
      {snap.alertas.length > 0 && (
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-600" /> {tr('Alertas', 'Alerts')}</h3>
          <ul className="space-y-2">
            {snap.alertas.map((a, i) => (
              <li key={i} className={`text-sm flex items-start gap-2 ${a.severidad === 'alta' ? 'text-red-700' : a.severidad === 'media' ? 'text-amber-700' : 'text-slate-700'}`}>
                <span className="mt-0.5">•</span> {a.mensaje}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------ ACCOUNTS ------------------ */
function AccountsTab({ userId, appData, formatCop }: { userId: string; appData: AppData; formatCop: (n: number) => string }) {
  const tr = useTr();
  const [items, setItems] = useState<FinanceAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: '', tipo: 'banco' as AccountType, saldo_inicial: 0, moneda: 'COP', cupo: '', corte_dia: '', pago_dia: '' });
  const reload = () => { setLoading(true); listAccounts(userId).then(setItems).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId]);

  // Movimientos reales por cuenta: lo recibido de ventas asignadas a la cuenta
  // menos lo pagado en egresos asignados a la cuenta (todo en COP).
  const trm = appData.config?.trm ?? 4000;
  const recibidoVenta = (v: AppData['ventas'][number]) => {
    const abonos = v.abonos || [];
    const enMoneda = abonos.length > 0 ? abonos.reduce((s, a) => s + a.monto, 0) : (v.adelanto || 0);
    return convertToCop(enMoneda, v.moneda, trm);
  };
  const saldoActualDe = (accountId: string, saldoInicial: number) => {
    const entradas = (appData.ventas || []).filter((v) => v.account_id === accountId).reduce((s, v) => s + recibidoVenta(v), 0);
    const salidas = (appData.pagosEgresos || []).filter((p) => p.account_id === accountId).reduce((s, p) => s + convertToCop(p.monto, p.moneda, trm), 0);
    return saldoInicial + entradas - salidas;
  };
  const resetForm = () => {
    setEditingId(null);
    setForm({ nombre: '', tipo: 'banco', saldo_inicial: 0, moneda: 'COP', cupo: '', corte_dia: '', pago_dia: '' });
  };
  const save = async () => {
    if (!form.nombre.trim()) return;
    const input = {
      nombre: form.nombre.trim(), tipo: form.tipo, saldo_inicial: Number(form.saldo_inicial) || 0, moneda: form.moneda,
      cupo: form.cupo ? Number(form.cupo) : null, corte_dia: form.corte_dia ? Number(form.corte_dia) : null, pago_dia: form.pago_dia ? Number(form.pago_dia) : null,
      activo: true,
    };
    if (editingId) await updateAccount(editingId, input);
    else await createAccount(userId, input);
    resetForm();
    reload();
  };
  if (loading) return <Loader />;
  return (
    <div className="space-y-4">
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-1">{editingId ? tr('Editar cuenta', 'Edit account') : tr('Nueva cuenta', 'New account')}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr('Dónde vive tu plata: bancos, efectivo, tarjetas de crédito o créditos/préstamos. El saldo inicial es el saldo con el que arrancas a registrar (no hace falta que sea $0). Cupo, día de corte y día de pago solo aplican a tarjetas de crédito.', 'Where your money lives: banks, cash, credit cards or credits/loans. The initial balance is the balance you start recording with (it does not have to be $0). Credit limit, cutoff day and payment day only apply to credit cards.')}</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input className={inputClass} placeholder={tr('Nombre', 'Name')} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <select className={inputClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value as AccountType })}>
            <option value="banco">{tr('Banco', 'Bank')}</option><option value="efectivo">{tr('Efectivo', 'Cash')}</option><option value="tarjeta_credito">{tr('Tarjeta de crédito', 'Credit card')}</option><option value="credito_prestamo">{tr('Crédito / préstamo', 'Credit / loan')}</option>
          </select>
          <input className={inputClass} placeholder={tr('Saldo inicial', 'Initial balance')} type="number" value={form.saldo_inicial} onChange={(e) => setForm({ ...form, saldo_inicial: Number(e.target.value) })} />
          <select className={inputClass} value={form.moneda} onChange={(e) => setForm({ ...form, moneda: e.target.value })}>
            <option>COP</option><option>USD</option>
          </select>
          {form.tipo === 'tarjeta_credito' && (
            <>
              <input className={inputClass} placeholder={tr('Cupo', 'Credit limit')} type="number" value={form.cupo} onChange={(e) => setForm({ ...form, cupo: e.target.value })} />
              <input className={inputClass} placeholder={tr('Día de corte', 'Cutoff day')} type="number" value={form.corte_dia} onChange={(e) => setForm({ ...form, corte_dia: e.target.value })} />
              <input className={inputClass} placeholder={tr('Día de pago', 'Payment day')} type="number" value={form.pago_dia} onChange={(e) => setForm({ ...form, pago_dia: e.target.value })} />
            </>
          )}
          <button onClick={save} className={btnPrimary}>{editingId ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingId ? tr('Guardar', 'Save') : tr('Agregar', 'Add')}</button>
          {editingId && <button onClick={resetForm} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
      </div>
      <div className={cardClass}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Nombre', 'Name')}</th><th>{tr('Tipo', 'Type')}</th><th className="text-right">{tr('Saldo inicial', 'Initial balance')}</th><th className="text-right">{tr('Saldo actual', 'Current balance')}</th><th className="text-right">{tr('Cupo', 'Credit limit')}</th><th></th></tr></thead>
          <tbody>
            {items.map((a) => {
              const saldoActual = saldoActualDe(a.id, a.saldo_inicial);
              return (
              <tr key={a.id} className="border-b border-slate-100">
                <td className="py-2 font-medium">{a.nombre}</td><td className="text-slate-500">{ACCOUNT_TYPE_LABEL[a.tipo] ? tr(...ACCOUNT_TYPE_LABEL[a.tipo]) : a.tipo}</td>
                <td className="text-right">{formatCop(a.saldo_inicial)}</td>
                <td className={`text-right font-semibold ${saldoActual < 0 ? 'text-red-600' : 'text-slate-900'}`}>{formatCop(saldoActual)}</td>
                <td className="text-right">{a.cupo ? formatCop(a.cupo) : '—'}</td>
                <td className="text-right space-x-2">
                  <button onClick={() => { setEditingId(a.id); setForm({ nombre: a.nombre, tipo: a.tipo, saldo_inicial: a.saldo_inicial, moneda: a.moneda, cupo: a.cupo?.toString() || '', corte_dia: a.corte_dia?.toString() || '', pago_dia: a.pago_dia?.toString() || '' }); }} className="text-blue-600 hover:text-blue-700" title={tr('Editar cuenta', 'Edit account')}><Edit2 className="w-4 h-4 inline" /></button>
                  <button onClick={() => deleteAccount(a.id).then(reload)} className="text-red-600 hover:text-red-700" title={tr('Eliminar cuenta', 'Delete account')}><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400 text-sm">{tr('Sin cuentas aún.', 'No accounts yet.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------ PAYMENT METHODS ------------------ */
function PaymentMethodsTab({ userId }: { userId: string }) {
  const tr = useTr();
  const [items, setItems] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: '', tipo: 'transferencia' as PaymentMethodType });
  const reload = () => { setLoading(true); listPaymentMethods(userId).then(setItems).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId]);
  const resetForm = () => { setEditingId(null); setForm({ nombre: '', tipo: 'transferencia' }); };
  const save = async () => {
    if (!form.nombre.trim()) return;
    if (editingId) await updatePaymentMethod(editingId, { ...form, activo: true });
    else await createPaymentMethod(userId, { ...form, activo: true });
    resetForm();
    reload();
  };
  if (loading) return <Loader />;
  return (
    <div className="space-y-4">
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-1">{editingId ? tr('Editar método de pago', 'Edit payment method') : tr('Nuevo método de pago', 'New payment method')}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr('No es lo mismo que "Cuentas": aquí registras CÓMO te pagan o pagas (transferencia, efectivo, tarjeta), no dónde queda la plata. Sirve para etiquetar movimientos y ver por qué medio entra o sale más dinero.', 'This is not the same as "Accounts": here you record HOW you get paid or pay (transfer, cash, card), not where the money ends up. It helps you tag transactions and see which method most money comes in or goes out through.')}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input className={inputClass} placeholder={tr('Nombre (ej. Bancolombia débito)', 'Name (e.g. Bancolombia debit)')} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <select className={inputClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value as PaymentMethodType })}>
            <option value="credito">{tr('Crédito', 'Credit')}</option><option value="debito">{tr('Débito', 'Debit')}</option><option value="efectivo">{tr('Efectivo', 'Cash')}</option><option value="transferencia">{tr('Transferencia', 'Transfer')}</option><option value="otro">{tr('Otro', 'Other')}</option>
          </select>
          <button onClick={save} className={btnPrimary}>{editingId ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingId ? tr('Guardar', 'Save') : tr('Agregar', 'Add')}</button>
          {editingId && <button onClick={resetForm} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
      </div>
      <div className={cardClass}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Nombre', 'Name')}</th><th>{tr('Tipo', 'Type')}</th><th></th></tr></thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id} className="border-b border-slate-100"><td className="py-2 font-medium">{m.nombre}</td><td className="text-slate-500">{METHOD_TYPE_LABEL[m.tipo] ? tr(...METHOD_TYPE_LABEL[m.tipo]) : m.tipo}</td><td className="text-right space-x-2"><button onClick={() => { setEditingId(m.id); setForm({ nombre: m.nombre, tipo: m.tipo }); }} className="text-blue-600" title={tr('Editar método', 'Edit method')}><Edit2 className="w-4 h-4 inline" /></button><button onClick={() => deletePaymentMethod(m.id).then(reload)} className="text-red-600" title={tr('Eliminar método', 'Delete method')}><Trash2 className="w-4 h-4 inline" /></button></td></tr>
            ))}
            {items.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-slate-400 text-sm">{tr('Sin métodos aún.', 'No methods yet.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------ DEBTS ------------------ */
function DebtsTab({ userId, appData, formatCop }: { userId: string; appData: AppData; formatCop: (n: number) => string }) {
  const tr = useTr();
  const [items, setItems] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: '', saldo_inicial: 0, tasa: '', cuotas: '', fecha_corte: '', fecha_limite: '', estado: 'activo' as DebtStatus, moneda: 'COP' });
  // Pago inline por deuda: monto + egreso opcional a enlazar.
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payMonto, setPayMonto] = useState('');
  const [payEgresoId, setPayEgresoId] = useState('');
  const egresosDeuda = [...(appData.pagosEgresos || [])].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const registrarPago = async (debtId: string) => {
    const monto = Number(payMonto);
    if (!monto || monto <= 0) return;
    await addDebtPayment(userId, { debt_id: debtId, fecha: new Date().toISOString().slice(0, 10), monto, pago_egreso_id: payEgresoId || null });
    setPayingId(null); setPayMonto(''); setPayEgresoId('');
    reload();
  };
  const reload = () => { setLoading(true); Promise.all([listDebts(userId), listDebtPayments(userId)]).then(([d, p]) => { setItems(d); setPayments(p); }).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId]);
  const resetForm = () => { setEditingId(null); setForm({ nombre: '', saldo_inicial: 0, tasa: '', cuotas: '', fecha_corte: '', fecha_limite: '', estado: 'activo', moneda: 'COP' }); };
  const save = async () => {
    if (!form.nombre.trim()) return;
    const input = { nombre: form.nombre, saldo_inicial: Number(form.saldo_inicial), tasa: form.tasa ? Number(form.tasa) : null, cuotas: form.cuotas ? Number(form.cuotas) : null, fecha_corte: form.fecha_corte || null, fecha_limite: form.fecha_limite || null, estado: form.estado, moneda: form.moneda };
    if (editingId) await updateDebt(editingId, input);
    else await createDebt(userId, input);
    resetForm();
    reload();
  };
  if (loading) return <Loader />;
  return (
    <div className="space-y-4">
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-1">{editingId ? tr('Editar deuda', 'Edit debt') : tr('Nueva deuda', 'New debt')}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr('Créditos o préstamos que TÚ debes (banco, tarjeta a cuotas, préstamo personal) — no facturas de proveedores, eso va en "Por pagar". Tasa es la tasa de interés mensual (ej. 0.021 = 2.1%). Usa "Pagar" en la tabla para registrar cada abono.', 'Credits or loans that YOU owe (bank, card in installments, personal loan) — not supplier invoices, those go in "Accounts payable". Rate is the monthly interest rate (e.g. 0.021 = 2.1%). Use "Pay" in the table to record each payment.')}</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input className={inputClass} placeholder={tr('Nombre', 'Name')} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          <input className={inputClass} type="number" placeholder={tr('Saldo inicial', 'Initial balance')} value={form.saldo_inicial} onChange={(e) => setForm({ ...form, saldo_inicial: Number(e.target.value) })} />
          <input className={inputClass} type="number" step="0.001" placeholder={tr('Tasa (ej. 0.021)', 'Rate (e.g. 0.021)')} value={form.tasa} onChange={(e) => setForm({ ...form, tasa: e.target.value })} />
          <input className={inputClass} type="number" placeholder={tr('Cuotas', 'Installments')} value={form.cuotas} onChange={(e) => setForm({ ...form, cuotas: e.target.value })} />
          <input className={inputClass} type="date" placeholder={tr('Fecha corte', 'Cutoff date')} value={form.fecha_corte} onChange={(e) => setForm({ ...form, fecha_corte: e.target.value })} />
          <input className={inputClass} type="date" placeholder={tr('Fecha límite', 'Due date')} value={form.fecha_limite} onChange={(e) => setForm({ ...form, fecha_limite: e.target.value })} />
          <button onClick={save} className={btnPrimary}>{editingId ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingId ? tr('Guardar', 'Save') : tr('Agregar', 'Add')}</button>
          {editingId && <button onClick={resetForm} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
      </div>
      <div className={cardClass}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Nombre', 'Name')}</th><th className="text-right">{tr('Saldo', 'Balance')}</th><th className="text-right">{tr('Pagado', 'Paid')}</th><th className="text-right">{tr('Restante', 'Remaining')}</th><th>{tr('Vence', 'Due')}</th><th>{tr('Estado', 'Status')}</th><th></th></tr></thead>
          <tbody>
            {items.map((d) => {
              const bal = debtBalance(d, payments);
              const paid = d.saldo_inicial - bal;
              return (
                <Fragment key={d.id}>
                <tr className="border-b border-slate-100">
                  <td className="py-2 font-medium">{d.nombre}</td>
                  <td className="text-right">{formatCop(d.saldo_inicial)}</td>
                  <td className="text-right text-emerald-700">{formatCop(paid)}</td>
                  <td className="text-right font-semibold">{formatCop(bal)}</td>
                  <td className="text-slate-500">{d.fecha_limite || '—'}</td>
                  <td className="text-slate-500">{STATUS_LABEL[d.estado] ? tr(...STATUS_LABEL[d.estado]) : d.estado}</td>
                  <td className="text-right space-x-2">
                    <button onClick={() => { setEditingId(d.id); setForm({ nombre: d.nombre, saldo_inicial: d.saldo_inicial, tasa: d.tasa?.toString() || '', cuotas: d.cuotas?.toString() || '', fecha_corte: d.fecha_corte || '', fecha_limite: d.fecha_limite || '', estado: d.estado, moneda: d.moneda }); }} className="text-blue-600 text-xs font-semibold" title={tr('Editar deuda', 'Edit debt')}>{tr('Editar', 'Edit')}</button>
                    <button onClick={() => { setPayingId(payingId === d.id ? null : d.id); setPayMonto(''); setPayEgresoId(''); }} className="text-blue-600 hover:text-blue-700 text-xs font-semibold">{tr('Pagar', 'Pay')}</button>
                    <button onClick={() => deleteDebt(d.id).then(reload)} className="text-red-600"><Trash2 className="w-4 h-4 inline" /></button>
                  </td>
                </tr>
                {payingId === d.id && (
                  <tr className="border-b border-slate-100 bg-blue-50/40">
                    <td colSpan={7} className="px-2 py-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700">{tr('Registrar pago de', 'Record payment for')} "{d.nombre}":</span>
                        <input type="number" min="0" value={payMonto} onChange={(e) => setPayMonto(e.target.value)} placeholder={tr('Monto', 'Amount')} className="w-28 rounded border border-slate-200 bg-white px-2 py-1" />
                        {egresosDeuda.length > 0 && (
                          <select value={payEgresoId} onChange={(e) => setPayEgresoId(e.target.value)} className="rounded border border-slate-200 bg-white px-2 py-1" title={tr('Enlaza este pago a un egreso ya registrado (opcional)', 'Link this payment to an expense already recorded (optional)')}>
                            <option value="">{tr('— Enlazar a egreso (opcional) —', '— Link to expense (optional) —')}</option>
                            {egresosDeuda.slice(0, 100).map((eg) => <option key={eg.id} value={eg.id}>{eg.fecha} · {eg.concepto} · {formatCop(eg.monto)}</option>)}
                          </select>
                        )}
                        <button onClick={() => registrarPago(d.id)} className="rounded bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700">{tr('Guardar pago', 'Save payment')}</button>
                        <button onClick={() => { setPayingId(null); setPayMonto(''); setPayEgresoId(''); }} className="rounded border border-slate-200 px-3 py-1 font-semibold text-slate-600 hover:bg-slate-50">{tr('Cancelar', 'Cancel')}</button>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
            {items.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-400 text-sm">{tr('Sin deudas registradas.', 'No debts recorded.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------ RECEIVABLES ------------------ */
function ReceivablesTab({ userId, appData, formatCop }: { userId: string; appData: AppData; formatCop: (n: number) => string }) {
  const tr = useTr();
  const [items, setItems] = useState<Receivable[]>([]);
  const [payments, setPayments] = useState<ReceivablePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ cliente_id: '', factura: '', concepto: '', valor: 0, moneda: 'COP', vencimiento: '', estado: 'pendiente' as ReceivableStatus, documento_url: '', documento_nombre: '', venta_id: '' });
  const reload = () => { setLoading(true); Promise.all([listReceivables(userId), listReceivablePayments(userId)]).then(([r, p]) => { setItems(r); setPayments(p); const token = getAccessToken(); if (token) void syncReceivablesToSheets(token, r).catch((error) => console.error('[FinanceOperativa] Sheets PorCobrar:', error)); }).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId]);
  const resetForm = () => { setEditingId(null); setForm({ cliente_id: '', factura: '', concepto: '', valor: 0, moneda: 'COP', vencimiento: '', estado: 'pendiente', documento_url: '', documento_nombre: '', venta_id: '' }); };

  // Saldo pendiente de una venta del libro (misma lógica que el flujo de caja).
  const ventaSaldo = (v: AppData['ventas'][number]) => {
    const abonos = v.abonos || [];
    const pagado = abonos.length > 0 ? abonos.reduce((s, a) => s + a.monto, 0) : (v.adelanto || 0);
    return Math.max(0, v.cantidad * v.precio_venta_unitario - pagado);
  };
  const ventasDelCliente = (clienteId: string) => (appData.ventas || []).filter((v) => v.cliente_id === clienteId);
  const ventaById = (id?: string | null) => (appData.ventas || []).find((v) => v.id === id);

  const save = async () => {
    if (!form.concepto.trim() || !form.valor) return;
    const input = { cliente_id: form.cliente_id || null, factura: form.factura || null, concepto: form.concepto, valor: form.valor, moneda: form.moneda, vencimiento: form.vencimiento || null, estado: form.estado, documento_url: form.documento_url || null, documento_nombre: form.documento_nombre || null, venta_id: form.venta_id || null };
    if (editingId) await updateReceivable(editingId, input);
    else await createReceivable(userId, input);
    resetForm();
    reload();
  };
  if (loading) return <Loader />;
  const activeReceivables = items.filter((r) => r.estado !== 'cancelada' && r.estado !== 'pagada');
  const totalSaldo = activeReceivables.reduce((sum, r) => sum + receivableBalance(r, payments), 0);
  const totalCobroEsperado = activeReceivables.reduce((sum, r) => {
    const bal = receivableBalance(r, payments);
    return sum + calculateWeightedReceivable({ saldo: bal, vencimiento: r.vencimiento || null, cancelada: false }).cobroEsperado;
  }, 0);
  return (
    <div className="space-y-4">
      {activeReceivables.length > 0 && (
        <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
          <span className="text-slate-600">{tr('Saldo total pendiente', 'Total outstanding balance')}: <strong className="text-slate-900">{formatCop(totalSaldo)}</strong></span>
          <span className="text-slate-600">{tr('Cobro esperado (ponderado por antigüedad)', 'Expected collection (weighted by age)')}: <strong className="text-blue-700">{formatCop(totalCobroEsperado)}</strong></span>
          <span className="text-slate-400">{tr('Sección 4.7 del manual: pondera cada saldo por su probabilidad de cobro según qué tan vencido está — no es una promesa, es una estimación.', 'Manual section 4.7: weights each balance by its collection probability based on how overdue it is — it is not a promise, it is an estimate.')}</span>
        </div>
      )}
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-1">{editingId ? tr('Editar cuenta por cobrar', 'Edit account receivable') : tr('Nueva cuenta por cobrar', 'New account receivable')}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr('Plata que un cliente te debe (factura emitida, aún sin pagar). Usa "Abonar" en la tabla cuando el cliente pague parcial o total — el saldo se recalcula solo.', 'Money a client owes you (invoice issued, not yet paid). Use "Add payment" in the table when the client pays partially or in full — the balance recalculates automatically.')}</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <select className={inputClass} value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value, venta_id: '' })}>
            <option value="">{tr('— Cliente —', '— Client —')}</option>
            {appData.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          {form.cliente_id && ventasDelCliente(form.cliente_id).length > 0 && (
            <select
              className={inputClass}
              value={form.venta_id}
              title={tr('Vincula esta cuenta por cobrar a una venta ya registrada: el saldo saldrá de la venta y no se contará dos veces.', 'Link this account receivable to a sale already recorded: the balance will come from the sale and will not be counted twice.')}
              onChange={(e) => {
                const v = ventaById(e.target.value);
                if (v) setForm({ ...form, venta_id: v.id, concepto: form.concepto || `${v.servicio_nombre} — ${v.cliente_nombre}`, valor: v.cantidad * v.precio_venta_unitario, moneda: v.moneda });
                else setForm({ ...form, venta_id: '' });
              }}
            >
              <option value="">{tr('— Vincular a venta (opcional) —', '— Link to sale (optional) —')}</option>
              {ventasDelCliente(form.cliente_id).map((v) => (
                <option key={v.id} value={v.id}>{v.fecha} · {v.servicio_nombre} · {tr('saldo', 'balance')} {formatCop(ventaSaldo(v))}</option>
              ))}
            </select>
          )}
          <input className={inputClass} placeholder={tr('Factura #', 'Invoice #')} value={form.factura} onChange={(e) => setForm({ ...form, factura: e.target.value })} />
          <input className={inputClass} placeholder={tr('Concepto', 'Concept')} value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} />
          <input className={inputClass} type="number" placeholder={tr('Valor', 'Amount')} value={form.valor} onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })} />
          <input className={inputClass} type="date" value={form.vencimiento} onChange={(e) => setForm({ ...form, vencimiento: e.target.value })} />
          <select className={inputClass} value={form.moneda} onChange={(e) => setForm({ ...form, moneda: e.target.value })}><option>COP</option><option>USD</option></select>
          <div className="md:col-span-2">
            <ComprobanteUpload currentUrl={form.documento_url} currentNombre={form.documento_nombre} label={tr('Subir factura a Drive', 'Upload invoice to Drive')} onUploaded={(url, nombre) => setForm({ ...form, documento_url: url, documento_nombre: nombre })} />
          </div>
          <button onClick={save} className={btnPrimary}>{editingId ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingId ? tr('Guardar', 'Save') : tr('Agregar', 'Add')}</button>
          {editingId && <button onClick={resetForm} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
      </div>
      <div className={cardClass}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Cliente', 'Client')}</th><th>{tr('Concepto', 'Concept')}</th><th className="text-right">{tr('Valor', 'Amount')}</th><th className="text-right">{tr('Saldo', 'Balance')}</th><th className="text-right">{tr('Cobro esperado', 'Expected collection')}</th><th>{tr('Vence', 'Due')}</th><th>{tr('Estado', 'Status')}</th><th></th></tr></thead>
          <tbody>
            {items.map((r) => {
              const linkedVenta = ventaById(r.venta_id);
              const bal = linkedVenta ? ventaSaldo(linkedVenta) : receivableBalance(r, payments);
              const cli = appData.clientes.find((c) => c.id === r.cliente_id)?.nombre || '—';
              const isActive = r.estado !== 'cancelada' && r.estado !== 'pagada';
              const weighted = isActive ? calculateWeightedReceivable({ saldo: bal, vencimiento: r.vencimiento || null, cancelada: false }) : null;
              return (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2">{cli}</td>
                  <td className="font-medium">
                    {r.concepto}
                    {linkedVenta && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700 align-middle" title={tr('Vinculada a una venta: el saldo viene de la venta y no se cuenta dos veces.', 'Linked to a sale: the balance comes from the sale and is not counted twice.')}>🔗 {tr('venta', 'sale')}</span>}
                  </td>
                  <td className="text-right">{formatCop(r.valor)}</td>
                  <td className="text-right font-semibold">{formatCop(bal)}</td>
                  <td className="text-right text-blue-700" title={weighted ? `${(weighted.probabilidad * 100).toFixed(0)}% ${tr('de probabilidad de cobro', 'collection probability')}` : undefined}>
                    {weighted ? formatCop(weighted.cobroEsperado) : '—'}
                  </td>
                  <td className="text-slate-500">{r.vencimiento || '—'}</td>
                  <td className="text-slate-500">{STATUS_LABEL[r.estado] ? tr(...STATUS_LABEL[r.estado]) : r.estado}</td>
                  <td className="text-right space-x-2">
                    {r.documento_url && <a href={r.documento_url} target="_blank" rel="noreferrer" className="text-emerald-600" title={r.documento_nombre || tr('Ver factura en Drive', 'View invoice in Drive')}><ExternalLink className="w-4 h-4 inline" /></a>}
                    <button onClick={() => { setEditingId(r.id); setForm({ cliente_id: r.cliente_id || '', factura: r.factura || '', concepto: r.concepto, valor: r.valor, moneda: r.moneda, vencimiento: r.vencimiento || '', estado: r.estado, documento_url: r.documento_url || '', documento_nombre: r.documento_nombre || '', venta_id: r.venta_id || '' }); }} className="text-blue-600 text-xs font-semibold">{tr('Editar', 'Edit')}</button>
                    {linkedVenta ? (
                      <span className="text-slate-400 text-xs" title={tr('Registra el cobro en Ventas (abonos). El saldo aquí se actualiza solo.', 'Record the collection in Sales (payments). The balance here updates automatically.')}>{tr('Cobro en Ventas', 'Collected in Sales')}</span>
                    ) : (
                      <button onClick={async () => {
                        const monto = Number(prompt(tr('Monto del abono:', 'Payment amount:')) || '0');
                        if (monto > 0) { await addReceivablePayment(userId, { receivable_id: r.id, fecha: new Date().toISOString().slice(0, 10), monto }); reload(); }
                      }} className="text-blue-600 text-xs font-semibold">{tr('Abonar', 'Add payment')}</button>
                    )}
                    <button onClick={() => deleteReceivable(r.id).then(reload)} className="text-red-600"><Trash2 className="w-4 h-4 inline" /></button>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-slate-400 text-sm">{tr('Sin cuentas por cobrar.', 'No accounts receivable.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------ PAYABLES ------------------ */
function PayablesTab({ userId, appData, formatCop }: { userId: string; appData: AppData; formatCop: (n: number) => string }) {
  const tr = useTr();
  const [items, setItems] = useState<Payable[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ proveedor: '', factura: '', concepto: '', valor: 0, moneda: 'COP', vencimiento: '', estado: 'pendiente' as PayableStatus, documento_url: '', documento_nombre: '', pago_egreso_id: '' });
  const reload = () => { setLoading(true); listPayables(userId).then((rows) => { setItems(rows); const token = getAccessToken(); if (token) void syncPayablesToSheets(token, rows).catch((error) => console.error('[FinanceOperativa] Sheets PorPagar:', error)); }).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId]);
  const resetForm = () => { setEditingId(null); setForm({ proveedor: '', factura: '', concepto: '', valor: 0, moneda: 'COP', vencimiento: '', estado: 'pendiente', documento_url: '', documento_nombre: '', pago_egreso_id: '' }); };

  const egresoById = (id?: string | null) => (appData.pagosEgresos || []).find((e) => e.id === id);
  const egresosOrdenados = [...(appData.pagosEgresos || [])].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

  const save = async () => {
    if (!form.proveedor.trim() || !form.valor) return;
    const egreso = egresoById(form.pago_egreso_id);
    const base = { proveedor: form.proveedor, factura: form.factura || null, concepto: form.concepto || null, valor: form.valor, moneda: form.moneda, vencimiento: form.vencimiento || null, estado: form.estado, documento_url: form.documento_url || null, documento_nombre: form.documento_nombre || null, pago_egreso_id: form.pago_egreso_id || null };
    // Si se vincula a un egreso ya registrado, la cuenta queda saldada por él.
    const input = egreso ? { ...base, estado: 'pagada' as PayableStatus, monto_pagado: egreso.monto, fecha_pago_real: egreso.fecha } : base;
    if (editingId) await updatePayable(editingId, input);
    else await createPayable(userId, input);
    resetForm();
    reload();
  };
  if (loading) return <Loader />;
  return (
    <div className="space-y-4">
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-1">{editingId ? tr('Editar cuenta por pagar', 'Edit account payable') : tr('Nueva cuenta por pagar', 'New account payable')}</h3>
        <p className="text-xs text-slate-500 mb-3">{tr('Plata que TÚ le debes a un proveedor o contratista (factura recibida, aún sin pagar) — no es una deuda tuya con un banco, eso va en "Deudas". Usa "Pagar" en la tabla cuando la liquides.', 'Money YOU owe a supplier or contractor (invoice received, not yet paid) — this is not your debt with a bank, that goes in "Debts". Use "Pay" in the table when you settle it.')}</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input className={inputClass} placeholder={tr('Proveedor', 'Supplier')} value={form.proveedor} onChange={(e) => setForm({ ...form, proveedor: e.target.value })} />
          {egresosOrdenados.length > 0 && (
            <select
              className={inputClass}
              value={form.pago_egreso_id}
              title={tr('Vincula esta cuenta por pagar a un pago/egreso ya registrado: queda saldada y no se cuenta dos veces.', 'Link this account payable to a payment/expense already recorded: it gets settled and is not counted twice.')}
              onChange={(e) => {
                const eg = egresoById(e.target.value);
                if (eg) setForm({ ...form, pago_egreso_id: eg.id, proveedor: form.proveedor || eg.concepto, concepto: form.concepto || eg.concepto, valor: eg.monto, moneda: eg.moneda });
                else setForm({ ...form, pago_egreso_id: '' });
              }}
            >
              <option value="">{tr('— Vincular a pago/egreso (opcional) —', '— Link to payment/expense (optional) —')}</option>
              {egresosOrdenados.slice(0, 100).map((eg) => (
                <option key={eg.id} value={eg.id}>{eg.fecha} · {eg.concepto} · {formatCop(eg.monto)}</option>
              ))}
            </select>
          )}
          <input className={inputClass} placeholder={tr('Factura #', 'Invoice #')} value={form.factura} onChange={(e) => setForm({ ...form, factura: e.target.value })} />
          <input className={inputClass} placeholder={tr('Concepto', 'Concept')} value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} />
          <input className={inputClass} type="number" placeholder={tr('Valor', 'Amount')} value={form.valor} onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })} />
          <input className={inputClass} type="date" value={form.vencimiento} onChange={(e) => setForm({ ...form, vencimiento: e.target.value })} />
          <select className={inputClass} value={form.moneda} onChange={(e) => setForm({ ...form, moneda: e.target.value })}><option>COP</option><option>USD</option></select>
          <div className="md:col-span-2">
            <ComprobanteUpload currentUrl={form.documento_url} currentNombre={form.documento_nombre} label={tr('Subir factura o soporte a Drive', 'Upload invoice or supporting document to Drive')} onUploaded={(url, nombre) => setForm({ ...form, documento_url: url, documento_nombre: nombre })} />
          </div>
          <button onClick={save} className={btnPrimary}>{editingId ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingId ? tr('Guardar', 'Save') : tr('Agregar', 'Add')}</button>
          {editingId && <button onClick={resetForm} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
      </div>
      <div className={cardClass}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Proveedor', 'Supplier')}</th><th>{tr('Concepto', 'Concept')}</th><th className="text-right">{tr('Valor', 'Amount')}</th><th className="text-right">{tr('Pagado', 'Paid')}</th><th className="text-right">{tr('Diferencia', 'Difference')}</th><th>{tr('Vence', 'Due')}</th><th>{tr('Estado', 'Status')}</th><th></th></tr></thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id} className="border-b border-slate-100">
                <td className="py-2 font-medium">
                  {p.proveedor}
                  {p.pago_egreso_id && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700 align-middle" title={tr('Vinculada a un pago/egreso: no se cuenta dos veces.', 'Linked to a payment/expense: not counted twice.')}>🔗 {tr('egreso', 'expense')}</span>}
                </td>
                <td className="text-slate-500">{p.concepto || '—'}</td>
                <td className="text-right">{formatCop(p.valor)}</td>
                <td className="text-right">{p.monto_pagado != null ? formatCop(p.monto_pagado) : '—'}</td>
                <td className={`text-right ${payableDifference(p) !== 0 ? 'text-amber-600 font-semibold' : ''}`}>{p.monto_pagado != null ? formatCop(payableDifference(p)) : '—'}</td>
                <td className="text-slate-500">{p.vencimiento || '—'}</td>
                <td className="text-slate-500">{STATUS_LABEL[p.estado] ? tr(...STATUS_LABEL[p.estado]) : p.estado}</td>
                <td className="text-right space-x-2">
                  {p.documento_url && <a href={p.documento_url} target="_blank" rel="noreferrer" className="text-emerald-600" title={p.documento_nombre || tr('Ver factura en Drive', 'View invoice in Drive')}><ExternalLink className="w-4 h-4 inline" /></a>}
                  <button onClick={() => { setEditingId(p.id); setForm({ proveedor: p.proveedor, factura: p.factura || '', concepto: p.concepto || '', valor: p.valor, moneda: p.moneda, vencimiento: p.vencimiento || '', estado: p.estado, documento_url: p.documento_url || '', documento_nombre: p.documento_nombre || '', pago_egreso_id: p.pago_egreso_id || '' }); }} className="text-blue-600 text-xs font-semibold">{tr('Editar', 'Edit')}</button>
                  {p.pago_egreso_id ? (
                    <span className="text-slate-400 text-xs" title={tr('Saldada con un pago/egreso ya registrado.', 'Settled with a payment/expense already recorded.')}>{tr('Pagada (egreso)', 'Paid (expense)')}</span>
                  ) : (
                    <button onClick={async () => {
                      const monto = Number(prompt(tr('Monto pagado:', 'Amount paid:'), String(p.valor)) || '0');
                      // Registrar el pago crea además el egreso correspondiente:
                      // el dinero sale de verdad y el resultado de caja tiene
                      // que verlo.
                      if (monto > 0) { await registerPayablePayment(userId, p, monto, new Date().toISOString().slice(0, 10)); reload(); }
                    }} className="text-blue-600 text-xs font-semibold">{tr('Pagar', 'Pay')}</button>
                  )}
                  <button onClick={() => deletePayable(p.id).then(reload)} className="text-red-600"><Trash2 className="w-4 h-4 inline" /></button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-slate-400 text-sm">{tr('Sin cuentas por pagar.', 'No accounts payable.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------ BUDGET ------------------ */
function BudgetTab({ userId, appData, periodo, formatCop }: { userId: string; appData: AppData; periodo: string; formatCop: (n: number) => string }) {
  const tr = useTr();
  const { success: toastOk } = useToast();
  const [items, setItems] = useState<BudgetLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingLine, setEditingLine] = useState<BudgetLine | null>(null);
  const [form, setForm] = useState({ categoria: '', monto_presupuestado: 0 });
  const reload = () => { setLoading(true); listBudget(userId, periodo).then(setItems).finally(() => setLoading(false)); };
  useEffect(() => { reload(); }, [userId, periodo]);

  const trm = appData.config?.trm ?? 4000;
  const norm = (s: string) => (s || '').trim().toLocaleLowerCase('es');

  // GASTO REAL del periodo por categoría (pagos/egresos registrados, en COP).
  const realPorCategoria = new Map<string, number>();
  (appData.pagosEgresos || []).forEach((p) => {
    if ((p.fecha || '').slice(0, 7) !== periodo) return;
    const cop = convertToCop(p.monto, p.moneda, trm);
    realPorCategoria.set(norm(p.categoria), (realPorCategoria.get(norm(p.categoria)) || 0) + cop);
  });

  // PLANEADO = costos fijos comprometidos (Otros Gastos Operacionales fijos +
  // herramientas SaaS) reflejados en las líneas de presupuesto, más lo que la
  // usuaria fije a mano. Aquí solo leemos las líneas ya guardadas.
  const totalPlaneado = items.reduce((s, b) => s + b.monto_presupuestado, 0);
  const usedCats = new Set(items.map((b) => norm(b.categoria)));
  const totalReal = Array.from(realPorCategoria.values()).reduce((s, v) => s + v, 0);
  const sinPresupuesto = Array.from(realPorCategoria.entries()).filter(([cat, val]) => val > 0 && !usedCats.has(cat));
  const dif = totalPlaneado - totalReal;

  const realDe = (cat: string) => realPorCategoria.get(norm(cat)) || 0;

  // SUGERENCIAS interpretativas.
  const sugerencias: { tono: 'malo' | 'bueno' | 'info'; texto: string }[] = [];
  items.forEach((b) => {
    const real = realDe(b.categoria);
    if (b.monto_presupuestado > 0 && real > b.monto_presupuestado * 1.05) {
      sugerencias.push({ tono: 'malo', texto: tr(`Te pasaste en "${b.categoria}": planeaste ${formatCop(b.monto_presupuestado)} y llevas ${formatCop(real)} (${Math.round((real / b.monto_presupuestado - 1) * 100)}% de más). Recorta aquí o súbele el presupuesto si es real.`, `You went over on "${b.categoria}": you planned ${formatCop(b.monto_presupuestado)} and you are at ${formatCop(real)} (${Math.round((real / b.monto_presupuestado - 1) * 100)}% over). Cut back here or raise the budget if it is real.`) });
    } else if (b.monto_presupuestado > 0 && real < b.monto_presupuestado * 0.5) {
      sugerencias.push({ tono: 'bueno', texto: tr(`En "${b.categoria}" solo usaste ${Math.round((real / b.monto_presupuestado) * 100)}% de lo planeado. Puedes reasignar ${formatCop(b.monto_presupuestado - real)} a lo que sí mueve la aguja.`, `In "${b.categoria}" you only used ${Math.round((real / b.monto_presupuestado) * 100)}% of what you planned. You can reallocate ${formatCop(b.monto_presupuestado - real)} to what really moves the needle.`) });
    }
  });
  sinPresupuesto.forEach(([cat, val]) => {
    const original = (appData.pagosEgresos || []).find((p) => norm(p.categoria) === cat);
    sugerencias.push({ tono: 'info', texto: tr(`Estás gastando ${formatCop(val)} en "${original?.categoria || cat}" sin presupuesto. Agrégale una línea para controlarlo.`, `You are spending ${formatCop(val)} on "${original?.categoria || cat}" with no budget. Add a line to keep it under control.`) });
  });
  if (totalReal > 0) {
    const top = Array.from(realPorCategoria.entries()).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] / totalReal > 0.4) {
      const orig = (appData.pagosEgresos || []).find((p) => norm(p.categoria) === top[0]);
      sugerencias.push({ tono: 'info', texto: tr(`El ${Math.round((top[1] / totalReal) * 100)}% de tu gasto real del mes se va en "${orig?.categoria || top[0]}". ¿Es tu mejor inversión?`, `${Math.round((top[1] / totalReal) * 100)}% of your actual spending this month goes to "${orig?.categoria || top[0]}". Is it your best investment?`) });
    }
  }
  if (totalPlaneado > 0) {
    sugerencias.push(dif >= 0
      ? { tono: 'bueno', texto: tr(`Vas ${formatCop(dif)} por DEBAJO del presupuesto del mes. Buen control.`, `You are ${formatCop(dif)} UNDER this month's budget. Good control.`) }
      : { tono: 'malo', texto: tr(`Vas ${formatCop(-dif)} por ENCIMA del presupuesto del mes. Ojo con el cierre.`, `You are ${formatCop(-dif)} OVER this month's budget. Watch the month-end close.`) });
  }

  const pctEjec = totalPlaneado > 0 ? Math.round((totalReal / totalPlaneado) * 100) : 0;

  if (loading) return <Loader />;
  return (
    <div className="space-y-4">
      {/* Resumen planeado vs real */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className={cardClass}><p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{tr('Planeado', 'Planned')}</p><p className="text-lg font-bold text-slate-900">{formatCop(totalPlaneado)}</p></div>
        <div className={cardClass}><p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{tr('Real (mes)', 'Actual (month)')}</p><p className="text-lg font-bold text-slate-900">{formatCop(totalReal)}</p></div>
        <div className={cardClass}><p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{tr('Diferencia', 'Difference')}</p><p className={`text-lg font-bold ${dif >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{dif >= 0 ? '+' : '−'}{formatCop(Math.abs(dif))}</p></div>
        <div className={cardClass}><p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{tr('Ejecución', 'Execution')}</p><p className={`text-lg font-bold ${pctEjec > 100 ? 'text-red-600' : 'text-slate-900'}`}>{pctEjec}%</p></div>
      </div>

      {/* Sugerencias interpretativas */}
      {sugerencias.length > 0 && (
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-2">{tr('Sugerencias del presupuesto', 'Budget suggestions')}</h3>
          <ul className="space-y-1.5">
            {sugerencias.map((s, i) => (
              <li key={i} className={`text-sm flex items-start gap-2 ${s.tono === 'malo' ? 'text-red-700' : s.tono === 'bueno' ? 'text-emerald-700' : 'text-slate-700'}`}>
                <span className="mt-0.5">{s.tono === 'malo' ? '⚠' : s.tono === 'bueno' ? '✓' : '💡'}</span>{s.texto}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-semibold text-slate-900">{tr('Presupuesto', 'Budget')} {periodo}</h3>
          <button onClick={async () => { const n = await seedBudget(userId, appData, periodo); toastOk(tr(`Sembradas ${n} categorías desde tus datos reales.`, `Seeded ${n} categories from your actual data.`)); reload(); }} className={btnGhost}><RefreshCcw className="w-3.5 h-3.5" /> {tr('Sembrar desde datos reales', 'Seed from actual data')}</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">{tr(`Cuánto planeas gastar por categoría este mes. "Real" es lo que ya llevas gastado (pagos/egresos registrados en ${periodo}). "Sembrar desde datos reales" crea una línea por cada categoría de gasto que ya tienes registrada.`, `How much you plan to spend per category this month. "Actual" is what you have already spent (payments/expenses recorded in ${periodo}). "Seed from actual data" creates a line for each expense category you have already recorded.`)}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
          <input className={inputClass} placeholder={tr('Categoría', 'Category')} value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} />
          <input className={inputClass} type="number" placeholder={tr('Monto presupuestado', 'Budgeted amount')} value={form.monto_presupuestado} onChange={(e) => setForm({ ...form, monto_presupuestado: Number(e.target.value) })} />
          <button onClick={async () => {
            if (!form.categoria.trim()) return;
            if (editingLine && editingLine.categoria !== form.categoria) await deleteBudgetLine(editingLine.id);
            await upsertBudgetLine(userId, { periodo, categoria: form.categoria, monto_presupuestado: form.monto_presupuestado, moneda: 'COP', origen: 'manual' });
            setForm({ categoria: '', monto_presupuestado: 0 });
            setEditingLine(null);
            reload();
          }} className={btnPrimary}>{editingLine ? <Edit2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />} {editingLine ? tr('Guardar cambios', 'Save changes') : tr('Guardar', 'Save')}</button>
          {editingLine && <button onClick={() => { setEditingLine(null); setForm({ categoria: '', monto_presupuestado: 0 }); }} className={btnGhost}><X className="w-3.5 h-3.5" /> {tr('Cancelar', 'Cancel')}</button>}
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200"><th className="py-2">{tr('Categoría', 'Category')}</th><th className="text-right">{tr('Planeado', 'Planned')}</th><th className="text-right">{tr('Real', 'Actual')}</th><th className="text-right">{tr('Dif.', 'Diff.')}</th><th className="w-24">{tr('Uso', 'Usage')}</th><th></th></tr></thead>
          <tbody>
            {items.map((b) => {
              const real = realDe(b.categoria);
              const d = b.monto_presupuestado - real;
              const pct = b.monto_presupuestado > 0 ? Math.min(Math.round((real / b.monto_presupuestado) * 100), 999) : 0;
              const over = b.monto_presupuestado > 0 && real > b.monto_presupuestado;
              return (
                <tr key={b.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{b.categoria}</td>
                  <td className="text-right">{formatCop(b.monto_presupuestado)}</td>
                  <td className="text-right">{formatCop(real)}</td>
                  <td className={`text-right ${d >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{d >= 0 ? '' : '−'}{formatCop(Math.abs(d))}</td>
                  <td>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full ${over ? 'bg-red-500' : pct > 85 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <span className={`text-[10px] ${over ? 'text-red-600' : 'text-slate-400'}`}>{pct}%</span>
                  </td>
                  <td className="text-right space-x-2"><button onClick={() => { setEditingLine(b); setForm({ categoria: b.categoria, monto_presupuestado: b.monto_presupuestado }); }} className="text-blue-600" title={tr('Editar presupuesto', 'Edit budget')}><Edit2 className="w-4 h-4 inline" /></button><button onClick={() => deleteBudgetLine(b.id).then(reload)} className="text-red-600" title={tr('Eliminar presupuesto', 'Delete budget')}><Trash2 className="w-4 h-4 inline" /></button></td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400 text-sm">{tr('Sin presupuesto para este periodo. Usa "Sembrar desde datos reales" para empezar.', 'No budget for this period. Use "Seed from actual data" to get started.')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Loader() {
  return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-600" /></div>;
}
