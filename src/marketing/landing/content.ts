export const HOME_TITLE = "Deja de adivinar cuánto cobrar";
export const HOME_DESCRIPTION =
  "Ferova One ayuda a freelancers y profesionales independientes a conocer sus costos, organizar sus proyectos y fijar tarifas rentables. Empieza gratis, sin tarjeta.";
export const HOME_FAQ = [
  {
    question: "¿Para quién está diseñada Ferova One?",
    answer:
      "Para freelancers y profesionales independientes que venden servicios y necesitan organizar sus proyectos, controlar sus finanzas y entender la rentabilidad de lo que hacen. También sirve a pequeñas agencias con equipo y varias empresas (plan Pro).",
  },
  {
    question: "¿Cuál es la diferencia entre los planes?",
    answer:
      "Son acumulativos y crecen con tus clientes. Gratis (hasta 3 clientes y 3 proyectos) te da CRM y proyectos. Intermedio (hasta 10, USD 29 al mes) suma finanzas completas, impuestos, rentabilidad por cliente y Google. Full (ilimitado, USD 50 al mes) añade ventas (pipeline y citas), WhatsApp, varias empresas, reportes ejecutivos y equipo.",
  },
  {
    question: "¿Cómo funciona el plan Gratis?",
    answer:
      "Creas tu cuenta sin registrar tarjeta y usas Ferova One con hasta 3 clientes y 3 proyectos, sin fecha de vencimiento. Cuando necesites más, subes a Intermedio o Full desde Configuración → Plan y suscripción y sigues con todo lo que ya cargaste.",
  },
  {
    question: "¿Puedo cambiar de plan?",
    answer:
      "Sí, desde la app. Al pagar el plan nuevo, el anterior se cancela automáticamente.",
  },
  {
    question: "¿Puedo contratar un plan anual?",
    answer:
      "Sí. El plan anual tiene un 30 % de descuento sobre el mensual y se factura una vez al año.",
  },
  {
    question: "¿La plataforma incluye inteligencia artificial?",
    answer:
      "Sí, desde Intermedio: el asistente responde con tus datos reales y el Smart Planner prioriza tus tareas. Intermedio incluye 150 consultas al mes al asistente y Full 1.000. La IA es una ayuda para decidir: revisa sus cifras antes de actuar.",
  },
  {
    question: "¿Puedo cancelar mi suscripción?",
    answer:
      "Cuando quieras, desde Configuración → Plan y suscripción (la gestión se abre en Whop). No hay permanencia; el acceso sigue hasta el final del período pagado y después tu cuenta vuelve al plan Gratis.",
  },
  {
    question: "¿Qué ocurre con mis datos si no continúo?",
    answer:
      "Si cancelas, tu cuenta vuelve al plan Gratis y los datos permanecen guardados. Puedes descargarlos o pedir la eliminación de tu cuenta desde la app; las condiciones están en la Política de Privacidad.",
  },
];

const HOME_FAQ_EN: typeof HOME_FAQ = [
  {
    question: "Who is Ferova One designed for?",
    answer:
      "Freelancers and independent professionals who sell services and need to organize projects, control their finances and understand how profitable their work is. It also fits small agencies with a team and several companies (Full plan).",
  },
  {
    question: "What is the difference between the plans?",
    answer:
      "They build on each other and grow with your client list. Free (up to 3 clients and 3 projects) gives you CRM and projects. Intermedio (up to 10, USD 29 a month) adds full finances, taxes, per-client profitability and Google. Full (unlimited, USD 50 a month) adds sales (pipeline and appointments), WhatsApp, multiple companies, executive reports and your team.",
  },
  {
    question: "How does the Free plan work?",
    answer:
      "You create your account without a card and use Ferova One with up to 3 clients and 3 projects, with no expiry date. When you need more, you upgrade to Intermedio or Full from the plan and subscription settings and keep everything you already added.",
  },
  {
    question: "Can I change plans?",
    answer:
      "Yes, from inside the app. When you pay for the new plan, the previous one is cancelled automatically.",
  },
  {
    question: "Is there an annual plan?",
    answer:
      "Yes. Annual billing is 30% cheaper than paying monthly and is charged once a year.",
  },
  {
    question: "Does the platform include AI?",
    answer:
      "Yes, from Intermedio up: the assistant answers using your real data and Smart Planner prioritizes your tasks. Intermedio includes 150 assistant queries a month and Full 1,000. AI helps you decide: check its figures before acting.",
  },
  {
    question: "Can I cancel my subscription?",
    answer:
      "Any time, from the plan and subscription settings (billing opens in Whop). There is no lock-in: you keep access until the end of the paid period and then your account returns to the Free plan.",
  },
  {
    question: "What happens to my data if I stop?",
    answer:
      "If you cancel, your account returns to the Free plan and your data stays saved. You can download it or request deletion of your account from the app; the terms are in the Privacy Policy.",
  },
];

export function getHomeContent(locale: "es" | "en") {
  return locale === "en"
    ? {
        title: "Stop guessing what to charge",
        description: "Ferova One helps freelancers and independent professionals know their costs, organize projects and set profitable rates. Start free, no card needed.",
        faq: HOME_FAQ_EN,
      }
    : { title: HOME_TITLE, description: HOME_DESCRIPTION, faq: HOME_FAQ };
}
