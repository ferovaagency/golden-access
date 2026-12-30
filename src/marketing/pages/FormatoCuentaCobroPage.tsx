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

// /formato-cuenta-de-cobro — página de descarga del formato (Word, Excel, PDF) con datos ficticios.
// Los archivos viven en public/formatos (script: scripts/generate-formato-cuenta-cobro.mjs).
export default function FormatoCuentaCobroPage() {
  const tr = useTr();
  const DESCARGAS = [
    { ext: 'Word', file: '/formatos/formato-cuenta-de-cobro.doc', icon: FileText },
    { ext: 'Excel', file: '/formatos/formato-cuenta-de-cobro.xls', icon: FileSpreadsheet },
    { ext: 'PDF', file: '/formatos/formato-cuenta-de-cobro.pdf', icon: FileText },
  ];
  const CAMPOS = [
    tr('Número de la cuenta de cobro', 'Billing statement number'),
    tr('Ciudad y fecha', 'City and date'),
    tr('Tu nombre y documento de identidad', 'Your name and ID number'),
    tr('Nombre y NIT o cédula de quien te paga', 'Name and tax ID of whoever pays you'),
    tr('Valor en letras y en números', 'Amount in words and in numbers'),
    tr('Concepto del trabajo y periodo', 'Description of the work and period'),
    tr('Declaración de no obligado a facturar', 'Statement that you are not required to invoice'),
    tr('Datos para el pago y firma', 'Payment details and signature'),
  ];
  const FAQS = [
    { q: tr('¿El formato sirve como factura?', 'Does the template work as an invoice?'), a: tr('No. La cuenta de cobro la usa quien no está obligado a facturar. Si estás obligado, necesitas factura electrónica. Si no tienes claro cuál es tu caso, consúltalo con tu contador.', 'No. The billing statement (cuenta de cobro) is used by people who are not required to invoice. If you are required to, you need an electronic invoice. If you are unsure, ask your accountant.') },
    { q: tr('¿Los datos del formato son reales?', 'Is the data in the template real?'), a: tr('No. Todos los datos son ficticios: reemplázalos por los tuyos antes de enviarlo.', 'No. All the data is fictitious: replace it with yours before sending it.') },
    { q: tr('¿Cómo le hago seguimiento al pago?', 'How do I follow up on the payment?'), a: tr('En el artículo de cuenta de cobro explicamos qué debe llevar y cómo hacerle seguimiento. En Ferova One puedes registrar el cobro y ver qué está pendiente.', 'Our billing statement article explains what it must include and how to follow up. In Ferova One you can record the charge and see what is pending.') },
  ];
  const PROSE = [
    {
      heading: tr('Qué trae el formato', 'What the template includes'),
      paragraphs: [tr('Un modelo de una página con los datos que suele llevar una cuenta de cobro en Colombia, ya organizado para que solo cambies la información. Se descarga en Word para editarlo, Excel para llevar varias cuentas y PDF para verlo.', 'A one-page model with the details a Colombian billing statement usually carries, laid out so you only change the information. Download it in Word to edit, Excel to keep several statements, and PDF to preview.')],
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] font-sans text-[#1f1b16]">
      <SeoHead
        title={tr('Formato de cuenta de cobro para descargar (Word, Excel y PDF)', 'Billing statement template to download (Word, Excel and PDF)')}
        description={tr('Descarga gratis un formato de cuenta de cobro en Word, Excel y PDF con datos de ejemplo. Qué lleva y cómo cobrarla en Colombia.', 'Download a free Colombian billing statement (cuenta de cobro) template in Word, Excel and PDF with sample data.')}
        path="/formato-cuenta-de-cobro"
        jsonLd={[
          faqPageSchema(FAQS),
          breadcrumbSchema([{ name: tr('Inicio', 'Home'), path: '/' }, { name: tr('Formato de cuenta de cobro', 'Billing statement template'), path: '/formato-cuenta-de-cobro' }]),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20">
          <Reveal>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">{tr('Descarga gratis', 'Free download')}</span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{tr('Formato de cuenta de cobro para descargar', 'Billing statement template to download')}</h1>
            <p className="mt-4 text-base text-[#57524a]">{tr('Elige Word, Excel o PDF, cambia los datos de ejemplo por los tuyos y envíalo a tu cliente. Sin registro.', 'Pick Word, Excel or PDF, replace the sample data with yours and send it to your client. No sign-up.')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {DESCARGAS.map(({ ext, file, icon: Icon }) => (
                <a key={ext} href={file} download className="inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-5 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
                  <Icon className="h-4 w-4" /> {ext} <Download className="h-4 w-4" />
                </a>
              ))}
            </div>
            <p className="mt-3 text-xs text-[#57524a]">{tr('Los datos del formato son ficticios. No es asesoría contable ni tributaria.', 'The data in the template is fictitious. This is not accounting or tax advice.')}</p>
            <p className="mt-4 text-sm"><Link to="/blog/cuenta-de-cobro-colombia" className="font-medium text-[var(--ferova-brand)] underline">{tr('Lee la guía: cuenta de cobro en Colombia, qué lleva y cómo cobrarla', 'Read the guide: Colombian billing statement, what it includes and how to collect')}</Link></p>
          </Reveal>
          <Reveal>
            <h2 className="font-display text-lg font-semibold">{tr('Lo que incluye', 'What is included')}</h2>
            <ul className="mt-3 space-y-2 text-[#57524a]">
              {CAMPOS.map((c) => <li key={c}>• {c}</li>)}
            </ul>
          </Reveal>
        </div>
      </section>

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr('Preguntas frecuentes', 'Frequently asked questions')} />

      <section className="border-t border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Cobra con orden en Ferova One', 'Get paid in an orderly way with Ferova One')}</h2>
          <p className="mt-3 text-[#57524a]">{tr('Registra tus cobros y ve qué está pendiente de pago.', 'Record your charges and see what is still unpaid.')}</p>
          <AppLink onClick={() => trackEvent('signup_start', { path: 'formato_cuenta_cobro' })} className="mt-6 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
            {tr('Crear mi cuenta gratis', 'Create my free account')} <ArrowRight className="h-4 w-4" />
          </AppLink>
          <AppNotice className="mt-2 text-xs text-[#57524a]" />
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
