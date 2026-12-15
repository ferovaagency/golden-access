// Clusteres iniciales (Manual_Landing_Blog_SEO_Ferova_One, sec. 5.3).
export interface Category {
  slug: string;
  name: string;
  pillarTitle: string;
  description: string;
  intro: string;
}

export const CATEGORIES: Category[] = [
  {
    slug: 'rentabilidad',
    name: 'Rentabilidad',
    pillarTitle: 'Cómo saber si tu negocio es rentable',
    description: 'Costo por hora, margen, punto de equilibrio y flujo de caja para saber qué parte de tu negocio realmente gana dinero.',
    intro: "Aquí encuentras guías para entender cuánto te cuesta cada hora de trabajo, qué margen deja cada servicio y cuándo tu negocio cubre sus gastos. Sirve si eres freelancer o dueño de una pyme y quieres decidir tus precios con números, no con intuición.",
  },
  {
    slug: 'operacion',
    name: 'Operación',
    pillarTitle: 'Sistema operativo para pequeñas empresas',
    description: 'Centralizar proyectos, indicadores y automatización para operar sin depender de la memoria ni de diez herramientas sueltas.',
    intro: "Artículos sobre cómo ordenar proyectos, tareas e indicadores en un solo lugar. Están pensados para equipos pequeños que hoy dependen de la memoria, chats y hojas de cálculo, y quieren una operación más predecible y fácil de delegar.",
  },
  {
    slug: 'ventas',
    name: 'Ventas',
    pillarTitle: 'CRM para pequeñas empresas',
    description: 'Pipeline, seguimiento, propuestas y costo de adquisición para que ninguna oportunidad se enfríe por falta de sistema.',
    intro: "Contenido para organizar tus oportunidades comerciales: cómo armar un pipeline, hacer seguimiento a tiempo y medir cuánto te cuesta conseguir un cliente. Útil para freelancers y agencias pequeñas que venden sin un equipo comercial dedicado.",
  },
  {
    slug: 'productividad',
    name: 'Productividad',
    pillarTitle: 'Planificación empresarial con IA',
    description: 'Brain dump, energía, trabajo profundo y bloques protegidos para planear el día según cómo realmente rindes.',
    intro: "Ideas prácticas para planear tu semana según tu energía y no solo según tu lista de pendientes. Verás cómo vaciar la cabeza con un brain dump, proteger bloques de trabajo profundo y repartir tareas de forma realista.",
  },
  {
    slug: 'ia-empresarial',
    name: 'IA empresarial',
    pillarTitle: 'IA con datos reales del negocio',
    description: 'Qué significa que un asistente use el contexto real de tu negocio, sus límites y cómo se diferencia de un chatbot genérico.',
    intro: "Explicamos qué cambia cuando un asistente de IA trabaja con los datos reales de tu negocio y no con respuestas genéricas. Revisamos usos concretos, sus límites y por qué conviene validar las cifras importantes antes de decidir.",
  },
  {
    slug: 'finanzas-colombia',
    name: 'Finanzas Colombia',
    pillarTitle: 'Control financiero para small business',
    description: 'IVA, egresos, reservas y alertas tributarias para pequeñas empresas colombianas. Contenido conceptual -- confirma cifras con tu contador.',
    intro: "Conceptos de finanzas para pequeños negocios y freelancers en Colombia: IVA, retención, egresos, reservas y alertas tributarias. Es contenido educativo y de apoyo, así que confirma siempre las cifras y decisiones con tu contador.",
  },
];

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

const CATEGORIES_EN: Record<string, Pick<Category, 'name' | 'pillarTitle' | 'description' | 'intro'>> = {
  rentabilidad: {
    name: 'Profitability',
    pillarTitle: 'How to know if your business is profitable',
    description: 'Cost per hour, margin, break-even point and cash flow, so you know which part of your business actually makes money.',
    intro: "Guides to understand what each hour of work costs you, what margin each service leaves and when your business covers its expenses. Useful if you are a freelancer or small business owner who wants to set prices with numbers, not gut feeling.",
  },
  operacion: {
    name: 'Operations',
    pillarTitle: 'An operating system for small businesses',
    description: 'Bring projects, metrics and automation together so you can run things without relying on memory or ten separate tools.',
    intro: "Articles on organizing projects, tasks and metrics in one place. They are written for small teams that rely on memory, chats and spreadsheets today and want an operation that is more predictable and easier to delegate.",
  },
  ventas: {
    name: 'Sales',
    pillarTitle: 'CRM for small businesses',
    description: 'Pipeline, follow-up, proposals and acquisition cost, so no opportunity goes cold for lack of a system.',
    intro: "Content to organize your sales opportunities: how to build a pipeline, follow up on time and measure what it costs you to win a client. Useful for freelancers and small agencies that sell without a dedicated sales team.",
  },
  productividad: {
    name: 'Productivity',
    pillarTitle: 'Business planning with AI',
    description: 'Brain dumps, energy levels, deep work and protected time blocks to plan your day around how you actually perform.',
    intro: "Practical ideas to plan your week around your energy, not just your to-do list. You will see how to empty your head with a brain dump, protect deep-work blocks and spread tasks out realistically.",
  },
  'ia-empresarial': {
    name: 'Business AI',
    pillarTitle: 'AI built on your real business data',
    description: 'What it means for an assistant to use the real context of your business, where its limits are and how it differs from a generic chatbot.',
    intro: "We explain what changes when an AI assistant works with your real business data instead of generic answers. We cover concrete uses, their limits and why you should check important figures before deciding.",
  },
  'finanzas-colombia': {
    name: 'Finance in Colombia',
    pillarTitle: 'Financial control for small businesses',
    description: 'VAT (IVA), expenses, reserves and tax alerts for small businesses in Colombia. Conceptual content: confirm figures with your accountant.',
    intro: "Finance concepts for small businesses and freelancers in Colombia: VAT (IVA), withholding, expenses, reserves and tax alerts. This is educational support content, so always confirm figures and decisions with your accountant.",
  },
};

export function localizeCategory(category: Category, locale: 'es' | 'en'): Category {
  return locale === 'en' ? { ...category, ...CATEGORIES_EN[category.slug] } : category;
}

export function categoryName(category: Category, locale: 'es' | 'en'): string {
  return localizeCategory(category, locale).name;
}
