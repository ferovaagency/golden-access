import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { type Periodo } from '../../lib/planService';
import { planIntentPath } from '../../lib/planIntent';
import { planIsPurchasable } from '../../lib/whop';
import { trackEvent } from '../../lib/analytics';
import { useLocale, useTr } from '../../i18n/locale';
import { localizedFreePlan, localizedPlans } from '../../i18n/plans';
import { AppLink, AppNotice } from '../../i18n/AppLink';

// Tabla de planes (Gratis, Medio, Pro) con interruptor mensual/anual (−30 %).
// La usa /precios; el modal de upgrade dentro de la app tiene la suya. Medio va
// destacado: es el plan que queremos que la mayoría elija. El botón de un plan
// de pago lleva el plan y el periodo en la URL (/app?plan=…&periodo=…): la app
// lo guarda y, al entrar, abre el checkout de Whop con ese plan.

export function PlanPricingTable({ source = '/' }: { source?: string }) {
  const [periodo, setPeriodo] = useState<Periodo>('mensual');
  const tr = useTr();
  const locale = useLocale();
  const free = localizedFreePlan(locale);
  const planes = localizedPlans(locale);
  const ahorro = Math.max(...planes.map((p) => p.ahorroAnualPct));
  return (
    <div>
      <div className="mx-auto flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
        <button type="button" onClick={() => setPeriodo('mensual')} className={`rounded-full px-4 py-1.5 transition ${periodo === 'mensual' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}>{tr("Mensual", "Monthly")}</button>
        <button type="button" onClick={() => setPeriodo('anual')} className={`rounded-full px-4 py-1.5 transition ${periodo === 'anual' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}>{tr("Anual ", "Annual ")}<span className={periodo === 'anual' ? 'text-amber-300' : 'text-emerald-600'}>−{ahorro} %</span></button>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="relative flex flex-col rounded-3xl border border-slate-200 bg-slate-50 p-6 text-left">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{free.etiqueta}</p>
          <h3 className="mt-1 font-serif text-2xl text-slate-900">{free.nombre}</h3>
          <div className="mt-4 flex items-baseline gap-1">
            <span className="font-serif text-4xl text-slate-900">{tr("USD 0", "USD 0")}</span>
            <span className="text-sm text-slate-500">{tr("/ mes", "/ month")}</span>
          </div>
          <p className="mt-1 min-h-[2.5rem] text-xs text-slate-500">{tr("Sin tarjeta y sin fecha de vencimiento.", "No card required, no expiry date.")}</p>
          <p className="mt-3 text-sm text-slate-700">{free.promesa}</p>
          <ul className="mt-4 flex-1 space-y-2">
            {free.incluye.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}</li>
            ))}
          </ul>
          <AppLink
            to="/app"
            onClick={() => trackEvent('pricing_cta', { path: source, plan: 'free', periodo })}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-900 ring-1 ring-slate-300 hover:bg-slate-100"
          >
            {tr("Empezar gratis ", "Start free ")}<ArrowRight className="h-4 w-4" />
          </AppLink>
          <AppNotice className="mt-2 text-center text-xs text-slate-500" />
          <p className="mt-2 text-center text-[11px] text-slate-400">{tr("Subes de plan cuando lo necesites.", "Upgrade whenever you need to.")}</p>
        </div>
        {planes.map((plan, index) => {
          const precio = periodo === 'anual' ? plan.precioAnualMes : plan.precioMensual;
          return (
            <motion.div
              key={plan.id}
              className={`relative flex flex-col rounded-3xl border p-6 text-left ${plan.destacado ? 'border-amber-400 bg-white shadow-[0_22px_55px_rgba(245,158,11,.18)] md:-translate-y-2' : 'border-slate-200 bg-slate-50'}`}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: plan.destacado ? -8 : 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.35, delay: index * 0.07, ease: 'easeOut' }}
            >
              {plan.destacado && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-semibold text-white shadow">{tr("Más elegido", "Most popular")}</span>}
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{plan.etiqueta}</p>
              <h3 className="mt-1 font-serif text-2xl text-slate-900">{plan.nombre}</h3>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="font-serif text-4xl text-slate-900">USD {precio}</span>
                <span className="text-sm text-slate-500">{tr("/ mes", "/ month")}</span>
              </div>
              <p className="mt-1 min-h-[2.5rem] text-xs text-slate-500">
                {periodo === 'anual' ? tr(`USD ${plan.precioAnualTotal} facturados una vez al año (ahorras ${plan.ahorroAnualPct} %).`, `USD ${plan.precioAnualTotal} billed once a year (you save ${plan.ahorroAnualPct}%).`) : tr("Facturado cada mes.", "Billed monthly.")}{tr(" Cancelas cuando quieras.", " Cancel anytime.")}
              </p>
              <p className="mt-3 text-sm text-slate-700">{plan.para}</p>
              <ul className="mt-4 flex-1 space-y-2">
                {plan.incluye.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}</li>
                ))}
              </ul>
              {planIsPurchasable(plan.id as 'medio' | 'pro', periodo) ? (
                <AppLink
                  to={planIntentPath({ plan: plan.id, periodo })}
                  onClick={() => trackEvent('pricing_cta', { path: source, plan: plan.id, periodo })}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium ${plan.destacado ? 'bg-amber-500 text-white hover:bg-amber-600' : 'bg-slate-900 text-white hover:bg-slate-800'}`}
                >
                  {tr("Elegir ", "Choose ")}{plan.nombre} <ArrowRight className="h-4 w-4" />
                </AppLink>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="mt-6 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-slate-200 px-5 py-3 text-sm font-medium text-slate-500"
                >
                  {tr("Próximamente", "Coming soon")}
                </button>
              )}
              <AppNotice className="mt-2 text-center text-xs text-slate-500" />
              <p className="mt-2 text-center text-[11px] text-slate-400">{tr("Pago seguro con Whop. Si cancelas, vuelves al plan Gratis.", "Secure payment with Whop. If you cancel, you go back to the Free plan.")}</p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
