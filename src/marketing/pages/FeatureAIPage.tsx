import { Link } from 'react-router-dom';
import { Target, TrendingUp, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { useTr } from '../../i18n/locale';

export default function FeatureAIPage() {
  const tr = useTr();
  return (
    <>
      <SeoHead
        title={tr("Asistente empresarial con contexto", "Business assistant with context")}
        description={tr("Un asistente de IA que lee tus finanzas, tu CRM y tu agenda reales, no un chatbot genérico. Cada respuesta parte de los datos de tu negocio.", "An AI assistant that reads your real finances, CRM and calendar, not a generic chatbot. Every answer starts from your business data.")}
        path="/funciones/asistente-ia"
        jsonLd={[
          softwareApplicationSchema(),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Asistente IA", "AI Assistant"), path: '/funciones/asistente-ia' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Asistente IA", "AI Assistant")}
        title={tr("Asistente empresarial con contexto", "Business assistant with context")}
        subtitle={tr("No es un chat genérico. El asistente lee tus finanzas, tu CRM y tu agenda, y te dice qué está fallando antes de que lo notes.", "It's not a generic chat. The assistant reads your finances, CRM and calendar, and tells you what's going wrong before you notice.")}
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
                <span className="font-medium text-[#1f1b16]">{tr("Vos:", "You:")}</span>{tr(" ¿Cómo vamos este mes?", " How are we doing this month?")}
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
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("La diferencia entre un chatbot y un asistente contextual", "The difference between a chatbot and a contextual assistant")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Cualquier chatbot puede explicarte cómo se calcula un punto de equilibrio. Solo un asistente con contexto real puede decirte cuál es ", "Any chatbot can explain how a break-even point is calculated. Only an assistant with real context can tell you what ")}<em>{tr("tu", "your")}</em>{tr(" punto de equilibrio, hoy, con tus datos actualizados.", " break-even point is, today, with your data up to date.")}
              </p>
              <p className="mt-3 text-sm text-[#8a8377]">
                Lee más en{' '}
                <Link to="/blog/ia-contextual-vs-chatbot" className="font-medium text-[var(--ferova-brand)] underline">
                  IA contextual vs. chatbot genérico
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
