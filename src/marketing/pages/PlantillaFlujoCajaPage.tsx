import { Link } from 'react-router-dom';
import { ArrowRight, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema } from '../../seo/StructuredData';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { AppLink, AppNotice } from '../../i18n/AppLink';
import { useTr } from '../../i18n/locale';
import { trackEvent } from '../../lib/analytics';

// /recursos/plantilla-flujo-de-caja — descarga del Excel (con fórmulas) y PDF de ejemplo, datos ficticios.
// Archivos en public/formatos (PDF: scripts/generate-plantilla-flujo-caja.mjs).
const EJEMPLO = [
  ['Mayo', 2100000, 6000000, 4750000],
  ['Junio', 3350000, 2500000, 4550000],
  ['Julio', 1300000, 4000000, 4450000],
  ['Agosto', 850000, 7000000, 5050000],
] as const;
const fmt = (n: number) => n.toLocaleString('es-CO');
const MESES_EN: Record<string, string> = { Mayo: 'May', Junio: 'June', Julio: 'July', Agosto: 'August' };

export default function PlantillaFlujoCajaPage() {
  const tr = useTr();
  const PATH = '/recursos/plantilla-flujo-de-caja';
  const FAQS = [
    { q: tr('¿Qué es un flujo de caja proyectado?', 'What is a projected cash flow?'), a: tr('Es un cálculo del dinero que esperas recibir y pagar en los próximos meses. Sirve para saber si te va a alcanzar antes de que llegue el mes.', 'It is a calculation of the money you expect to receive and pay in the coming months. It tells you whether you will have enough before the month arrives.') },
    { q: tr('¿En qué se diferencia de la utilidad?', 'How is it different from profit?'), a: tr('La utilidad dice si ganas dinero. El flujo de caja dice si lo tienes disponible cuando debes pagar. Puedes tener utilidad y quedarte sin efectivo si tus clientes pagan tarde.', 'Profit tells you whether you earn money. Cash flow tells you whether you have it available when you must pay. You can be profitable and run out of cash if clients pay late.') },
    { q: tr('¿Cada cuánto debo actualizarlo?', 'How often should I update it?'), a: tr('Una vez al mes como mínimo. Si tus ingresos cambian mucho, revísalo cada semana.', 'At least once a month. If your income changes a lot, review it weekly.') },
    { q: tr('¿Puedo cambiar los conceptos?', 'Can I change the line items?'), a: tr('Sí. Cambia los nombres de las filas amarillas. No borres las filas de totales, porque tienen fórmulas.', 'Yes. Change the names of the yellow rows. Do not delete the total rows, because they contain formulas.') },
    { q: tr('¿Reemplaza a mi contador?', 'Does it replace my accountant?'), a: tr('No. Es una guía general. Para impuestos y obligaciones, consulta con tu contador.', 'No. It is a general guide. For taxes and obligations, consult your accountant.') },
  ];
  const PASOS = [
    tr('Escribe el dinero que tienes hoy en tus cuentas y en efectivo. Ese es tu saldo inicial.', 'Enter the money you have today in your accounts and in cash. That is your opening balance.'),
    tr('Anota cada entrada en el mes en que esperas recibir el dinero, no en el mes en que envías la cuenta de cobro.', 'Record each inflow in the month you expect to receive the money, not the month you send the invoice.'),
    tr('Anota cada salida en el mes en que la vas a pagar. Incluye tu propio pago, la seguridad social y los impuestos.', 'Record each outflow in the month you will pay it. Include your own pay, social security and taxes.'),
    tr('Revisa el saldo final de cada mes. Si sale en rojo, ese mes te falta dinero.', 'Check each month’s closing balance. If it is red, you are short of money that month.'),
    tr('Al cerrar cada mes, cambia lo proyectado por lo que pasó de verdad.', 'When each month closes, replace the projection with what actually happened.'),
  ];
  const PROSE = [
    { heading: tr('La fórmula del flujo de caja', 'The cash flow formula'), paragraphs: [tr('Saldo final = saldo inicial + entradas − salidas. El saldo final de un mes es el saldo inicial del siguiente. La plantilla hace esa cuenta por ti.', 'Closing balance = opening balance + inflows − outflows. One month’s closing balance is the next month’s opening balance. The template does the math for you.')] },
  ];

  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] font-sans text-[#1f1b16]">
      <SeoHead
        title={tr('Flujo de caja proyectado en Excel: plantilla gratis', 'Projected cash flow in Excel: free template')}
        description={tr('Descarga gratis una plantilla de flujo de caja proyectado en Excel, con fórmulas y un ejemplo lleno. Mira en qué mes te puede faltar dinero.', 'Download a free projected cash flow template in Excel, with formulas and a filled-in example. See which month you may run short of money.')}
        path={PATH}
        jsonLd={[
          faqPageSchema(FAQS),
          breadcrumbSchema([{ name: tr('Inicio', 'Home'), path: '/' }, { name: tr('Plantilla de flujo de caja', 'Cash flow template'), path: PATH }]),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 md:py-20">
          <Reveal>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">{tr('Descarga gratis', 'Free download')}</span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{tr('Plantilla de flujo de caja proyectado en Excel', 'Projected cash flow template in Excel')}</h1>
            <p className="mt-4 text-base text-[#57524a]">{tr('Anota lo que esperas recibir y lo que vas a pagar cada mes. La plantilla calcula tu saldo y te muestra en qué mes te puede faltar dinero.', 'Enter what you expect to receive and pay each month. The template calculates your balance and shows which month you may run short of money.')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/formatos/plantilla-flujo-de-caja-proyectado.xlsx" download onClick={() => trackEvent('download_plantilla', { file: 'xlsx' })} className="inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-5 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
                <FileSpreadsheet className="h-4 w-4" /> {tr('Descargar la plantilla en Excel', 'Download the Excel template')} <Download className="h-4 w-4" />
              </a>
              <a href="/formatos/plantilla-flujo-de-caja-proyectado.pdf" download onClick={() => trackEvent('download_plantilla', { file: 'pdf' })} className="inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] border border-[var(--ferova-brand)] px-5 py-3 font-display font-medium text-[var(--ferova-brand)]">
                <FileText className="h-4 w-4" /> {tr('Ejemplo en PDF', 'Example in PDF')}
              </a>
            </div>
            <p className="mt-3 text-xs text-[#57524a]">{tr('Gratis y sin registro. Los datos del ejemplo son ficticios.', 'Free, no sign-up. The example data is fictitious.')}</p>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Así se ve llena', 'What it looks like filled in')}</h2>
          <p className="mt-3 text-[#57524a]">{tr('Este ejemplo es de una diseñadora independiente. Los datos son ficticios y están en pesos colombianos.', 'This example is for a freelance designer. The data is fictitious and in Colombian pesos.')}</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-[var(--ferova-line)]">
                {[tr('Mes', 'Month'), tr('Saldo inicial', 'Opening balance'), tr('Entradas', 'Inflows'), tr('Salidas', 'Outflows'), tr('Saldo final', 'Closing balance')].map((h) => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}
              </tr></thead>
              <tbody>
                {EJEMPLO.map(([m, i, e, s]) => (
                  <tr key={m} className="border-b border-[var(--ferova-line)]">
                    <td className="py-2 pr-4">{tr(m, MESES_EN[m])}</td><td className="py-2 pr-4">{fmt(i)}</td><td className="py-2 pr-4">{fmt(e)}</td><td className="py-2 pr-4">{fmt(s)}</td><td className="py-2 pr-4 font-medium">{fmt(i + e - s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[#57524a]">{tr('En el año entra más dinero del que sale. Aun así, julio termina con solo 850.000. Si un cliente se atrasa ese mes, puede faltar para los pagos. Verlo desde enero da tiempo para pedir un anticipo o mover un gasto.', 'Over the year more money comes in than goes out. Even so, July ends with only 850,000. If a client pays late that month, there may not be enough for payments. Seeing it early gives you time to ask for an advance or move an expense.')}</p>
        </div>
      </section>

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Cómo llenar la plantilla', 'How to fill in the template')}</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[#57524a]">{PASOS.map((p) => <li key={p}>{p}</li>)}</ol>
        </div>
      </section>

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr('Preguntas frecuentes', 'Frequently asked questions')} />

      <section className="border-t border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Lleva tus ingresos y costos en Ferova One', 'Track your income and costs in Ferova One')}</h2>
          <p className="mt-3 text-[#57524a]">{tr('En el plan Gratis registras ingresos, pagos y costos, hasta 30 movimientos al mes, y ves la rentabilidad de cada servicio.', 'On the Free plan you record income, payments and costs, up to 30 entries a month, and see the profitability of each service.')}</p>
          <AppLink onClick={() => trackEvent('signup_start', { path: 'plantilla_flujo_caja' })} className="mt-6 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
            {tr('Empezar gratis', 'Start free')} <ArrowRight className="h-4 w-4" />
          </AppLink>
          <AppNotice className="mt-2 text-xs text-[#57524a]" />
          <p className="mt-4 text-sm"><Link to="/blog/flujo-de-caja-servicios" className="font-medium text-[var(--ferova-brand)] underline">{tr('Lee también cómo funciona el flujo de caja en un negocio de servicios', 'Also read how cash flow works in a service business')}</Link></p>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
