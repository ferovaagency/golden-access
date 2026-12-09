import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { useTr } from '../../i18n/locale';

export default function FeatureCRMPage() {
  const tr = useTr();
  const LEADS = [
    { n: 'Nova Studio', s: tr("Propuesta enviada", "Proposal sent"), temp: tr("Caliente", "Hot") },
    { n: 'Marca Alfa', s: tr("Esperando decisión", "Awaiting decision"), temp: tr("Tibio", "Warm") },
    { n: 'Ecomm Delta', s: tr("Primer contacto", "First contact"), temp: tr("Frío", "Cold") },
  ];

  return (
    <>
      <SeoHead
        title={tr("CRM para emprendedores y small business", "CRM for entrepreneurs and small businesses")}
        description={tr("Pipeline simple, seguimiento y enriquecimiento de prospectos para que ninguna oportunidad se enfríe por falta de sistema.", "A simple pipeline, follow-ups and lead enrichment so no opportunity goes cold for lack of a system.")}
        path="/funciones/crm"
        jsonLd={[
          softwareApplicationSchema(),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("CRM", "CRM"), path: '/funciones/crm' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("CRM", "CRM")}
        title={tr("CRM para emprendedores y small business", "CRM for entrepreneurs and small businesses")}
        subtitle={tr("Un pipeline simple que se actualiza de verdad, con IA que avisa cuándo una oportunidad lleva demasiados días sin movimiento.", "A simple pipeline that actually stays up to date, with AI that warns you when an opportunity has been idle too long.")}
        features={[
          tr("Etapas mínimas: nada de campos que nadie usa", "Minimal stages: no fields nobody fills in"),
          tr("Alertas de oportunidades sin seguimiento", "Alerts for opportunities with no follow-up"),
          tr("Enriquecimiento de prospectos y outreach generado por IA", "Lead enrichment and AI-generated outreach"),
          tr("Conectado con Finanzas y Proyectos, sin duplicar datos", "Connected to Finance and Projects, with no duplicate data"),
        ]}
        demo={
          <div className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 shadow-[var(--ferova-shadow)]">
            <div className="space-y-2">
              {LEADS.map((l) => (
                <div key={l.n} className="flex items-center justify-between rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-canvas)] p-3">
                  <div>
                    <div className="font-medium text-[#1f1b16]">{l.n}</div>
                    <div className="text-xs text-[#8a8377]">{l.s}</div>
                  </div>
                  <span className="rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-soft)] px-2 py-0.5 text-xs text-[#57524a]">{l.temp}</span>
                </div>
              ))}
              <button type="button" className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-[var(--ferova-radius-control)] bg-[var(--ferova-brand)] px-3 py-2 text-sm font-display text-white">
                <Zap className="h-4 w-4" />{tr(" Generar outreach con IA", " Generate outreach with AI")}
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-widest text-[#a39a8a]">{tr("Datos de demostración", "Demo data")}</p>
          </div>
        }
      >
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("Un CRM que un equipo de una o dos personas realmente usa", "A CRM a one or two person team will actually use")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Los CRM diseñados para equipos grandes tienen más campos de los que un negocio chico necesita. Ferova One usa las etapas mínimas que evitan perder oportunidades, sin la fricción de mantener actualizado un sistema complejo.", "CRMs built for large teams have more fields than a small business needs. Ferova One uses the minimum stages that keep opportunities from slipping, without the friction of maintaining a complex system.")}
              </p>
              <p className="mt-3 text-sm text-[#8a8377]">
                {tr("Lee más en", "Read more in ")}{' '}
                <Link to="/blog/crm-simple-etapas" className="font-medium text-[var(--ferova-brand)] underline">
                  {tr("CRM simple: etapas mínimas para no perder oportunidades", "simple CRM: the minimum stages so you don't lose opportunities")}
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
