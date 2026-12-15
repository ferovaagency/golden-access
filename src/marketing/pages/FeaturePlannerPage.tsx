import { Link } from 'react-router-dom';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { useTr } from '../../i18n/locale';

export default function FeaturePlannerPage() {
  const tr = useTr();
  const BLOCKS = [
    { t: '09:00', label: tr("Focus profundo — Cerrar propuesta Nova", "Deep focus — Close the Nova proposal"), tag: tr("Energía alta", "High energy") },
    { t: '11:00', label: tr("Llamada Mariana (CRM warm)", "Call with Mariana (warm lead)"), tag: tr("Reunión", "Meeting") },
    { t: '14:00', label: tr("Admin ligera — Facturar octubre", "Light admin — Invoice October"), tag: tr("Energía baja", "Low energy") },
  ];

  return (
    <>
      <SeoHead
        title={tr("Planificación empresarial con IA", "AI business planning")}
        description={tr("Brain dump, priorización por energía y bloques protegidos: un planner que organiza tu día según cuándo realmente rendís, no solo según fechas límite.", "Brain dump, energy-based prioritization and protected blocks: a planner that organizes your day around when you actually perform, not just around deadlines.")}
        path="/funciones/planner"
        jsonLd={[
          softwareApplicationSchema(),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Planner", "Planner"), path: '/funciones/planner' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Planner", "Planner")}
        title={tr("Planificación empresarial con IA", "AI business planning")}
        subtitle={tr("Escribís lo que tenés en la cabeza. La IA lo clasifica, lo prioriza y lo distribuye en tu agenda respetando cuándo rendís mejor.", "Write down what's on your mind. The AI sorts it, prioritizes it and places it in your calendar around the hours when you perform best.")}
        features={[
          tr("Brain dump: sacá todo de la cabeza antes de priorizar", "Brain dump: get everything out of your head before prioritizing"),
          tr("Bloques protegidos para trabajo de foco profundo", "Protected blocks for deep-focus work"),
          tr("Reprogramación automática cuando algo se atrasa", "Automatic rescheduling when something slips"),
          tr("Sincronización con Google Calendar", "Google Calendar sync"),
        ]}
        demo={
          <div className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 shadow-[var(--ferova-shadow)]">
            <div className="space-y-2">
              {BLOCKS.map((b) => (
                <div key={b.t} className="flex items-center gap-3 rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-canvas)] p-3">
                  <span className="w-14 font-mono text-xs text-[#8a8377]">{b.t}</span>
                  <span className="flex-1 text-sm font-medium text-[#1f1b16]">{b.label}</span>
                  <span className="rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-soft)] px-2 py-0.5 text-[10px] uppercase tracking-wide text-[#57524a]">{b.tag}</span>
                </div>
              ))}
              <div className="mt-2 rounded-[var(--ferova-radius-control)] p-3 text-xs" style={{ backgroundColor: 'var(--ferova-ai)' }}>
                <span className="font-semibold text-[var(--ferova-gold)]">{tr("IA:", "AI:")}</span>{' '}
                <span className="text-[#1f1b16]">{tr("Detecté 2 tareas pendientes de ayer. ¿Las corro a mañana temprano?", "I found 2 pending tasks from yesterday. Should I move them to early tomorrow?")}</span>
              </div>
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-widest text-[#a39a8a]">{tr("Datos de demostración", "Demo data")}</p>
          </div>
        }
      >
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("Planificar por fecha límite no es lo mismo que planificar por energía", "Planning by deadline is not the same as planning by energy")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Un calendario lleno de bloques no garantiza que el trabajo importante se haga bien. Ferova One organiza tu semana según tu energía real, protegiendo el tiempo de foco profundo del resto de tus tareas.", "A calendar packed with blocks doesn't guarantee the important work gets done well. Ferova One organizes your week around your real energy, protecting deep-focus time from the rest of your tasks.")}
              </p>
              <p className="mt-3 text-sm text-[#8a8377]">
                {tr("Lee más en", "Read more in ")}{' '}
                <Link to="/blog/organizar-semana-energia" className="font-medium text-[var(--ferova-brand)] underline">
                  {tr("cómo organizar una semana según energía y prioridad", "how to plan a week around energy and priority")}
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
