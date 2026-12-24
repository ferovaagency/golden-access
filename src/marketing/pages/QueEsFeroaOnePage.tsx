import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { AppLink } from '../../i18n/AppLink';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';

const FAQ = [
  {
    question: '¿Qué es Ferova One?',
    answer: 'Es un sistema web para freelancers y pequeñas agencias que reúne clientes, proyectos, horas, ingresos, gastos y planificación, con un asistente de IA que responde con tus propios datos.',
  },
  {
    question: '¿Para quién es?',
    answer: 'Para freelancers y profesionales independientes que venden servicios, y para pequeñas agencias con equipo y varias empresas (plan Pro).',
  },
  {
    question: '¿Cuánto cuesta?',
    answer: 'Hay un plan Gratis sin tarjeta, con hasta 2 clientes activos y sin fecha de vencimiento. Medio cuesta USD 20 al mes (hasta 10 clientes) y Pro USD 50 al mes (clientes ilimitados). El plan anual tiene 30 % de descuento. Los detalles están en la página de precios.',
  },
  {
    question: '¿Puedo probarlo sin pagar?',
    answer: 'Sí. Creas tu cuenta sin registrar tarjeta y usas el plan Gratis el tiempo que quieras.',
  },
  {
    question: '¿Reemplaza a mi contador?',
    answer: 'No. Te ayuda a ordenar ingresos, gastos y alertas tributarias, pero las decisiones fiscales las debes consultar con un contador.',
  },
];

const DATE = '2026-12-15';

export default function QueEsFeroaOnePage() {
  const jsonLd = [
    { ...softwareApplicationSchema(), url: 'https://one.ferova.com.co/', datePublished: DATE, dateModified: DATE },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
    },
    breadcrumbSchema([{ name: 'Inicio', path: '/' }, { name: '¿Qué es Ferova One?', path: '/que-es-ferova-one' }]),
  ];
  return (
    <>
      <SeoHead
        title="¿Qué es Ferova One? Software para freelancers"
        description="Ferova One es un sistema web para freelancers y pequeñas agencias: clientes, proyectos, horas, finanzas y planificación con IA en un solo lugar. Empieza gratis."
        path="/que-es-ferova-one"
        jsonLd={jsonLd}
      />
      <div className="min-h-screen bg-[var(--ferova-canvas)] text-[#1f1b16] font-sans">
        <MarketingHeader />
        <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">¿Qué es Ferova One?</h1>
          <p className="mt-4 text-lg text-[#57524a]">
            Ferova One es un sistema web para freelancers y pequeñas agencias que reúne clientes, proyectos, horas, ingresos y gastos en un solo lugar y te muestra cuánto te deja cada cliente. Incluye un asistente de IA que responde con tus propios datos. Puedes empezar gratis, sin tarjeta.
          </p>
          <p className="mt-3 text-sm text-[#8a8377]">Por Equipo Ferova · Ferova Agency · Actualizado el 15 de diciembre de 2026</p>

          <h2 className="mt-10 font-display text-2xl font-semibold">Qué incluye</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-[#57524a]">
            <li>Registro de clientes, proyectos y horas.</li>
            <li>Finanzas: caja, cuentas por cobrar y por pagar (plan Medio).</li>
            <li>Alertas tributarias de Colombia: IVA, DIAN y UVT (plan Medio).</li>
            <li>Rentabilidad por cliente y por servicio.</li>
            <li>Planificador de tareas y asistente de IA en todos los planes.</li>
            <li>CRM, varias empresas y reportes ejecutivos (plan Pro).</li>
          </ul>

          <h2 className="mt-10 font-display text-2xl font-semibold">Para quién es</h2>
          <p className="mt-3 text-[#57524a]">
            Para freelancers que venden servicios y necesitan ordenar su trabajo y entender si es rentable. Si empiezas, lee la guía{' '}
            <Link to="/blog/organizar-clientes-proyectos-cobros-freelancer" className="font-medium text-[var(--ferova-brand)] underline">
              cómo organizar clientes, proyectos y cobros como freelancer en Colombia
            </Link>
            . Compara los planes en{' '}
            <Link to="/precios" className="font-medium text-[var(--ferova-brand)] underline">precios</Link>.
          </p>

          <h2 className="mt-10 font-display text-2xl font-semibold">Preguntas frecuentes</h2>
          <div className="mt-4 space-y-5">
            {FAQ.map((f) => (
              <div key={f.question}>
                <h3 className="font-semibold">{f.question}</h3>
                <p className="mt-1 text-[#57524a]">{f.answer}</p>
              </div>
            ))}
          </div>

          <AppLink className="mt-10 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-medium font-display text-white hover:bg-[var(--ferova-brand-2)]">
            Empezar gratis <ArrowRight className="h-4 w-4" />
          </AppLink>
        </main>
        <MarketingFooter />
      </div>
    </>
  );
}
