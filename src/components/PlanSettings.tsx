import { SubscriptionManagement } from './billing/SubscriptionManagement';
import { useState } from 'react';
import { CreditCard, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { SubscriptionInfo } from '../lib/supabase';
import { PAID_TIERS, type PaidTier, type PlanId } from '../lib/planService';
import { requestUpgrade } from '../lib/planGate';
import { openBillingPortal } from '../lib/billingActions';
import { errMsg, useToast } from './ui/toast';
import { useLocale, useTr } from '../i18n/locale';
import { intlLocale } from '../i18n/appLocale';
import { localizedFreePlan, localizedPlans } from '../i18n/plans';

// Configuración → Plan y suscripción: qué plan tiene la cuenta, en qué estado
// y los dos botones que importan: cambiar de plan (abre el modal de planes y,
// desde ahí, el checkout de Whop) y administrar el pago (portal de Whop).

const NOMBRES: Record<string, [string, string]> = {
  free: ['Gratis', 'Free'], medio: ['Medio', 'Medio'], pro: ['Pro', 'Pro'], basico: ['Básico', 'Basic'], intermedio: ['Intermedio', 'Intermediate'], full: ['Full', 'Full'],
  projects: ['Proyectos', 'Projects'], finance: ['Finanzas', 'Finance'], financiero: ['Finanzas', 'Finance'], planner: ['Planner', 'Planner'], crm: ['Ventas', 'Sales'], crm_ventas: ['Ventas', 'Sales'], completo: ['Todo incluido', 'All included'], custom: ['Personalizado', 'Custom'],
};

function fecha(iso: string, locale: 'es' | 'en') {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function PlanSettings({ plan, subscription, isTeam, onChanged }: { user: User; plan: PlanId; subscription: SubscriptionInfo; isTeam: boolean; onChanged: () => void }) {
  const tr = useTr();
  const locale = useLocale();
  const { error: toastErr } = useToast();
  const [busy, setBusy] = useState(false);
  const catalog = localizedPlans(locale);
  const FREE_PLAN_SUMMARY = localizedFreePlan(locale);
  const actual = catalog.find((p) => p.id === plan);
  const enPrueba = subscription.estado === 'trial';
  const pagando = subscription.estado === 'active' || enPrueba;
  const diasRestantes = subscription.trial_ends_at ? Math.max(0, Math.ceil((new Date(subscription.trial_ends_at).getTime() - Date.now()) / 86_400_000)) : null;
  const periodo = subscription.periodo === 'anual' ? 'anual' : 'mensual';
  const precio = actual ? (periodo === 'anual' ? tr(`USD ${actual.precioAnualTotal} al año (USD ${actual.precioAnualMes}/mes)`, `USD ${actual.precioAnualTotal} per year (USD ${actual.precioAnualMes}/month)`) : tr(`USD ${actual.precioMensual}/mes`, `USD ${actual.precioMensual}/month`)) : null;

  const estadoTexto = isTeam
    ? tr('Cuenta del equipo Ferova: sin cobro.', 'Ferova team account: no charge.')
    : subscription.estado === 'courtesy'
      ? tr('Acceso de cortesía: sin cobro mientras dure.', 'Courtesy access: no charge while it lasts.')
      : enPrueba && subscription.trial_ends_at
        ? `${tr('En prueba · termina el', 'On trial · ends on')} ${fecha(subscription.trial_ends_at, locale)}${diasRestantes !== null ? ` (${diasRestantes === 0 ? tr('hoy', 'today') : diasRestantes === 1 ? tr('queda 1 día', '1 day left') : tr(`quedan ${diasRestantes} días`, `${diasRestantes} days left`)})` : ''}.`
        : subscription.estado === 'active'
          ? tr('Suscripción activa con Whop. Abajo ves la renovación.', 'Active subscription with Whop. You can see the renewal below.')
          : subscription.estado === 'expired'
            ? tr('Tu suscripción terminó: estás en el plan Gratis y tus datos siguen intactos.', 'Your subscription ended: you are on the Free plan and your data is intact.')
            : tr('Plan Gratis, sin cobro.', 'Free plan, no charge.');

  const cambiarPlan = () => {
    const siguiente: PaidTier = plan === 'medio' || plan === 'basico' ? 'pro' : 'medio';
    requestUpgrade({ motivo: plan === 'free' ? tr('Elige tu plan', 'Choose your plan') : tr('Cambia de plan', 'Change your plan'), planSugerido: (PAID_TIERS as readonly string[]).includes(plan) || plan === 'basico' ? siguiente : 'medio', periodo });
  };

  const administrarPago = async () => {
    setBusy(true);
    try {
      await openBillingPortal('overview');
    } catch (e) {
      toastErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">{tr('Plan y suscripción', 'Plan and subscription')}</h2>
        <p className="mt-1 text-sm text-slate-500">{tr('Tu plan de Ferova One y cómo se cobra.', 'Your Ferova One plan and how it is billed.')}</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{tr('Plan actual', 'Current plan')}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900">{actual?.nombre ?? (NOMBRES[plan] ? tr(...NOMBRES[plan]) : plan)}</p>
            {actual && <p className="text-xs text-slate-500">{actual.etiqueta} · {precio}{enPrueba ? tr(' después de la prueba', ' after the trial') : ''}</p>}
            {plan === 'free' && <p className="text-xs text-slate-500">{FREE_PLAN_SUMMARY.etiqueta} · USD 0</p>}
            <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${enPrueba ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}><Sparkles className="h-3 w-3" /> {estadoTexto}</p>
          </div>
          {!isTeam && subscription.estado !== 'courtesy' && (
            <div className="flex flex-col gap-2 sm:items-end">
              <button type="button" onClick={cambiarPlan} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${plan === 'free' ? 'bg-slate-900 text-white hover:bg-slate-800' : 'border border-slate-200 text-slate-800 hover:bg-slate-50'}`}><RefreshCw className="h-4 w-4" /> {plan === 'free' ? tr('Mejorar plan', 'Upgrade plan') : tr('Cambiar plan', 'Change plan')}</button>
              {pagando && (
                <button type="button" onClick={administrarPago} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                  {tr('Método de pago y facturas', 'Payment method and invoices')}
                </button>
              )}
            </div>
          )}
        </div>
        {(actual?.incluye ?? (plan === 'free' ? FREE_PLAN_SUMMARY.incluye : null)) && (
          <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
            {(actual?.incluye ?? FREE_PLAN_SUMMARY.incluye).map((f) => <li key={f} className="text-xs text-slate-600">· {f}</li>)}
          </ul>
        )}
      </div>

      {(pagando || subscription.estado === 'expired') && !isTeam && <SubscriptionManagement onChanged={onChanged} />}
    </div>
  );
}
