// Textos de los planes por idioma para las páginas públicas. Los precios, topes y
// permisos salen siempre de planService: aquí solo se traduce la copia.
import { FREE_PLAN_SUMMARY, getPlanCatalog, type PaidTier } from "../lib/planService";
import type { Locale } from "./locale";

const FREE_EN = {
  nombre: "Free",
  etiqueta: "Up to 2 active clients",
  promesa: "Know whether each service makes or loses money.",
  incluye: [
    "Up to 2 active clients and unlimited services",
    "Income, payments and costs: 30 entries a month",
    "Profitability and break-even point per service",
    "1 project with time tracking and timer",
    "Planner: 15 tasks a week",
    "AI assistant: 10 questions a month",
    "Professional profile with a shareable link",
  ],
};

const PAID_EN: Record<PaidTier, { etiqueta: string; para: string; promesa: string; incluye: string[] }> = {
  medio: {
    etiqueta: "Up to 10 active clients",
    para: "For freelancers who want to run their whole business: cash, collections, taxes and what each client really leaves them.",
    promesa: "Know what each client leaves you, what to charge and when taxes are due.",
    incluye: [
      "Up to 10 active clients",
      "Everything in Free, with no caps on entries or tasks",
      "Cash and banks, receivables, payables and budget",
      "Taxes (Colombia): VAT, DIAN alerts and UVT",
      "Profitability by client and by service",
      "Unlimited projects · Google Calendar and Sheets backup",
      "AI assistant: 150 questions a month · Business memory",
      "Professional profile on Google and in the client search",
      "2 users",
    ],
  },
  pro: {
    etiqueta: "Unlimited clients",
    para: "For small agencies that sell, have a team and run one or several companies.",
    promesa: "Sell, collect and see all your companies on a single dashboard.",
    incluye: [
      "Unlimited clients",
      "Everything in Medio",
      "Sales: CRM, pipeline and appointments",
      "Marketing ROI · WhatsApp, bot and Apollo",
      "CEO reports, business health and MRR goals",
      "Multiple companies / holding",
      "AI assistant: 1,000 questions a month",
      "Pro profile: a page per service, testimonials and a link to your site",
      "5 users with permissions",
    ],
  },
};

export function localizedFreePlan(locale: Locale) {
  return locale === "en" ? { ...FREE_PLAN_SUMMARY, ...FREE_EN } : FREE_PLAN_SUMMARY;
}

export function localizedPlans(locale: Locale) {
  const plans = getPlanCatalog();
  return locale === "en" ? plans.map((plan) => ({ ...plan, ...PAID_EN[plan.id] })) : plans;
}
