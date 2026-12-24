import { useEffect, useRef, useState } from "react";
import { DemoVideo } from "../marketing/landing/DemoVideo";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  FileSpreadsheet,
  FolderKanban,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { SeoHead } from "../seo/SeoHead";
import { useLocale, useTr } from "../i18n/locale";
import { AppLink, AppNotice } from "../i18n/AppLink";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";
import {
  organizationSchema,
  websiteSchema,
  softwareApplicationSchema,
} from "../seo/StructuredData";
import { getPlanCatalog } from "../lib/planService";
import { trackEvent } from "../lib/analytics";
import { FerovaBrand } from "../marketing/landing/FerovaBrand";
import { ProductPreview } from "../marketing/landing/ProductPreview";
import { LandingPricing } from "../marketing/landing/LandingPricing";
import { getHomeContent } from "../marketing/landing/content";
import "../marketing/landing/landing.css";

// Recorrido de la página (consultoría ID 1840, E4 §3): valor → problema →
// beneficios → funcionalidades y demo → cómo empezar → planes → FAQ → cierre.
const getSteps = (tr: ReturnType<typeof useTr>) => [
  {
    n: "01",
    title: tr("Elige tu plan.", "Pick your plan."),
    text: tr("Empieza con el plan Gratis, sin tarjeta. Sube a Medio o Pro cuando tu negocio lo pida.", "Start on the Free plan, no card needed. Move up to Medio or Pro when your business asks for it."),
  },
  {
    n: "02",
    title: tr("Configura tu información.", "Set up your business."),
    text: tr("En cinco pasos cargas tu empresa, tus servicios, tus clientes y tus costos fijos. Al terminar ya tienes tu punto de equilibrio.", "Five steps to load your company, services, clients and fixed costs. By the end you already have your break-even point."),
  },
  {
    n: "03",
    title: tr("Gestiona con mayor claridad.", "Run it with clarity."),
    text: tr("Registra horas, ingresos y gastos; revisa precios recomendados y decide con números, no con intuición.", "Log hours, income and expenses, check recommended prices and decide with numbers, not gut feeling."),
  },
];

const getBeneficios = (tr: ReturnType<typeof useTr>) => [
  {
    icon: Wallet,
    title: tr("Controla tu rentabilidad", "Stay on top of profitability"),
    text: tr("Relaciona costos, horas y metas para establecer tarifas con criterios económicos, servicio por servicio.", "Connect costs, hours and goals to set rates on solid economics, service by service."),
  },
  {
    icon: CalendarDays,
    title: tr("Organiza tu trabajo", "Organize your work"),
    text: tr("Administra proyectos, tareas y compromisos desde un entorno integrado, con una agenda que protege tu tiempo.", "Manage projects, tasks and commitments in one place, with a calendar that protects your time."),
  },
  {
    icon: FolderKanban,
    title: tr("Gestiona tus oportunidades", "Manage your pipeline"),
    text: tr("Centraliza la información de tus clientes y da seguimiento a tus actividades comerciales sin otra herramienta.", "Keep client information together and follow up on sales activity without another tool."),
  },
  {
    icon: Sparkles,
    title: tr("Apóyate en inteligencia artificial", "Lean on artificial intelligence"),
    text: tr("Planificación y análisis asistidos por IA para entender tus números y decidir el siguiente paso.", "AI-assisted planning and analysis to read your numbers and choose the next step."),
  },
];

function TrialLink({
  source,
  children,
  className = "fo-button-primary",
}: {
  source: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const tr = useTr();
  const track = () => trackEvent("hero_primary_cta", { path: "/", source });
  // "Empezar gratis" siempre va a /app; los enlaces que dicen "planes" bajan a #precios.
  if (children) {
    return (
      <a className={`fo-button ${className}`} href="#precios" onClick={track}>
        {children}
        <ArrowRight size={17} aria-hidden="true" />
      </a>
    );
  }
  return (
    <AppLink className={`fo-button ${className}`} onClick={track}>
      {tr("Empezar gratis", "Start for free")}
      <ArrowRight size={17} aria-hidden="true" />
    </AppLink>
  );
}

function LandingHeader() {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  const closeMenu = () => setOpen(false);
  return (
    <header className="fo-header">
      <div className="fo-container fo-header-inner">
        <FerovaBrand />
        <nav className="fo-desktop-nav" aria-label={tr("Navegación principal", "Main navigation")}>
          <a href="#producto">{tr("Producto", "Product")}</a>
          <a href="#como-funciona">{tr("Cómo funciona", "How it works")}</a>
          <a href="#precios">{tr("Precios", "Pricing")}</a>
          <Link to="/contratar">{tr("Contratar", "Hire")}</Link>
          <Link to="/blog">{tr("Recursos", "Resources")}</Link>
        </nav>
        <div className="fo-header-actions">
          <LanguageSwitcher />
          <AppLink
            className="fo-login"
            onClick={() => trackEvent("login_click", { path: "/", source: "header" })}
          >
            {tr("Entrar", "Log in")}
          </AppLink>
          <TrialLink source="header" />
          <button
            ref={menuButton}
            type="button"
            className="fo-menu-button"
            aria-label={open ? tr("Cerrar menú", "Close menu") : tr("Abrir menú", "Open menu")}
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="landing-mobile-menu" className="fo-mobile-nav" aria-label={tr("Navegación móvil", "Mobile navigation")}>
          <a href="#producto" onClick={closeMenu}>
            {tr("Producto", "Product")}
          </a>
          <a href="#como-funciona" onClick={closeMenu}>
            {tr("Cómo funciona", "How it works")}
          </a>
          <a href="#precios" onClick={closeMenu}>
            {tr("Planes y precios", "Plans and pricing")}
          </a>
          <Link to="/contratar" onClick={closeMenu}>
            {tr("Contratar profesionales", "Hire professionals")}
          </Link>
          <Link to="/blog" onClick={closeMenu}>
            {tr("Recursos", "Resources")}
          </Link>
          <AppLink onClick={closeMenu}>
            {tr("Iniciar sesión ", "Sign in ")}<ArrowUpRight size={16} />
          </AppLink>
          <AppNotice />
        </nav>
      )}
    </header>
  );
}

export default function Landing() {
  const tr = useTr();
  const locale = useLocale();
  const home = getHomeContent(locale);
  const steps = getSteps(tr);
  const beneficios = getBeneficios(tr);
  const startingPrice = getPlanCatalog()[0].precioMensual;
  useEffect(() => {
    let active = true;
    // Preserve OAuth returns without loading the auth client in the server render.
    void import("../lib/supabase")
      .then(async ({ supabase, consumePostLoginReturn }) => {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active && data.session?.user && consumePostLoginReturn() === "/app")
          window.location.replace(locale === "en" ? "/app?lang=en" : "/app");
      })
      .catch(() => {
        if (import.meta.env.DEV)
          console.warn("No se pudo comprobar la sesión; el acceso sigue disponible en /app.");
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="fo-landing">
      <SeoHead
        title={home.title}
        description={home.description}
        path="/"
        jsonLd={[
          organizationSchema(),
          websiteSchema(),
          softwareApplicationSchema({ price: String(startingPrice), priceCurrency: "USD", locale }),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: home.faq.map((item) => ({
              "@type": "Question",
              name: item.question,
              acceptedAnswer: { "@type": "Answer", text: item.answer },
            })),
          },
        ]}
      />
      <a className="fo-skip" href="#contenido">
        {tr("Saltar al contenido", "Skip to content")}
      </a>
      <LandingHeader />
      <main id="contenido">
        <section className="fo-hero fo-container" aria-labelledby="hero-title">
          <div className="fo-hero-copy">
            <p className="fo-eyebrow">
              <span aria-hidden="true" />
              {tr("PARA FREELANCERS Y PROFESIONALES INDEPENDIENTES", "FOR FREELANCERS AND INDEPENDENT PROFESSIONALS")}
            </p>
            <h1 id="hero-title">
              {tr("Deja de adivinar", "Stop guessing")}
              <br />
              <span>{tr("cuánto cobrar.", "what to charge.")}</span>
            </h1>
            <p className="fo-hero-subtitle">{tr("Conoce tus costos. Organiza tu trabajo. Mejora tus decisiones.", "Know your costs. Organize your work. Make better decisions.")}</p>
            <p className="fo-hero-description">
              {tr("Ferova One reúne finanzas, proyectos, CRM e inteligencia artificial para ayudarte a gestionar tu negocio independiente desde un solo lugar.", "Ferova One brings finances, projects, CRM and artificial intelligence together so you can run your independent business from one place.")}
            </p>
            <div className="fo-hero-ctas">
              <TrialLink source="hero_explorar_planes">{tr("Explorar planes", "Explore plans")}</TrialLink>
              <a
                href="#demo"
                className="fo-demo-link"
                onClick={() => trackEvent("hero_demo_open", { path: "/" })}
              >
                {tr("Ver demostración ", "Watch the demo ")}<ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
            <p className="fo-trust">
              <Check size={15} aria-hidden="true" />{tr(" Sin tarjeta ", " No card ")}<span>·</span>{tr(" Sin instalaciones", " Nothing to install")}{" "}
              <span>·</span>{tr(" Desde USD ", " From USD ")}{startingPrice}{tr("/mes", "/month")}
            </p>
            <div className="fo-hero-foot">
              <span className="fo-small-monogram" aria-hidden="true">
                f.
              </span>
              <p>
                {tr("Hecho para freelancers, consultores", "Built for freelancers, consultants")}
                <br />{tr("y pequeñas agencias.", "and small agencies.")}
              </p>
            </div>
          </div>
          <div className="fo-hero-visual">
            <div className="fo-preview-label">
              <span className="fo-small-label">{tr("MENOS PESTAÑAS. MÁS PERSPECTIVA.", "FEWER TABS. MORE PERSPECTIVE.")}</span>
              <span aria-hidden="true">↘</span>
            </div>
            <ProductPreview />
            <div className="fo-preview-below">
              <span aria-hidden="true">✦</span>{tr(" Tu operación conectada, de principio a fin.", " Your operation connected, end to end.")}
            </div>
          </div>
        </section>
        <div className="fo-connection-strip">
          <div className="fo-container">
            <span>{tr("Todo lo que mueve tu negocio.", "Everything that drives your business.")}</span>
            <span>
              <FolderKanban size={17} />
              {tr("Proyectos", "Projects")}
            </span>
            <span>
              <Clock3 size={17} />
              {tr("Horas", "Hours")}
            </span>
            <span>
              <Wallet size={17} />
              {tr("Finanzas", "Finances")}
            </span>
            <span>
              <CalendarDays size={17} />
              Planner
            </span>
            <span>
              <Sparkles size={17} />
              {tr("Asistente IA", "AI assistant")}
            </span>
          </div>
        </div>
        <section id="problema" className="fo-section fo-container fo-problem" aria-labelledby="problema-title">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("EL PROBLEMA", "THE PROBLEM")}</p>
              <h2 id="problema-title">
                {tr("Tu talento tiene valor.", "Your talent has value.")}
                <br />
                {tr("¿Sabes cuánto ganas realmente con cada proyecto?", "Do you know what you really earn on each project?")}
              </h2>
            </div>
            <p>
              {tr("Cuando trabajas de manera independiente, administrar clientes, proyectos, horas, costos y pagos se vuelve una tarea más. Si esa información está dispersa, es difícil fijar tarifas adecuadas y saber qué servicio te deja margen y cuál te lo quita. Ferova One conecta esas piezas para que gestiones tu actividad con claridad.", "When you work for yourself, managing clients, projects, hours, costs and payments becomes one more job. If that information is scattered, it is hard to set the right rates and to know which service leaves you a margin and which one eats it. Ferova One connects those pieces so you can run your work with clarity.")}
            </p>
          </div>
        </section>
        <section id="beneficios" className="fo-section fo-container" aria-labelledby="beneficios-title">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("LO QUE GANAS", "WHAT YOU GET")}</p>
              <h2 id="beneficios-title">
                {tr("Más control sobre tu negocio.", "More control over your business.")}
                <br />
                {tr("Más claridad para decidir.", "More clarity to decide.")}
              </h2>
            </div>
            <p>{tr("Cuatro resultados concretos, sin prometer cifras que dependen de tu trabajo.", "Four concrete outcomes, with no promises about figures that depend on your own work.")}</p>
          </div>
          <div className="fo-four">
            {beneficios.map((b) => (
              <article key={b.title} className="fo-four-card">
                <div className="fo-feature-icon">
                  <b.icon size={22} />
                </div>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="producto" className="fo-section fo-container">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("FUNCIONALIDADES", "FEATURES")}</p>
              <h2>
                {tr("Las herramientas que necesitas", "The tools you need")}
                <br />
                {tr("para tu negocio independiente.", "for your independent business.")}
              </h2>
            </div>
            <p>
              {tr("Cuatro bloques: finanzas y rentabilidad, proyectos y planificación, clientes y oportunidades, e inteligencia de negocio. Todo con tus datos reales.", "Four blocks: finances and profitability, projects and planning, clients and opportunities, and business intelligence. All on your real data.")}
            </p>
          </div>
          <div className="fo-benefits">
            <article className="fo-benefit fo-benefit-finance">
              <div className="fo-feature-icon">
                <Wallet size={23} />
              </div>
              <h3>
                {tr("Finanzas y", "Finances and")}
                <br />
                {tr("rentabilidad.", "profitability.")}
              </h3>
              <p>
                {tr("Ingresos, gastos, costos y resultado por servicio. Precio recomendado, punto de equilibrio y cuentas por cobrar en un solo lugar.", "Income, expenses, costs and results by service. Recommended price, break-even point and receivables in one place.")}
              </p>
              <div className="fo-profit-example">
                <div>
                  <span>{tr("Proyecto de identidad", "Brand identity project")}</span>
                  <span>{tr("Ejemplo · COP", "Example · COP")}</span>
                </div>
                <div>
                  <span>{tr("Ingreso registrado", "Income recorded")}</span>
                  <b>{tr("$2.400.000", "COP 2,400,000")}</b>
                </div>
                <div>
                  <span>{tr("Costos registrados", "Costs recorded")}</span>
                  <b>{tr("$900.000", "COP 900,000")}</b>
                </div>
                <div className="fo-profit-total">
                  <span>{tr("Margen antes de otros gastos", "Margin before other expenses")}</span>
                  <b>{tr("$1.500.000", "COP 1,500,000")}</b>
                </div>
              </div>
              <Link to="/funciones/finanzas">
                {tr("Conocer las finanzas ", "Explore finances ")}<ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="fo-benefit">
              <div className="fo-feature-icon">
                <CalendarDays size={23} />
              </div>
              <h3>
                {tr("Proyectos y", "Projects and")}
                <br />
                {tr("planificación.", "planning.")}
              </h3>
              <p>
                {tr("Tareas con cliente y fecha, registro de horas y un Smart Planner que prioriza por impacto y protege tu agenda.", "Tasks with client and due date, time tracking and a Smart Planner that ranks by impact and protects your calendar.")}
              </p>
              <div className="fo-agenda-example" aria-label={tr("Ejemplo de agenda", "Sample schedule")}>
                <span>09:00</span>
                <div>
                  <b>{tr("Identidad · Estudio Norte", "Identity · Estudio Norte")}</b>
                  <small>{tr("Trabajo enfocado · 90 min", "Focused work · 90 min")}</small>
                </div>
                <span>11:00</span>
                <div>
                  <b>{tr("Revisión con Casa Oliva", "Review with Casa Oliva")}</b>
                  <small>{tr("Reunión · 30 min", "Meeting · 30 min")}</small>
                </div>
              </div>
              <Link to="/funciones/planner">
                {tr("Explorar el Planner ", "Explore the Planner ")}<ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="fo-benefit">
              <div className="fo-feature-icon">
                <FolderKanban size={23} />
              </div>
              <h3>
                {tr("Clientes y", "Clients and")}
                <br />
                {tr("oportunidades.", "opportunities.")}
              </h3>
              <p>
                {tr("Clientes, objetivos, entregables y seguimiento comercial juntos. El CRM se activa a partir del plan Intermedio.", "Clients, goals, deliverables and sales follow-up together. The CRM comes with the Pro plan.")}
              </p>
              <div className="fo-client-example">
                <span className="fo-client-avatar">N</span>
                <div>
                  <b>Estudio Norte</b>
                  <small>{tr("Identidad de marca · ejemplo", "Brand identity · example")}</small>
                </div>
                <span className="fo-tag">{tr("En marcha", "In progress")}</span>
              </div>
              <div className="fo-client-checks">
                <span>
                  <Check size={15} />
                  {tr("Cliente y servicio", "Client and service")}
                </span>
                <span>
                  <Check size={15} />
                  {tr("Objetivos y entregables", "Goals and deliverables")}
                </span>
                <span>
                  <Check size={15} />
                  {tr("Horas e ingresos", "Hours and income")}
                </span>
              </div>
              <Link to="/funciones">
                {tr("Ver todas las funciones ", "See all features ")}<ArrowUpRight size={16} />
              </Link>
            </article>
          </div>
        </section>
        <section className="fo-ai-section">
          <div className="fo-container fo-ai-grid">
            <div>
              <p className="fo-eyebrow">{tr("INTELIGENCIA DE NEGOCIO", "BUSINESS INTELLIGENCE")}</p>
              <h2>
                {tr("Una segunda mirada.", "A second look.")}
                <br />
                <span>{tr("Con el contexto de tu negocio.", "With your business context.")}</span>
              </h2>
              <p>
                {tr("El asistente de Ferova One usa la información registrada para ayudarte a entender tus números y pensar el siguiente paso.", "The Ferova One assistant uses what you have recorded to help you understand your numbers and think through the next step.")}
              </p>
              <Link to="/funciones/asistente-ia" className="fo-text-link">
                {tr("Conocer el asistente ", "Meet the assistant ")}<ArrowRight size={17} />
              </Link>
            </div>
            <div className="fo-ai-conversation">
              <div className="fo-ai-person">
                <span className="fo-avatar">{tr("Tú", "You")}</span>
                <p>{tr("¿En qué debería enfocarme hoy?", "What should I focus on today?")}</p>
              </div>
              <div className="fo-ai-answer">
                <img src="/brand/ferova-isotipo.png" width="24" height="30" alt="" loading="lazy" />
                <div>
                  <b>{tr("Empecemos por lo que tienes pendiente.", "Let’s start with what is still open.")}</b>
                  <p>
                    {tr("Revisa tus cobros, las tareas prioritarias y el avance de tus proyectos. Con tus registros, podemos poner esas decisiones en contexto.", "Check your collections, priority tasks and project progress. With your records, we can put those decisions in context.")}
                  </p>
                </div>
              </div>
              <p className="fo-example-disclaimer">
                {tr("Conversación ilustrativa. Revisa las respuestas y las cifras antes de tomar decisiones.", "Illustrative conversation. Check answers and figures before making decisions.")}
              </p>
            </div>
          </div>
        </section>
        <section id="nuevo" className="fo-section fo-container" aria-labelledby="nuevo-title">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("NUEVO EN FEROVA ONE", "NEW IN FEROVA ONE")}</p>
              <h2 id="nuevo-title">
                {tr("Consigue clientes", "Land clients")}
                <br />
                {tr("y trae lo que ya tienes.", "and bring what you already have.")}
              </h2>
            </div>
            <p>
              {tr("Tu perfil profesional te pone frente a quien contrata, y tus datos de Excel o Google Sheets entran sin volver a escribirlos.", "Your professional profile puts you in front of people hiring, and your Excel or Google Sheets data comes in without retyping it.")}
            </p>
          </div>
          <div className="fo-benefits">
            <article className="fo-benefit">
              <div className="fo-feature-icon">
                <UserRound size={23} />
              </div>
              <h3>
                {tr("Perfil", "Professional")}
                <br />
                {tr("profesional.", "profile.")}
              </h3>
              <p>
                {tr("Sube tu CV o pega el enlace de tu sitio web y la IA arma tu perfil con habilidades, servicios y portafolio. Publícalo y aparece en Google y en el buscador de clientes.", "Upload your CV or paste your website link and the AI builds your profile with skills, services and portfolio. Publish it and show up on Google and in the client search.")}
              </p>
              <Link to="/profesionales">
                {tr("Crear mi perfil ", "Create my profile ")}<ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="fo-benefit">
              <div className="fo-feature-icon">
                <Search size={23} />
              </div>
              <h3>
                {tr("Buscar", "Find")}
                <br />
                {tr("profesionales.", "professionals.")}
              </h3>
              <p>
                {tr("¿Necesitas contratar? Describe el trabajo con tus palabras y te mostramos los freelancers que encajan, ordenados por relevancia. Gratis y sin comisiones.", "Need to hire? Describe the job in your own words and we show you the freelancers who fit, ranked by relevance. Free and commission-free.")}
              </p>
              <Link to="/contratar">
                {tr("Buscar profesionales ", "Search professionals ")}<ArrowUpRight size={16} />
              </Link>
            </article>
            <article className="fo-benefit">
              <div className="fo-feature-icon">
                <FileSpreadsheet size={23} />
              </div>
              <h3>
                {tr("Migra tus datos", "Move your data")}
                <br />
                {tr("y tu memoria.", "and your memory.")}
              </h3>
              <p>
                {tr("Importa tus clientes y servicios desde Excel o Google Sheets. La Memoria del negocio guarda tus decisiones y procesos para que el asistente responda con tu contexto.", "Import your clients and services from Excel or Google Sheets. Business Memory keeps your decisions and processes so the assistant answers with your context.")}
              </p>
              <Link to="/funciones/asistente-ia">
                {tr("Conocer el asistente ", "Meet the assistant ")}<ArrowUpRight size={16} />
              </Link>
            </article>
          </div>
        </section>
        <section id="demo" className="fo-section fo-container fo-demo" aria-labelledby="demo-title">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("DEMOSTRACIÓN REAL · SIN MAQUETAS", "REAL DEMO · NO MOCKUPS")}</p>
              <h2 id="demo-title">
                {tr("Así se ve", "This is how it looks")}
                <br />
                {tr("por dentro.", "on the inside.")}
              </h2>
            </div>
            <p>
              {tr("Grabación real de Ferova One, sin montajes: de los costos del negocio al precio que deberías cobrar y a cómo cerró el mes.", "A real, unedited recording of Ferova One: from business costs to the price you should charge and how the month closed.")}
            </p>
          </div>
          <DemoVideo />
        </section>
        <section id="como-funciona" className="fo-section fo-container">
          <div className="fo-section-heading">
            <div>
              <p className="fo-eyebrow">{tr("CÓMO EMPEZAR", "GETTING STARTED")}</p>
              <h2>
                {tr("Empieza a organizar tu negocio", "Start organizing your business")}
                <br />
                {tr("en tres pasos.", "in three steps.")}
              </h2>
            </div>
            <p>
              {tr("Sin configurar todo el primer día: con un cliente, un servicio y tus costos fijos ya tienes tu primer número real.", "No need to set everything up on day one: one client, one service and your fixed costs already give you your first real number.")}
            </p>
          </div>
          <div className="fo-steps">
            {steps.map((step) => (
              <article key={step.n}>
                <span>{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
          <div className="fo-center">
            <TrialLink source="how_it_works">{tr("Ver los planes", "See the plans")}</TrialLink>
          </div>
        </section>
        <section className="fo-section fo-container fo-testimonial" aria-labelledby="testimonio-title">
          <p className="fo-eyebrow">{tr("LO DICEN QUIENES YA LO USAN", "FROM PEOPLE ALREADY USING IT")}</p>
          <h2 id="testimonio-title" className="fo-sr-only">{tr("Testimonios", "Testimonials")}</h2>
          <figure className="fo-quote">
            <blockquote>
              <p>{tr("“Estoy usando la plataforma y está muy, muy top. Me centralizo todo.”", "“I’m using the platform and it’s really, really good. It keeps everything in one place for me.”")}</p>
            </blockquote>
            <figcaption>
              <strong>Juan</strong>
              <span>{tr("Consultor de pauta paga y rentabilidad en ecommerce · usuario de Ferova One", "Paid media and ecommerce profitability consultant · Ferova One user")}</span>
            </figcaption>
          </figure>
        </section>
        <section id="precios" className="fo-pricing-section">
          <div className="fo-container">
            <div className="fo-heading-centered">
              <p className="fo-eyebrow">{tr("UN PLAN PARA TU MOMENTO", "A PLAN FOR WHERE YOU ARE")}</p>
              <h2>
                {tr("Empieza por claridad.", "Start with clarity.")}
                <br />
                {tr("Crece a tu ritmo.", "Grow at your pace.")}
              </h2>
              <p>
                {tr("Elige según los clientes que atiendes y las herramientas que necesitas.", "Choose based on how many clients you serve and the tools you need.")}
                <br />
                {tr("Empieza gratis, sin tarjeta.", "Start for free, no card.")}
              </p>
            </div>
            <LandingPricing />
          </div>
        </section>
        <section id="preguntas" className="fo-section fo-container fo-faq">
          <div>
            <p className="fo-eyebrow">{tr("PREGUNTAS FRECUENTES", "FREQUENTLY ASKED QUESTIONS")}</p>
            <h2>
              {tr("Las cosas claras,", "Straight answers,")}
              <br />
              {tr("desde aquí.", "right here.")}
            </h2>
            <p>{tr("Suscripción, planes, cancelación y condiciones, sin letra pequeña.", "Subscription, plans, cancellation and terms, with no fine print.")}</p>
            <Link to="/seguridad" className="fo-text-link">
              <ShieldCheck size={17} />{tr(" Cómo cuidamos tus datos", " How we protect your data")}
            </Link>
          </div>
          <div>
            {home.faq.map((item) => (
              <details key={item.question}>
                <summary>
                  {item.question}
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="fo-final-cta fo-container">
          <div>
            <p className="fo-eyebrow">{tr("EMPIEZA HOY", "START TODAY")}</p>
            <h2>
              {tr("Cobra con criterio.", "Price with judgment.")}
              <br />
              <span>{tr("Decide con tus números.", "Decide with your numbers.")}</span>
            </h2>
            <p>{tr("Empieza gratis y prueba Ferova One con tu propio negocio.", "Start for free and try Ferova One with your own business.")}</p>
            <TrialLink source="footer" className="fo-button-light">{tr("Explorar planes y empezar gratis", "Explore plans and start for free")}</TrialLink>
            <p className="fo-final-note">
              {tr("Plan Gratis para siempre · Sin tarjeta · Subes cuando quieras", "Free plan forever · No card · Upgrade whenever you want")}
            </p>
          </div>
          <img src="/brand/ferova-isotipo.png" width="230" height="283" alt="" loading="lazy" />
        </section>
      </main>
      <footer className="fo-footer fo-container">
        <div className="fo-footer-top">
          <div>
            <FerovaBrand />
            <p>
              {tr("Tu talento mueve el negocio.", "Your talent drives the business.")}
              <br />
              {tr("Ferova One te ayuda a llevarlo.", "Ferova One helps you run it.")}
            </p>
          </div>
          <nav aria-label={tr("Producto", "Product")}>
            <b>{tr("Producto", "Product")}</b>
            <Link to="/funciones/finanzas">{tr("Finanzas", "Finances")}</Link>
            <Link to="/funciones/planner">Planner</Link>
            <Link to="/funciones/crm">CRM</Link>
            <Link to="/precios">{tr("Planes y precios", "Plans and pricing")}</Link>
            <Link to="/profesionales">{tr("Perfil profesional", "Professional profile")}</Link>
            <Link to="/contratar">{tr("Contratar profesionales", "Hire professionals")}</Link>
          </nav>
          <nav aria-label={tr("Recursos", "Resources")}>
            <b>{tr("Recursos", "Resources")}</b>
            <Link to="/blog">{tr("Guías para tu negocio", "Guides for your business")}</Link>
            <Link to="/blog/cliente-rentable">{tr("Rentabilidad por cliente", "Profitability by client")}</Link>
            <a hrefLang="es" href="/novedades">{tr("Novedades", "What’s new (in Spanish)")}</a>
            <a hrefLang="es" href="/seguridad">{tr("Seguridad", "Security (in Spanish)")}</a>
          </nav>
          <nav aria-label="Legal">
            <b>Legal</b>
            <Link to="/privacidad">{tr("Privacidad", "Privacy")}</Link>
            <Link to="/terminos">{tr("Términos", "Terms")}</Link>
            <a hrefLang="es" href="/reembolsos">{tr("Reembolsos", "Refunds (in Spanish)")}</a>
            <a hrefLang="es" href="/subencargados">{tr("Subencargados", "Subprocessors (in Spanish)")}</a>
          </nav>
        </div>
        <div className="fo-footer-bottom">
          <span>© {new Date().getFullYear()}{tr(" Ferova One · Un producto de Ferova.", " Ferova One · A Ferova product.")}</span>
          <span>{tr("Hecho para trabajar con claridad.", "Made to work with clarity.")}</span>
          <LanguageSwitcher />
        </div>
      </footer>
    </div>
  );
}
