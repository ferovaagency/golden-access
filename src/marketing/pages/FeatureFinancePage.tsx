import { Link } from 'react-router-dom';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema, softwareApplicationSchema } from '../../seo/StructuredData';
import { FeaturePageLayout } from '../components/FeaturePageLayout';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { useTr } from '../../i18n/locale';

export default function FeatureFinancePage() {
  const tr = useTr();
  const PROSE = [
    {
      heading: tr("Para quién es esta gestión financiera", "Who this financial management is for"),
      paragraphs: [
        tr("Está pensada para freelancers y pequeños negocios en Colombia que cobran por proyecto o por horas y no tienen claro cuánto les queda al final del mes. El módulo de Finanzas reúne ventas, egresos, cuentas por cobrar y por pagar, y flujo de caja en un solo lugar.", "It is built for freelancers and small businesses in Colombia who bill per project or per hour and are not sure how much is left at the end of the month. The Finance module brings sales, expenses, receivables, payables and cash flow into one place."),
      ],
    },
    {
      heading: tr("Cómo calcular tu tarifa por hora freelance", "How to work out your freelance hourly rate"),
      paragraphs: [
        tr("Una buena tarifa por hora freelance parte de tus números, no de lo que cobra la competencia. Ferova One calcula tu hora objetivo mínima a partir de lo que necesitas ganar al mes y de las horas productivas que realmente trabajas. Luego la compara con lo que cobras de verdad por hora, según tus ventas y las horas que registras.", "A good freelance hourly rate starts from your own numbers, not from what competitors charge. Ferova One calculates your minimum target hourly rate from what you need to earn each month and the productive hours you actually work. It then compares that with what you really earn per hour, based on your sales and logged hours."),
        tr("Si la hora cobrada queda por debajo de la objetivo, sabes que toca subir precios o recortar horas que no se pagan, antes de que el mes termine.", "If the hour you bill falls below your target, you know it is time to raise prices or cut unpaid hours before the month ends."),
      ],
    },
    {
      heading: tr("Precio y rentabilidad por servicio", "Pricing and profitability per service"),
      paragraphs: [
        tr("Para cada servicio puedes ver el punto de equilibrio y un precio ideal sugerido, que suma el costo de entrega y la parte de costos fijos al margen objetivo que tú definas. Es solo una sugerencia: la app nunca cambia tus precios por su cuenta.", "For each service you can see the break-even point and a suggested ideal price, which adds delivery cost and a share of fixed costs to the target margin you set. It is only a suggestion: the app never changes your prices on its own."),
      ],
    },
    {
      heading: tr("Impuestos y flujo de caja", "Taxes and cash flow"),
      paragraphs: [
        tr("Calcula IVA y retención en la fuente con tarifas que puedes configurar, y te avisa cuando te acercas a topes tributarios medidos en UVT. Son herramientas de apoyo para ordenarte: confirma siempre las cifras con tu contador.", "It calculates VAT and withholding tax using rates you can configure, and warns you when you approach tax thresholds measured in UVT. These are support tools to keep you organized: always confirm figures with your accountant."),
      ],
    },
  ];
  const FAQS = [
    { q: tr("¿Cómo defino mi tarifa por hora?", "How do I set my hourly rate?"), a: tr("Registra tus ventas y tus horas, indica cuánto necesitas ganar al mes y las horas productivas que trabajas. La app te muestra tu hora objetivo mínima y la compara con tu hora cobrada.", "Log your sales and hours, then enter how much you need to earn each month and your productive hours. The app shows your minimum target hourly rate and compares it with the hour you actually bill.") },
    { q: tr("¿Necesito saber de contabilidad?", "Do I need accounting knowledge?"), a: tr("No. Registras ventas y egresos con campos simples y la app calcula punto de equilibrio, IVA y retención. Para decisiones tributarias, consulta a tu contador.", "No. You record sales and expenses in simple fields and the app calculates break-even, VAT and withholding. For tax decisions, talk to your accountant.") },
  ];
  const ROWS = [
    { c: tr("Ingresos octubre", "October income"), v: tr("$ 18.420.000", "$ 18,420,000"), d: '+12%', up: true },
    { c: tr("Egresos operativos", "Operating expenses"), v: tr("$ 6.870.000", "$ 6,870,000"), d: '−4%', up: true },
    { c: tr("IVA a pagar", "VAT payable"), v: tr("$ 1.240.000", "$ 1,240,000"), d: tr("Vence 20", "Due on the 20th"), up: false },
    { c: tr("Flujo proyectado 30d", "30-day projected cash flow"), v: tr("$ 9.310.000", "$ 9,310,000"), d: tr("Sano", "Healthy"), up: true },
  ];

  return (
    <>
      <SeoHead
        title={tr("Gestión financiera para freelancers", "Financial management for freelancers")}
        description={tr("Registra ventas y egresos, calcula tu tarifa por hora freelance, el IVA y el flujo de caja en un solo panel. Finanzas para freelancers en Colombia.", "Record sales and expenses, work out your freelance hourly rate, VAT and cash flow in one dashboard. Finance built for freelancers in Colombia.")}
        path="/funciones/finanzas"
        jsonLd={[
          softwareApplicationSchema(),
          faqPageSchema(FAQS.map((f) => ({ q: f.q, a: f.a }))),
          breadcrumbSchema([{ name: tr("Inicio", "Home"), path: '/' }, { name: tr("Producto", "Product"), path: '/funciones' }, { name: tr("Finanzas", "Finance"), path: '/funciones/finanzas' }]),
        ]}
      />
      <FeaturePageLayout
        eyebrow={tr("Finanzas", "Finance")}
        title={tr("Gestión financiera para freelancers y pequeños negocios", "Financial management for freelancers and small businesses")}
        subtitle={tr("Ingresos, egresos, costos y flujo de caja en un solo panel, con el IVA colombiano calculado sin hojas de cálculo aparte.", "Income, expenses, costs and cash flow in a single dashboard, with Colombian VAT calculated without side spreadsheets.")}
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
        <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr("Preguntas frecuentes sobre finanzas", "Finance FAQ")} />
        <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{tr("Por qué separar finanzas en varias herramientas te cuesta margen", "Why splitting finances across several tools costs you margin")}</h2>
              <p className="mt-3 text-[#57524a]">
                {tr("Cuando ingresos, egresos y horas viven en archivos distintos, calcular tu rentabilidad real requiere cruzar datos manualmente cada vez. Ferova One calcula punto de equilibrio, margen por servicio y flujo de caja proyectado en tiempo real, a partir de los mismos datos que ya registras.", "When income, expenses and hours live in separate files, working out your real profitability means cross-checking data by hand every time. Ferova One calculates break-even, margin per service and projected cash flow in real time, from the same data you already record.")}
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
