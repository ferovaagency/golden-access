import { Link } from 'react-router-dom';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { useTr } from '../../i18n/locale';

export default function FeaturePlannerPage() {
  const tr = useTr();
  const PROSE = [
    {
      heading: tr("Para quién es el Planner", "Who the Planner is for"),
      paragraphs: [
        tr("Para freelancers y dueños de negocio que tienen más pendientes que horas y terminan el día apagando incendios. Si trabajas solo, nadie te organiza la semana: el Planner lo hace contigo.", "For freelancers and business owners who have more to-dos than hours and end the day putting out fires. If you work alone, nobody organizes your week for you: the Planner does it with you."),
      ],
    },
    {
      heading: tr("Qué problema resuelve", "What problem it solves"),
      paragraphs: [
        tr("Procrastinar suele ser un problema de claridad, no de disciplina: demasiadas tareas sin orden. El Planner te ayuda a vaciar la cabeza con un brain dump, a separar lo que mueve el negocio con el enfoque Pareto 80/20 y a ubicar cada tarea en tu agenda.", "Procrastination is often a clarity problem, not a discipline problem: too many tasks with no order. The Planner helps you empty your head with a brain dump, separate what moves the business using the 80/20 rule and place each task in your calendar."),
      ],
    },
    {
      heading: tr("Cómo funciona", "How it works"),
      paragraphs: [
        tr("Escribes tus pendientes sin filtro y la IA los ordena según tu energía, reservando bloques protegidos para el trabajo profundo. Si algo se atrasa, puedes reprogramarlo, y si conectas Google Calendar, tus tareas pueden sincronizarse con tu agenda. Con el tiempo, el Planner aprende cuánto te toma de verdad cada tarea, para que tus planes sean más realistas.", "You write down your to-dos unfiltered and the AI orders them around your energy, reserving protected blocks for deep work. If something slips you can reschedule it, and if you connect Google Calendar your tasks can sync with your calendar. Over time, the Planner learns how long each task really takes you, so your plans become more realistic."),
      ],
    },
  ];
  const FAQS = [
    { q: tr("¿Qué es un bloque protegido?", "What is a protected block?"), a: tr("Es un espacio de tu agenda reservado para trabajo de foco que el Planner no mueve. También puedes pedírselo al asistente, por ejemplo: bloquea lunes y miércoles de 9 a 11.", "It is a slot in your calendar reserved for focused work that the Planner will not move. You can also ask the assistant, for example: block Monday and Wednesday from 9 to 11.") },
    { q: tr("¿Qué es un brain dump?", "What is a brain dump?"), a: tr("Es escribir todo lo pendiente sin ordenarlo, para sacarlo de la cabeza. Después la IA lo clasifica y lo prioriza por ti.", "It means writing down everything that is pending without sorting it, to get it out of your head. The AI then classifies and prioritizes it for you.") },
  ];
  const BLOCKS = [
    { t: '09:00', label: tr("Focus profundo — Cerrar propuesta Nova", "Deep focus — Close the Nova proposal"), tag: tr("Energía alta", "High energy") },
    { t: '11:00', label: tr("Llamada Mariana (CRM warm)", "Call with Mariana (warm lead)"), tag: tr("Reunión", "Meeting") },
    { t: '14:00', label: tr("Admin ligera — Facturar octubre", "Light admin — Invoice October"), tag: tr("Energía baja", "Low energy") },
  ];

  return (
    <>
      <SeoHead
        title={tr("Planner con IA para freelancers y pymes", "AI planner for freelancers and small teams")}
        description={tr("Vacía la cabeza con un brain dump, prioriza con Pareto 80/20 y protege tu tiempo de foco. Un planner con IA para freelancers que organiza tu semana.", "Empty your head with a brain dump, prioritize with the 80/20 rule and protect your focus time. An AI planner for freelancers that organizes your week.")}
        path="/funciones/planner"
        jsonLd={[
          softwareApplicationSchema(),
          faqPageSchema(FAQS.map((f) => ({ q: f.q, a: f.a }))),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Planner", "Planner"), path: '/funciones/planner' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Planner", "Planner")}
        title={tr("Planner con IA para freelancers y pequeños negocios", "AI planner for freelancers and small businesses")}
        subtitle={tr("Escribes lo que tienes en la cabeza. La IA lo clasifica, lo prioriza y lo distribuye en tu agenda respetando cuándo rindes mejor.", "Write down what is on your mind. The AI sorts it, prioritizes it and places it in your calendar around the hours when you perform best.")}
        features={[
          tr("Brain dump: saca todo de la cabeza antes de priorizar", "Brain dump: get everything out of your head before prioritizing"),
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
        <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr("Preguntas frecuentes sobre el Planner", "Planner FAQ")} />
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
