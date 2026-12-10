// Textos de los planes por idioma para las páginas públicas. Los precios, topes y
// permisos salen siempre de planService: aquí solo se traduce la copia.
import { FREE_PLAN_SUMMARY, getPlanCatalog, type PaidTier } from "../lib/planService";
import type { Locale } from "./locale";

const FREE_EN = {
  nombre: "Free",
  etiqueta: "Up to 3 clients and 3 projects",
  promesa: "Organize your clients and projects without paying anything.",
  incluye: [
    "Up to 3 clients and 3 projects",
    "CRM: contacts and sales follow-up",
    "Projects with time tracking and timer",
    "No card and no expiry",
  ],
};

const PAID_EN: Record<PaidTier, { etiqueta: string; para: string; promesa: string; incluye: string[] }> = {
  medio: {
    etiqueta: "Up to 10 active clients",
    para: "For freelancers who want to run their whole business: cash, collections, taxes and what each client really leaves them.",
    promesa: "Know what each client leaves you, what to charge and when taxes are due.",
    incluye: [
      "Up to 10 active clients",
      "Everything in Free (CRM and Projects) without the 3-client cap",
      "Cash and banks, receivables, payables and budget",
      "Taxes (Colombia): VAT, DIAN alerts and UVT",
      "Profitability by client and by service",
      "Unlimited projects · Google Calendar and Sheets backup",
      "AI assistant: 150 questions a month · Business memory",
      "2 users",
    ],
  },
  pro: {
    etiqueta: "Unlimited clients",
    para: "For small agencies that sell, have a team and run one or several companies.",
    promesa: "Sell, collect and see all your companies on a single dashboard.",
    incluye: [
      "Unlimited clients",
      "Everything in Intermedio",
      "Sales: CRM, pipeline and appointments",
      "Marketing ROI · WhatsApp, bot and Apollo",
      "CEO reports, business health and MRR goals",
      "Multiple companies / holding",
      "AI assistant: 1,000 questions a month",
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
