import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import type { PaidTier, Periodo } from "../../lib/planService";
import { planIntentPath } from "../../lib/planIntent";
import { planIsPurchasable } from "../../lib/whop";
import { trackEvent } from "../../lib/analytics";
import { AppLink, AppNotice } from "../../i18n/AppLink";
import { useLocale, useTr } from "../../i18n/locale";
import { localizedFreePlan, localizedPlans } from "../../i18n/plans";

const details: Record<PaidTier, { description: string; features: string[] }> = {
  medio: {
    description: "Controla todo tu negocio: caja, cobros, impuestos y cuánto te deja cada cliente.",
    features: [
      "Hasta 10 clientes activos",
      "Finanzas completas: caja, cuentas por cobrar y por pagar",
      "Impuestos: IVA, alertas DIAN y UVT",
      "Rentabilidad por cliente y por servicio",
      "Google Calendar y Google Sheets",
      "150 consultas de IA al mes · 2 usuarios",
    ],
  },
  pro: {
    description: "Vende y crece con equipo: CRM, WhatsApp, varias empresas y reportes ejecutivos.",
    features: [
      "Clientes ilimitados",
      "Todo lo incluido en Intermedio",
      "CRM, pipeline y citas",
      "Marketing ROI, WhatsApp y Apollo",
      "Varias empresas y reportes CEO",
      "1.000 consultas de IA al mes · 5 usuarios",
    ],
  },
};

const detailsEn: typeof details = {
  medio: {
    description: "Run your whole business: cash, collections, taxes and what each client really leaves you.",
    features: [
      "Up to 10 active clients",
      "Full finances: cash, receivables and payables",
      "Taxes (Colombia): VAT, DIAN alerts and UVT",
      "Profitability by client and by service",
      "Google Calendar and Google Sheets",
      "150 AI questions a month · 2 users",
    ],
  },
  pro: {
    description: "Sell and grow as a team: CRM, WhatsApp, multiple companies and executive reports.",
    features: [
      "Unlimited clients",
      "Everything in Intermedio",
      "CRM, pipeline and appointments",
      "Marketing ROI, WhatsApp and Apollo",
      "Multiple companies and CEO reports",
      "1,000 AI questions a month · 5 users",
    ],
  },
};

export function LandingPricing() {
  const tr = useTr();
  const locale = useLocale();
  const free = localizedFreePlan(locale);
  const planDetails = locale === "en" ? detailsEn : details;
  const [period, setPeriod] = useState<Periodo>("mensual");
  const sectionRef = useRef<HTMLDivElement>(null);
  const plans = localizedPlans(locale);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          trackEvent("pricing_view", { path: "/", source: "landing_redesign" });
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={sectionRef}>
      <div className="fo-billing" role="group" aria-label={tr("Período de facturación", "Billing period")}>
        <button
          type="button"
          aria-pressed={period === "mensual"}
          onClick={() => setPeriod("mensual")}
        >
          {tr("Mensual", "Monthly")}
        </button>
        <button type="button" aria-pressed={period === "anual"} onClick={() => setPeriod("anual")}>
          {tr("Anual", "Annual")} <span>{tr("Hasta", "Up to")} {Math.max(...plans.map((p) => p.ahorroAnualPct))}% {tr("menos", "off")}</span>
        </button>
      </div>
      <div className="fo-pricing-grid">
        <article className="fo-plan">
          <div className="fo-plan-top">
            <span>{free.etiqueta}</span>
          </div>
          <h3>{free.nombre}</h3>
          <p>{free.promesa}</p>
          <div className="fo-price">
            <span>USD</span>
            <strong>0</strong>
            <span>{tr("/ mes", "/ month")}</span>
          </div>
          <p className="fo-billing-detail">
            {tr("Sin tarjeta y sin fecha de vencimiento.", "No card and no expiry date.")}
            <br />
            {tr("Subes de plan cuando lo necesites.", "Upgrade when you need to.")}
          </p>
          <AppLink
            className="fo-button fo-button-outline"
            onClick={() => trackEvent("pricing_cta", { path: "/", plan: "free", periodo: period, source: "landing_redesign" })}
          >
            {tr("Empezar gratis", "Start for free")}
            <ArrowRight size={16} aria-hidden="true" />
          </AppLink>
          <AppNotice />
          <ul>
            {free.incluye.map((feature) => (
              <li key={feature}>
                <Check size={16} aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </article>
        {plans.map((plan) => (
          <article key={plan.id} className={`fo-plan ${plan.destacado ? "fo-plan-featured" : ""}`}>
            <div className="fo-plan-top">
              <span>{plan.etiqueta}</span>
              {plan.destacado && <b>{tr("Recomendado", "Recommended")}</b>}
            </div>
            <h3>{plan.nombre}</h3>
            <p>{planDetails[plan.id].description}</p>
            <div className="fo-price">
              <span>USD</span>
              <strong>{period === "anual" ? plan.precioAnualMes : plan.precioMensual}</strong>
              <span>{tr("/ mes", "/ month")}</span>
            </div>
            <p className="fo-billing-detail">
              {period === "anual"
                ? tr(`USD ${plan.precioAnualTotal} al año · ahorro de ${plan.ahorroAnualPct}%.`, `USD ${plan.precioAnualTotal} a year · you save ${plan.ahorroAnualPct}%.`)
                : tr("Facturación mensual.", "Billed monthly.")}
              <br />
              {tr("Cancelas cuando quieras.", "Cancel anytime.")}
            </p>
            {planIsPurchasable(plan.id, period) ? (
            <AppLink
              className={`fo-button ${plan.destacado ? "fo-button-primary" : "fo-button-outline"}`}
              to={planIntentPath({ plan: plan.id, periodo: period })}
              onClick={() =>
                trackEvent("pricing_cta", {
                  path: "/",
                  plan: plan.id,
                  periodo: period,
                  source: "landing_redesign",
                })
              }
            >
              {tr("Elegir", "Choose")} {plan.nombre}
              <ArrowRight size={16} aria-hidden="true" />
            </AppLink>
            ) : (
              <button type="button" disabled aria-disabled="true" className="fo-button fo-button-outline" style={{ cursor: "not-allowed", opacity: 0.6 }}>
                {tr("Próximamente", "Coming soon")}
              </button>
            )}
            <AppNotice />
            <ul>
              {planDetails[plan.id].features.map((feature) => (
                <li key={feature}>
                  <Check size={16} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p className="fo-pricing-note">
        {tr("Empiezas gratis, sin tarjeta. Precios en USD antes de impuestos; el pago se procesa con Whop.", "You start free, no card needed. Prices in USD before taxes; payments are processed by Whop.")}
        <br />
        {tr("Si cancelas un plan de pago, tu cuenta vuelve al plan Gratis con todos tus datos.", "If you cancel a paid plan, your account goes back to Free with all your data.")}{" "}
        <Link to="/precios">
          {tr("Ver detalles de los planes", "See plan details")} <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </p>
    </div>
  );
}
