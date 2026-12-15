import { Link } from 'react-router-dom';
import { Target, TrendingUp, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { useTr } from '../../i18n/locale';

export default function FeatureAIPage() {
  const tr = useTr();
  const PROSE = [
    {
      heading: tr("Para quién es el asistente", "Who the assistant is for"),
      paragraphs: [
        tr("Para freelancers y pequeños negocios que ya llevan sus datos en Ferova One y quieren respuestas concretas, no teoría. Funciona como un colega que conoce tu negocio y siempre está a un clic.", "For freelancers and small businesses that already keep their data in Ferova One and want concrete answers, not theory. It works like a colleague who knows your business and is always one click away."),
      ],
    },
    {
      heading: tr("Qué problema resuelve", "What problem it solves"),
      paragraphs: [
        tr("Un chatbot genérico te explica qué es un punto de equilibrio. El asistente de Ferova One mira tus ventas, gastos, clientes y agenda, y te dice cómo vas, qué cliente tiene un saldo pendiente o qué servicio tiene el margen en rojo, y propone una acción concreta.", "A generic chatbot explains what a break-even point is. The Ferova One assistant looks at your sales, expenses, clients and calendar, and tells you how you are doing, which client has an outstanding balance or which service has a negative margin, and proposes one concrete action."),
      ],
    },
    {
      heading: tr("Cómo funciona", "How it works"),
      paragraphs: [
        tr("Abres el panel desde cualquier área, preguntas en lenguaje normal y responde con los datos de tu cuenta. También puede actuar: crear tareas del Planner, registrar gastos y horas, y reservar bloques protegidos. Antes de registrar un gasto confirma monto, concepto y categoría contigo.", "You open the panel from any area, ask in plain language and it answers from your account data. It can also act: create Planner tasks, log expenses and hours, and reserve protected blocks. Before logging an expense it confirms the amount, concept and category with you."),
      ],
    },
  ];
  const FAQS = [
    { q: tr("¿Qué datos usa el asistente?", "What data does the assistant use?"), a: tr("Los de tu propia cuenta en Ferova One: finanzas, CRM y Planner. No mezcla información de otros negocios.", "The data in your own Ferova One account: finance, CRM and Planner. It does not mix in information from other businesses.") },
    { q: tr("¿Puede equivocarse?", "Can it be wrong?"), a: tr("Sí, como cualquier IA. Revisa las cifras importantes antes de decidir y consulta a tu contador en temas tributarios.", "Yes, like any AI. Review important figures before deciding, and talk to your accountant on tax matters.") },
  ];
  return (
    <>
      <SeoHead
        title={tr("Asistente de IA con los datos de tu negocio", "AI assistant that uses your business data")}
        description={tr("Un asistente de IA que lee tus finanzas, CRM y agenda reales, responde con tus datos y puede crear tareas, gastos y horas desde el chat.", "An AI assistant that reads your real finances, CRM and calendar, answers from your data and can create tasks, expenses and hours from the chat.")}
        path="/funciones/asistente-ia"
        jsonLd={[
          softwareApplicationSchema(),
          faqPageSchema(FAQS.map((f) => ({ q: f.q, a: f.a }))),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Asistente IA", "AI Assistant"), path: '/funciones/asistente-ia' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Asistente IA", "AI Assistant")}
        title={tr("Asistente de IA con los datos de tu negocio", "AI assistant that uses your business data")}
        subtitle={tr("No es un chat genérico. El asistente lee tus finanzas, tu CRM y tu agenda, y te dice qué está fallando antes de que lo notes.", "It is not a generic chat. The assistant reads your finances, CRM and calendar, and tells you what is going wrong before you notice.")}
        features={[
          tr("Usa el área en la que estás trabajando como contexto automático", "Uses the area you're working in as automatic context"),
          tr("Nunca ejecuta acciones sin tu confirmación", "Never takes action without your confirmation"),
          tr("Respuestas basadas en tus datos reales, no en generalidades", "Answers based on your real data, not generalities"),
          tr("Historial, streaming y colapso — siempre disponible, nunca invasivo", "History, streaming and collapsible panel — always available, never intrusive"),
        ]}
        demo={
          <div className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 shadow-[var(--ferova-shadow)]">
            <div className="space-y-3">
              <div className="rounded-[var(--ferova-radius-control)] bg-[var(--ferova-soft)] p-3 text-sm text-[#57524a]">
                <span className="font-medium text-[#1f1b16]">{tr("Tú:", "You:")}</span>{tr(" ¿Cómo vamos este mes?", " How are we doing this month?")}
              </div>
              <div className="rounded-[var(--ferova-radius-control)] p-3 text-sm" style={{ backgroundColor: 'var(--ferova-ai)' }}>
                <span className="font-medium text-[var(--ferova-gold)]">{tr("IA:", "AI:")}</span>{' '}
                <span className="text-[#1f1b16]">{tr("Ingresos +12% vs. septiembre, pero ", "Income is up 12% vs. September, but ")}<b>{tr("3 oportunidades", "3 opportunities")}</b>{tr(" del CRM llevan más de 7 días sin movimiento. ¿Te preparo el seguimiento?", " in the CRM have had no activity for over 7 days. Want me to draft the follow-ups?")}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#8a8377]">
                <Target className="h-3.5 w-3.5" />{tr(" Proactivo · ", " Proactive · ")}<TrendingUp className="h-3.5 w-3.5" />{tr(" Contextual · ", " Contextual · ")}<ShieldCheck className="h-3.5 w-3.5" />{tr(" Privado", " Private")}
              </div>
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-widest text-[#a39a8a]">{tr("Datos de demostración", "Demo data")}</p>
          </div>
        }
      >
        <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr("Preguntas frecuentes sobre el asistente", "Assistant FAQ")} />
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("La diferencia entre un chatbot y un asistente contextual", "The difference between a chatbot and a contextual assistant")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Cualquier chatbot puede explicarte cómo se calcula un punto de equilibrio. Solo un asistente con contexto real puede decirte cuál es ", "Any chatbot can explain how a break-even point is calculated. Only an assistant with real context can tell you what ")}<em>{tr("tu", "your")}</em>{tr(" punto de equilibrio, hoy, con tus datos actualizados.", " break-even point is, today, with your data up to date.")}
              </p>
              <p className="mt-3 text-sm text-[#8a8377]">
                {tr("Lee más en", "Read more in")}{' '}
                <Link to="/blog/ia-contextual-vs-chatbot" className="font-medium text-[var(--ferova-brand)] underline">
                  {tr("IA contextual vs. chatbot genérico", "contextual AI vs. a generic chatbot")}
                </Link>
                .
              </p>
            </Reveal>
          </div>
        </section>
      </FeaturePageLayout>
    </>
  );
}
