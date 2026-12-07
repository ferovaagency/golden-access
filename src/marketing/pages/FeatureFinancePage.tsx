import { Link } from 'react-router-dom';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { useTr } from '../../i18n/locale';

export default function FeatureFinancePage() {
  const tr = useTr();
  const ROWS = [
    { c: tr("Ingresos octubre", "October income"), v: tr("$ 18.420.000", "$ 18,420,000"), d: '+12%', up: true },
    { c: tr("Egresos operativos", "Operating expenses"), v: tr("$ 6.870.000", "$ 6,870,000"), d: '−4%', up: true },
    { c: tr("IVA a pagar", "VAT payable"), v: tr("$ 1.240.000", "$ 1,240,000"), d: tr("Vence 20", "Due on the 20th"), up: false },
    { c: tr("Flujo proyectado 30d", "30-day projected cash flow"), v: tr("$ 9.310.000", "$ 9,310,000"), d: tr("Sano", "Healthy"), up: true },
  ];

  return (
    <>
      <SeoHead
        title={tr("Software financiero para pequeñas empresas", "Finance software for small businesses")}
        description={tr("Centraliza ingresos, egresos, flujo de caja e IVA colombiano en un solo lugar, con punto de equilibrio y alertas tributarias calculadas automáticamente.", "Keep income, expenses, cash flow and Colombian VAT in one place, with break-even and tax alerts calculated automatically.")}
        path="/funciones/finanzas"
        jsonLd={[
          softwareApplicationSchema(),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Finanzas", "Finance"), path: '/funciones/finanzas' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Finanzas", "Finance")}
        title={tr("Software financiero para pequeñas empresas", "Finance software for small businesses")}
        subtitle={tr("Ingresos, egresos, costos y flujo de caja proyectado en un solo panel, con el IVA colombiano calculado sin hojas de cálculo aparte.", "Income, expenses, costs and projected cash flow in a single dashboard, with Colombian VAT calculated without side spreadsheets.")}
        features={[
          tr("Punto de equilibrio y margen por servicio calculados automáticamente", "Break-even point and margin per service calculated automatically"),
          tr("Flujo de caja proyectado, no solo histórico", "Projected cash flow, not just historical"),
          tr("Alertas tributarias antes de que venzan los plazos", "Tax alerts before deadlines hit"),
          tr("Respaldo e importación desde Google Sheets cuando lo necesites", "Backup and import from Google Sheets whenever you need it"),
        ]}
        demo={
          <div className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 shadow-[var(--ferova-shadow)]">
            <div className="space-y-2">
              {ROWS.map((r) => (
                <div key={r.c} className="flex items-center justify-between rounded-[var(--ferova-radius-control)] border border-[var(--ferova-line)] bg-[var(--ferova-canvas)] p-3">
                  <div>
                    <div className="text-xs text-[#8a8377]">{r.c}</div>
                    <div className="font-display text-lg text-[#1f1b16]">{r.v}</div>
                  </div>
                  <span
                    className="rounded-[var(--ferova-radius-pill)] px-2 py-0.5 text-xs"
                    style={{ backgroundColor: r.up ? 'var(--ferova-positive)' : 'var(--ferova-warning)', color: r.up ? '#166534' : '#92400e' }}
                  >
                    {r.d}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-widest text-[#a39a8a]">{tr("Datos de demostración", "Demo data")}</p>
          </div>
        }
      >
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("Por qué separar finanzas en varias herramientas te cuesta margen", "Why splitting finances across several tools costs you margin")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Cuando ingresos, egresos y horas viven en archivos distintos, calcular tu rentabilidad real requiere cruzar datos manualmente cada vez. Ferova One calcula punto de equilibrio, margen por servicio y flujo de caja proyectado en tiempo real, a partir de los mismos datos que ya registrás.", "When income, expenses and hours live in separate files, working out your real profitability means cross-checking data by hand every time. Ferova One calculates break-even, margin per service and projected cash flow in real time, from the same data you already record.")}
              </p>
              <p className="mt-3 text-sm text-[#8a8377]">
                {tr("Lee más sobre el tema en", "Read more in ")}{' '}
                <Link to="/blog/punto-de-equilibrio" className="font-medium text-[var(--ferova-brand)] underline">
                  {tr("punto de equilibrio: fórmula, ejemplo y calculadora", "break-even point: formula, example and calculator")}
                </Link>{' '}
                {tr("o en", " or in ")}{' '}
                <Link to="/blog/flujo-de-caja-servicios" className="font-medium text-[var(--ferova-brand)] underline">
                  {tr("flujo de caja para empresas de servicios", "cash flow for service businesses")}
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
