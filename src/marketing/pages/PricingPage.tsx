import { useEffect } from 'react';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { Reveal } from '../components/Reveal';
import { PlanPricingTable } from '../components/PlanPricingTable';
import { FounderOffer, founderOfferActive } from '../components/FounderOffer';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { trackEvent } from '../../lib/analytics';
import { PLAN_PRICES_USD } from '../../lib/planService';
import { useTr } from '../../i18n/locale';

// Gratis / Medio / Pro (nov 2026). Los precios viven en planService
// (PLAN_PRICES_USD) y deben coincidir con los planes creados en Whop.

const FAQ = [
  { q: '¿El plan Gratis tiene fecha de vencimiento?', a: 'No. Lo usas el tiempo que quieras, sin tarjeta, con hasta 2 clientes activos. Cuando necesitas más, subes de plan desde la app y no pierdes nada de lo que ya cargaste.' },
  { q: '¿Qué pasa cuando tengo más clientes de los que permite mi plan?', a: 'La app te lo dice en el momento de activar el cliente que sobra y te muestra el plan que alcanza (3 clientes → Medio; 11 → Pro). Los clientes que ya tienes no se tocan.' },
  { q: '¿Puedo cambiar de plan después?', a: 'Sí, desde dentro de la app. Al pagar el plan nuevo, el anterior se cancela automáticamente.' },
  { q: '¿Qué pasa con mis datos si cancelo?', a: 'Se quedan guardados. Tu cuenta vuelve al plan Gratis y, si vuelves a un plan de pago, sigues exactamente donde ibas. Tus datos siguen siendo tuyos.' },
  { q: '¿Hay permanencia mínima?', a: 'No. Mensual o anual, cancelas cuando quieras, sin penalidades. El acceso se mantiene hasta el fin del periodo pagado.' },
  { q: '¿El precio incluye impuestos?', a: 'El precio mostrado es antes de impuestos. El pago se procesa con Whop, que muestra el total exacto según tu país antes de pagar.' },
];

const FAQ_EN = [
  { q: "Does the Free plan expire?", a: "No. Use it as long as you like, no card required, with up to 2 active clients. When you need more, upgrade from inside the app and keep everything you have already added." },
  { q: "What happens when I have more clients than my plan allows?", a: "The app tells you the moment you try to activate the extra client and shows you the plan that fits (3 clients → Medio; 11 → Pro). Your existing clients are not touched." },
  { q: "Can I change plans later?", a: "Yes, from inside the app. When you pay for the new plan, the old one is cancelled automatically." },
  { q: "What happens to my data if I cancel?", a: "It stays saved. Your account goes back to the Free plan and, if you return to a paid plan, you pick up exactly where you left off. Your data is still yours." },
  { q: "Is there a minimum term?", a: "No. Monthly or annual, cancel whenever you want with no penalties. You keep access until the end of the period you paid for." },
  { q: "Does the price include taxes?", a: "Prices shown are before taxes. Payment is processed by Whop, which shows the exact total for your country before you pay." },
];

export default function PricingPage() {
  const tr = useTr();
  const faq = tr(FAQ, FAQ_EN);
  useEffect(() => { trackEvent('pricing_view', { path: '/precios' }); }, []);
  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] text-[#1f1b16] font-sans">
      <SeoHead
        title={tr("Precios: plan Gratis para siempre, planes de pago desde USD 20", "Pricing: Free plan forever, paid plans from USD 20")}
        description={tr("Empieza gratis sin tarjeta. Medio a USD 20 y Pro a USD 50 al mes, con 30 % de ahorro en el plan anual. Sin permanencia.", "Start free, no card required. Medio is USD 20 and Pro USD 50 per month, with 30% off on annual billing. No lock-in.")}
        path="/precios"
        jsonLd={[
          softwareApplicationSchema({ price: String(PLAN_PRICES_USD.medio.mensual), priceCurrency: 'USD' }),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Precios", "Pricing"), path: '/precios' }]),
        ]}
      />
      <MarketingHeader />

      <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <Reveal>
          <h1 className="font-display text-3xl font-bold text-[#1f1b16] sm:text-4xl">{tr("Empieza gratis. Paga cuando tu negocio lo pida.", "Start free. Pay when your business needs it.")}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-[#57524a]">{tr("Planes que crecen con tus clientes: hasta 2 gratis, hasta 10 en Medio o ilimitados en Pro. Sin tarjeta para empezar. Anual con 30 % de ahorro, sin permanencia.", "Plans that grow with your client list: up to 2 for free, up to 10 on Medio, or unlimited on Pro. No card needed to start. Save 30% on annual billing, with no lock-in.")}</p>
        </Reveal>
        {founderOfferActive() && (
          <Reveal className="mt-10">
            <FounderOffer />
          </Reveal>
        )}
        <Reveal className="mt-10">
          <PlanPricingTable source="/precios" />
        </Reveal>

        <Reveal className="mx-auto mt-16 max-w-2xl text-left">
          <h2 className="text-center font-display text-2xl font-semibold text-[#1f1b16]">{tr("Preguntas frecuentes sobre el precio", "Pricing FAQ")}</h2>
          <div className="mt-6 space-y-3">
            {faq.map((item) => (
              <details key={item.q} className="group rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4">
                <summary className="cursor-pointer list-none font-medium text-[#1f1b16]">
                  <span className="flex items-center justify-between">
                    {item.q}
                    <span className="ml-4 text-[#a39a8a] transition group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm text-[#57524a]">{item.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>

      <MarketingFooter />
    </div>
  );
}
