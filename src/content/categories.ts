// Clusteres iniciales (Manual_Landing_Blog_SEO_Ferova_One, sec. 5.3).
export interface Category {
  slug: string;
  name: string;
  pillarTitle: string;
  description: string;
}

export const CATEGORIES: Category[] = [
  {
    slug: 'rentabilidad',
    name: 'Rentabilidad',
    pillarTitle: 'Cómo saber si tu negocio es rentable',
    description: 'Costo por hora, margen, punto de equilibrio y flujo de caja para saber qué parte de tu negocio realmente gana dinero.',
  },
  {
    slug: 'operacion',
    name: 'Operación',
    pillarTitle: 'Sistema operativo para pequeñas empresas',
    description: 'Centralizar proyectos, indicadores y automatización para operar sin depender de la memoria ni de diez herramientas sueltas.',
  },
  {
    slug: 'ventas',
    name: 'Ventas',
    pillarTitle: 'CRM para pequeñas empresas',
    description: 'Pipeline, seguimiento, propuestas y costo de adquisición para que ninguna oportunidad se enfríe por falta de sistema.',
  },
  {
    slug: 'productividad',
    name: 'Productividad',
    pillarTitle: 'Planificación empresarial con IA',
    description: 'Brain dump, energía, trabajo profundo y bloques protegidos para planear el día según cómo realmente rendís.',
  },
  {
    slug: 'ia-empresarial',
    name: 'IA empresarial',
    pillarTitle: 'IA con datos reales del negocio',
    description: 'Qué significa que un asistente use el contexto real de tu negocio, sus límites y cómo se diferencia de un chatbot genérico.',
  },
  {
    slug: 'finanzas-colombia',
    name: 'Finanzas Colombia',
    pillarTitle: 'Control financiero para small business',
    description: 'IVA, egresos, reservas y alertas tributarias para pequeñas empresas colombianas. Contenido conceptual -- confirma cifras con tu contador.',
  },
];

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

const CATEGORIES_EN: Record<string, Pick<Category, 'name' | 'pillarTitle' | 'description'>> = {
  rentabilidad: {
    name: 'Profitability',
    pillarTitle: 'How to know if your business is profitable',
    description: 'Cost per hour, margin, break-even point and cash flow, so you know which part of your business actually makes money.',
  },
  operacion: {
    name: 'Operations',
    pillarTitle: 'An operating system for small businesses',
    description: 'Bring projects, metrics and automation together so you can run things without relying on memory or ten separate tools.',
  },
  ventas: {
    name: 'Sales',
    pillarTitle: 'CRM for small businesses',
    description: 'Pipeline, follow-up, proposals and acquisition cost, so no opportunity goes cold for lack of a system.',
  },
  productividad: {
    name: 'Productivity',
    pillarTitle: 'Business planning with AI',
    description: 'Brain dumps, energy levels, deep work and protected time blocks to plan your day around how you actually perform.',
  },
  'ia-empresarial': {
    name: 'Business AI',
    pillarTitle: 'AI built on your real business data',
    description: 'What it means for an assistant to use the real context of your business, where its limits are and how it differs from a generic chatbot.',
  },
  'finanzas-colombia': {
    name: 'Finance in Colombia',
    pillarTitle: 'Financial control for small businesses',
    description: 'VAT (IVA), expenses, reserves and tax alerts for small businesses in Colombia. Conceptual content: confirm figures with your accountant.',
  },
};

export function localizeCategory(category: Category, locale: 'es' | 'en'): Category {
  return locale === 'en' ? { ...category, ...CATEGORIES_EN[category.slug] } : category;
}

export function categoryName(category: Category, locale: 'es' | 'en'): string {
  return localizeCategory(category, locale).name;
}
