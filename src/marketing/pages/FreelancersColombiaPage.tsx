import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Clock, Wallet } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema } from '../../seo/StructuredData';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { FounderOffer } from '../components/FounderOffer';
import { AppLink, AppNotice } from '../../i18n/AppLink';
import { planIntentPath } from '../../lib/planIntent';
import { trackEvent } from '../../lib/analytics';

// /freelancers-colombia — página de respuesta directa del nicho (Coach One #5, COLA-268).
// Nicho: independientes de servicios en Colombia con 2 a 6 clientes activos que cobran
// con cuenta de cobro o factura. Solo en español (ES_ONLY_PATHS).
// Las 3 "capturas" son maquetas con datos ficticios: nunca datos de clientes reales.
// El botón de prueba lleva al checkout de Whop del plan Pro mensual: es el único plan
// con prueba de 7 días configurada en Whop (verificado el 31-dic-2026).
const PATH = '/freelancers-colombia';
const TRIAL_PATH = planIntentPath({ plan: 'pro', periodo: 'mensual' });

const PASOS = [
  { n: '1', t: 'Clientes y proyectos de la semana', d: 'Ves en una lista con quién trabajaste y en qué proyecto.' },
  { n: '2', t: 'Lo cobrado y lo que te deben', d: 'Cada cobro pendiente muestra cuántos días lleva sin pagarse.' },
  { n: '3', t: 'Tus gastos', d: 'Anotas lo que pagaste: software, transporte, equipos.' },
  { n: '4', t: 'Lo que apartas para impuestos', d: 'Defines un porcentaje y ves cuánto separar de lo que entró.' },
  { n: '5', t: 'A quién escribirle el lunes', d: 'Sale la lista de clientes a los que toca recordarles el pago.' },
];

const FAQS = [
  {
    q: '¿Qué es Ferova One y para quién es?',
    a: 'Ferova One es una aplicación web para independientes de servicios en Colombia (diseño, desarrollo web, audiovisual, marketing, consultoría) que manejan entre 2 y 6 clientes. Junta en un solo lugar clientes, proyectos, horas, cobros, gastos y lo que conviene apartar para impuestos.',
  },
  {
    q: '¿Cuánto tiempo toma el cierre semanal?',
    a: 'Unos 10 minutos a la semana, en 5 pasos: clientes de la semana, lo cobrado y lo pendiente, gastos, lo que apartas para impuestos y a quién cobrarle el lunes.',
  },
  {
    q: '¿Cómo sé quién me debe y desde cuándo?',
    a: 'Cada cobro que registras queda como pendiente hasta que lo marcas como pagado. Ferova One muestra el valor, el cliente y cuántos días lleva sin pagarse, para que sepas a quién escribirle primero.',
  },
  {
    q: '¿Ferova One reemplaza la cuenta de cobro o la factura electrónica?',
    a: 'No. Ferova One no emite facturas electrónicas ante la DIAN. Tú sigues enviando tu cuenta de cobro o tu factura como siempre; en Ferova One registras ese cobro y le haces seguimiento hasta que te paguen.',
  },
  {
    q: '¿Calcula mis impuestos?',
    a: 'No es asesoría contable ni tributaria. Te deja definir un porcentaje para apartar de cada ingreso y te muestra cuánto llevas separado. El valor exacto de tus impuestos lo confirmas con tu contador.',
  },
  {
    q: '¿Cuánto cuesta y cómo funciona la prueba?',
    a: 'El plan Pro cuesta USD 50 al mes e incluye 7 días de prueba; el plan Medio cuesta USD 20 al mes. El pago se hace en Whop y puedes cancelar cuando quieras, sin permanencia. También hay un plan Gratis de hasta 2 clientes.',
  },
  {
    q: '¿Mis datos y los de mis clientes están seguros?',
    a: 'Tus datos solo los ves tú con tu cuenta. Las imágenes de esta página usan datos de ejemplo, no de clientes reales. Puedes leer cómo los protegemos en la página de seguridad.',
  },
];

function DemoTag() {
  return (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      Datos de ejemplo
    </span>
  );
}

function Captura({ title, icon: Icon, children }: { title: string; icon: typeof Wallet; children: ReactNode }) {
  return (
    <figure className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-5 shadow-[var(--ferova-shadow)]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-display text-sm font-semibold"><Icon className="h-4 w-4 text-[var(--ferova-brand)]" aria-hidden="true" /> {title}</span>
        <DemoTag />
      </div>
      <div className="mt-4 text-sm">{children}</div>
    </figure>
  );
}

function TrialButton({ source, className = '' }: { source: string; className?: string }) {
  return (
    <AppLink
      to={TRIAL_PATH}
      onClick={() => trackEvent('pricing_cta', { path: PATH, plan: 'pro', periodo: 'mensual', source })}
      className={`inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)] ${className}`}
    >
      Probar 7 días gratis <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </AppLink>
  );
}

export default function FreelancersColombiaPage() {

  const PROSE = [
    {
      heading: 'El problema no es cobrar, es no saber',
      paragraphs: [
        'Con 2 a 6 clientes a la vez, la información queda repartida entre el chat, el correo, el banco y una hoja de cálculo. El viernes toca reconstruir la semana de memoria y siempre queda la duda de si alguien se quedó sin pagar.',
        'El cierre semanal de Ferova One ordena eso en 5 pasos y en unos 10 minutos. Si quieres, la primera vez lo configuramos contigo en una sesión de 30 minutos.',
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] font-sans text-[#1f1b16]">
      <SeoHead
        title="Freelancers en Colombia: sabe cada viernes quién te debe y cuánto te queda"
        description="Cierre semanal de 10 minutos para independientes de servicios en Colombia: cobros pendientes con días de atraso, gastos, lo que apartas para impuestos y a quién cobrar el lunes."
        path={PATH}
        jsonLd={[
          faqPageSchema(FAQS),
          breadcrumbSchema([{ name: 'Inicio', path: '/' }, { name: 'Freelancers en Colombia', path: PATH }]),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 md:py-20">
          <Reveal>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">Para freelancers de servicios en Colombia</span>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">
              Llega el viernes y no sabes quién te debe, cuánto, ni cuánto te queda de verdad
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-[#57524a] sm:text-lg">
              Ferova One te da un cierre semanal de 10 minutos: lo que te pagaron, lo que te deben y desde cuándo, tus gastos, lo que apartas para impuestos y a quién escribirle el lunes.
            </p>
            <div className="mt-7 flex flex-col items-center gap-2">
              <TrialButton source="hero" />
              <p className="text-xs text-[#8a8377]">Prueba de 7 días en el plan Pro. Cancelas cuando quieras.</p>
              <AppNotice className="text-xs text-[#57524a]" />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <Reveal>
            <h2 className="text-center font-display text-2xl font-semibold">Así se ve tu cierre de la semana</h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-[#57524a]">Pantallas de ejemplo con datos ficticios.</p>
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <Captura title="Te deben" icon={Clock}>
              <ul className="space-y-2">
                {[
                  ['Estudio Ejemplo SAS', '$1.800.000', '24 días'],
                  ['Cliente Demo', '$950.000', '9 días'],
                  ['Marca Ficticia', '$600.000', '3 días'],
                ].map(([c, v, d]) => (
                  <li key={c} className="flex items-center justify-between gap-2 border-b border-[var(--ferova-line)] pb-2 last:border-0">
                    <span className="text-[#57524a]">{c}</span>
                    <span className="text-right"><span className="font-semibold">{v}</span><br /><span className="text-xs text-[var(--ferova-warning)]">{d}</span></span>
                  </li>
                ))}
              </ul>
            </Captura>
            <Captura title="Lo que te queda" icon={Wallet}>
              <dl className="space-y-2">
                {[
                  ['Cobrado esta semana', '$3.200.000'],
                  ['Gastos', '− $420.000'],
                  ['Apartado impuestos (10 %)', '− $320.000'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2"><dt className="text-[#57524a]">{k}</dt><dd>{v}</dd></div>
                ))}
                <div className="flex justify-between gap-2 border-t border-[var(--ferova-line)] pt-2 font-semibold"><dt>Te queda</dt><dd className="text-[var(--ferova-positive)]">$2.460.000</dd></div>
              </dl>
            </Captura>
            <Captura title="Para el lunes" icon={CalendarCheck}>
              <ul className="space-y-2 text-[#57524a]">
                <li>☐ Recordar pago a Estudio Ejemplo SAS</li>
                <li>☐ Enviar cuenta de cobro a Cliente Demo</li>
                <li>☐ Confirmar entrega con Marca Ficticia</li>
              </ul>
            </Captura>
          </div>
        </div>
      </section>

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <h2 className="font-display text-2xl font-semibold">El cierre semanal en 5 pasos</h2>
          <ol className="mt-6 space-y-4">
            {PASOS.map((p) => (
              <li key={p.n} className="flex gap-4">
                <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[var(--ferova-soft)] font-display font-semibold text-[var(--ferova-brand)]">{p.n}</span>
                <div><p className="font-semibold">{p.t}</p><p className="text-sm text-[#57524a]">{p.d}</p></div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-[#57524a]">
            ¿Aún no tienes formato para cobrar? <Link to="/formato-cuenta-de-cobro" className="font-medium text-[var(--ferova-brand)] underline">Descarga el formato de cuenta de cobro</Link> o lee <Link to="/blog/flujo-de-caja-servicios" className="font-medium text-[var(--ferova-brand)] underline">cómo llevar el flujo de caja de un negocio de servicios</Link>.
          </p>
        </div>
      </section>

      <div className="px-4 py-12 sm:px-6">
        <FounderOffer />
      </div>

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle="Preguntas frecuentes" />

      <section className="border-t border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h2 className="font-display text-2xl font-semibold">Este viernes, cierra la semana sabiendo cuánto te queda</h2>
          <p className="mt-3 text-[#57524a]">Pruébalo 7 días. Si no te sirve, cancelas antes de que termine la prueba.</p>
          <TrialButton source="footer" className="mt-6" />
          <p className="mt-3 text-sm"><Link to="/precios" className="text-[var(--ferova-brand)] underline">Ver todos los planes</Link></p>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
