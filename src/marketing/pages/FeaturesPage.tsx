import { Link } from 'react-router-dom';
import { Brain, LineChart, Users, FolderKanban, TrendingUp, Bot, ArrowRight } from 'lucide-react';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, collectionPageSchema } from '../../seo/StructuredData';
import { AnimatedCard } from '../../components/motion/AnimatedCard';
import { useTr } from '../../i18n/locale';

const MODULES = [
  { icon: LineChart, title: 'Finanzas', desc: 'Ingresos, egresos, flujo de caja e impuestos en tiempo real.', path: '/funciones/finanzas' },
  { icon: Users, title: 'CRM', desc: 'Pipeline, seguimiento y propuestas sin perder oportunidades.', path: '/funciones/crm' },
  { icon: Brain, title: 'Planner', desc: 'Planificación por energía, brain dump y bloques protegidos.', path: '/funciones/planner' },
  { icon: Bot, title: 'Asistente IA', desc: 'Un copiloto que ya conoce el contexto real de tu negocio.', path: '/funciones/asistente-ia' },
  { icon: FolderKanban, title: 'Proyectos', desc: 'Capacidad, avance y rentabilidad por proyecto conectados.', path: '/funciones' },
  { icon: TrendingUp, title: 'Marketing ROI', desc: 'ROI, ROAS y CAC de tus campañas en un solo panel.', path: '/funciones' },
];

const MODULE_EN: Record<string, [string, string]> = {
  Finanzas: ['Finance', 'Income, expenses, cash flow and taxes in real time.'],
  CRM: ['CRM', 'Pipeline, follow-ups and proposals so no opportunity slips away.'],
  Planner: ['Planner', 'Energy-based planning, brain dump and protected time blocks.'],
  'Asistente IA': ['AI Assistant', 'A copilot that already knows the real context of your business.'],
  Proyectos: ['Projects', 'Capacity, progress and profitability, connected per project.'],
  'Marketing ROI': ['Marketing ROI', 'ROI, ROAS and CAC for your campaigns in a single dashboard.'],
};

export default function FeaturesPage() {
  const tr = useTr();
  const PROSE = [
    {
      heading: tr("Para quién es Ferova One", "Who Ferova One is for"),
      paragraphs: [
        tr("Ferova One es una app para freelancers, agencias pequeñas y dueños de pyme en Colombia que hoy llevan el negocio entre hojas de cálculo, notas y varias aplicaciones. Está pensada para quien factura, cobra, cotiza y organiza su propio tiempo, y necesita ver en un solo lugar si el negocio realmente deja plata.", "Ferova One is an app for freelancers, small agencies and small business owners in Colombia who currently run their business across spreadsheets, notes and several apps. It is built for people who invoice, collect, quote and organize their own time, and need to see in one place whether the business really makes money."),
      ],
    },
    {
      heading: tr("Qué problema resuelve", "What problem it solves"),
      paragraphs: [
        tr("Lo habitual es tener las ventas en un archivo, los gastos en otro, los clientes en un tercero y la agenda en la cabeza. Ferova One junta esos datos: registras ventas y egresos, ves cuentas por cobrar y por pagar, llevas un pipeline de clientes y organizas tu día en un Planner. Como todo comparte la misma información, no tienes que exportar ni cruzar reportes a mano.", "The usual setup is sales in one file, expenses in another, clients in a third and the calendar in your head. Ferova One brings that data together: you record sales and expenses, see receivables and payables, run a client pipeline and organize your day in a Planner. Because everything shares the same information, you do not have to export or cross-check reports by hand."),
      ],
    },
    {
      heading: tr("Gestión financiera para freelancers, con contexto colombiano", "Financial management for freelancers, built for Colombia"),
      paragraphs: [
        tr("El módulo de Finanzas calcula IVA, retención en la fuente, punto de equilibrio y flujo de caja, y te avisa sobre topes tributarios. También cruza las horas que registras con lo que cobras para mostrarte cuánto te queda por hora trabajada, la base para definir tu tarifa por hora freelance. Son cifras de apoyo: confírmalas con tu contador.", "The Finance module calculates VAT, withholding tax, break-even point and cash flow, and warns you about tax thresholds. It also cross-checks the hours you log against what you bill, to show how much you earn per hour worked, which is the basis for setting your freelance hourly rate. These are support figures: confirm them with your accountant."),
      ],
    },
    {
      heading: tr("Cómo funciona", "How it works"),
      paragraphs: [
        tr("Empiezas registrando ventas, egresos y horas, y con eso la app calcula la rentabilidad por servicio y por cliente. El CRM sigue tus oportunidades por etapas, el Planner reparte tus tareas según tu energía y con bloques protegidos, y el asistente de IA responde con tus datos reales y puede registrar tareas, gastos y horas desde el chat.", "You start by recording sales, expenses and hours, and from that the app calculates profitability per service and per client. The CRM tracks your opportunities by stage, the Planner spreads your tasks around your energy with protected blocks, and the AI assistant answers from your real data and can log tasks, expenses and hours from the chat."),
      ],
    },
  ];
  const FAQS = [
    { q: tr("¿Ferova One sirve si trabajo solo como freelancer?", "Does Ferova One work if I am a solo freelancer?"), a: tr("Sí. Funciona para una persona o para un equipo pequeño que comparte los datos del negocio, con permisos por pestaña.", "Yes. It works for one person or for a small team that shares the business data, with per-tab permissions.") },
    { q: tr("¿Necesito saber de contabilidad para usarlo?", "Do I need accounting knowledge to use it?"), a: tr("No. Registras ventas y egresos con campos simples y la app calcula IVA, retención y punto de equilibrio. Para decisiones tributarias, consulta siempre a tu contador.", "No. You record sales and expenses in simple fields and the app calculates VAT, withholding and break-even. For tax decisions, always talk to your accountant.") },
    { q: tr("¿Dónde veo cuánto cuesta?", "Where can I see the price?"), a: tr("En la página de precios, con cada plan explicado.", "On the pricing page, with each plan explained.") },
  ];
  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] text-[#1f1b16] font-sans">
      <SeoHead
        title={tr("App para freelancers: finanzas, CRM y agenda", "Freelancer app: finance, CRM and planner")}
        description={tr("Ferova One es una app para freelancers y pymes: finanzas con IVA colombiano, CRM, Planner y asistente de IA conectados en un solo sistema.", "Ferova One is an app for freelancers and small businesses: finance with Colombian VAT, CRM, Planner and an AI assistant connected in one system.")}
        path="/funciones"
        jsonLd={[
          collectionPageSchema({ name: tr("Producto Ferova One", "Ferova One product"), description: tr("Módulos de Ferova One.", "Ferova One modules."), path: '/funciones' }),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }]),
          faqPageSchema(FAQS.map((f) => ({ q: f.q, a: f.a }))),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
          <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">{tr("Producto", "Product")}</span>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#1f1b16] sm:text-4xl">{tr("App para freelancers: un solo sistema, no seis herramientas sueltas", "An app for freelancers: one system, not six disconnected tools")}</h1>
          <p className="mt-3 text-[#57524a]">{tr("Cada módulo de Ferova One comparte los mismos datos, así que nunca tienes que exportar, copiar o cruzar reportes a mano.", "Every Ferova One module shares the same data, so you never have to export, copy or cross-check reports by hand.")}</p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((module) => (
            <Reveal key={module.title}>
              <Link to={module.path}>
                <AnimatedCard className="h-full rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-6">
                  <div className="grid h-10 w-10 place-items-center rounded-[var(--ferova-radius-control)] bg-[var(--ferova-soft)] text-[var(--ferova-brand)]">
                    <module.icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display font-semibold text-[#1f1b16]">{tr(module.title, MODULE_EN[module.title]?.[0] ?? module.title)}</h2>
                  <p className="mt-1 text-sm text-[#57524a]">{tr(module.desc, MODULE_EN[module.title][1])}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ferova-brand)]">
                    {tr("Ver detalle ", "View details ")}<ArrowRight className="h-3 w-3" />
                  </span>
                </AnimatedCard>
              </Link>
            </Reveal>
          ))}
        </div>

        <div className="mt-14 text-center">
          <Link to="/precios" className="inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-medium font-display text-white hover:bg-[var(--ferova-brand-2)]">
            {tr("Ver precios ", "See pricing ")}<ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr("Preguntas frecuentes", "Frequently asked questions")} />

      <MarketingFooter />
    </div>
  );
}
