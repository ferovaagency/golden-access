import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Search } from 'lucide-react';
import { SeoHead } from '../../seo/SeoHead';
import { breadcrumbSchema } from '../../seo/StructuredData';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { Reveal } from '../components/Reveal';
import { FeatureProse, faqPageSchema } from '../components/FeatureProse';
import { TalentoCard } from '../components/TalentoCard';
import { AppLink, AppNotice } from '../../i18n/AppLink';
import { useTr } from '../../i18n/locale';
import { trackEvent } from '../../lib/analytics';
import type { TalentoPublico } from '../../lib/trabajoService';

// /contratar — página pública para quien CONTRATA. Busca profesionales sin crear cuenta;
// para escribirles sí hace falta cuenta (gratis): así el contacto queda con permiso del profesional.
export default function ContratarPage() {
  const tr = useTr();
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'idle' | 'cargando' | 'listo' | 'error'>('idle');
  const [res, setRes] = useState<TalentoPublico[]>([]);

  async function buscar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim().length < 3) return;
    setEstado('cargando');
    trackEvent('talento_buscar_publico', { largo: texto.trim().length });
    // Import dinámico: el cliente de Supabase usa localStorage y esta página también se prerenderiza en Node.
    try { const { buscarTalentoPublico } = await import('../../lib/trabajoService'); setRes(await buscarTalentoPublico(texto)); setEstado('listo'); }
    catch { setEstado('error'); }
  }

  const FAQS = [
    { q: tr('¿Cuesta algo buscar profesionales?', 'Does it cost anything to search?'), a: tr('No. Buscar y ver perfiles es gratis y no necesitas cuenta. Para escribirle a un profesional creas una cuenta gratuita en Ferova One.', 'No. Searching and viewing profiles is free and needs no account. To message a professional you create a free Ferova One account.') },
    { q: tr('¿Cómo se ordenan los resultados?', 'How are results ranked?'), a: tr('Por qué tan bien coinciden las habilidades y la experiencia del perfil con lo que escribiste. Los perfiles Pro solo desempatan entre perfiles igual de relevantes.', 'By how well the profile’s skills and experience match what you wrote. Pro profiles only break ties between equally relevant profiles.') },
    { q: tr('¿Ferova cobra comisión por el trabajo?', 'Does Ferova take a commission?'), a: tr('No. Ferova One no interviene en el acuerdo ni en el pago: tú y el profesional acuerdan directamente.', 'No. Ferova One is not part of the agreement or the payment: you and the professional agree directly.') },
    { q: tr('¿Cómo contacto a un profesional?', 'How do I contact a professional?'), a: tr('Desde su perfil envías una solicitud con tu mensaje. Si la acepta, ves su correo de contacto. Nadie recibe tus datos sin que tú escribas primero.', 'From their profile you send a request with your message. If they accept, you see their contact email. Nobody gets your details unless you write first.') },
  ];
  const PROSE = [
    {
      heading: tr('Describe lo que necesitas, como se lo contarías a alguien', 'Describe what you need, the way you would tell someone'),
      paragraphs: [tr('Pega la descripción del puesto o escribe en tus palabras el trabajo que quieres resolver: "rediseñar mi tienda en Shopify y mejorar el SEO", "contador para declarar renta", "editor de video para reels". El buscador lee habilidades y experiencia, no solo palabras exactas.', 'Paste the job description or write in your own words the work you need: “redesign my Shopify store and improve SEO”, “accountant for my tax return”, “video editor for reels”. The search reads skills and experience, not just exact words.')],
    },
    {
      heading: tr('Perfiles reales de profesionales independientes', 'Real profiles from independent professionals'),
      paragraphs: [tr('Cada perfil lo arma el propio profesional desde su CV o su sitio web, con su portafolio y, en Pro, testimonios y una página por servicio. Solo aparecen quienes aceptaron ser encontrados.', 'Each profile is built by the professional from their CV or website, with their portfolio and, on Pro, testimonials and a page per service. Only people who agreed to be found appear here.')],
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] font-sans text-[#1f1b16]">
      <SeoHead
        title={tr('Contrata freelancers y profesionales independientes', 'Hire freelancers and independent professionals')}
        description={tr('Describe el trabajo que necesitas y encuentra freelancers con las habilidades y el portafolio adecuados. Buscar es gratis, sin comisiones.', 'Describe the work you need and find freelancers with the right skills and portfolio. Searching is free, with no commissions.')}
        path="/contratar"
        jsonLd={[
          faqPageSchema(FAQS),
          breadcrumbSchema([{ name: tr('Inicio', 'Home'), path: '/' }, { name: tr('Contratar profesionales', 'Hire professionals'), path: '/contratar' }]),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 md:py-20">
          <Reveal>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">{tr('Para quien contrata', 'For people hiring')}</span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-5xl">{tr('Encuentra al profesional que tu proyecto necesita', 'Find the professional your project needs')}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-[#57524a]">{tr('Escribe o pega lo que buscas. Te mostramos freelancers con las habilidades, la experiencia y el portafolio que encajan. Gratis y sin comisiones.', 'Write or paste what you are looking for. We show you freelancers whose skills, experience and portfolio fit. Free and commission-free.')}</p>
          </Reveal>
          <form onSubmit={buscar} className="mx-auto mt-8 max-w-2xl text-left">
            <label htmlFor="contratar-busqueda" className="sr-only">{tr('Qué necesitas', 'What you need')}</label>
            <textarea
              id="contratar-busqueda"
              rows={4}
              maxLength={2000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={tr('Ej.: Necesito un diseñador para rediseñar mi tienda en Shopify y mejorar el SEO de las fichas de producto.', 'E.g.: I need a designer to redesign my Shopify store and improve product page SEO.')}
              className="w-full rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 text-sm shadow-[var(--ferova-shadow)] outline-none focus:border-[var(--ferova-brand)]"
            />
            <button
              type="submit"
              disabled={estado === 'cargando' || texto.trim().length < 3}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)] disabled:opacity-60 sm:w-auto"
            >
              {estado === 'cargando' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {tr('Buscar profesionales', 'Search professionals')}
            </button>
          </form>
        </div>
      </section>

      {estado !== 'idle' && (
        <section className="border-b border-[var(--ferova-line)] bg-[var(--ferova-soft)]" aria-live="polite">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            {estado === 'cargando' && <p className="text-sm text-[#57524a]">{tr('Buscando…', 'Searching…')}</p>}
            {estado === 'error' && <p className="text-sm text-red-700">{tr('No pudimos buscar ahora. Intenta de nuevo en unos segundos.', 'We could not search right now. Try again in a few seconds.')}</p>}
            {estado === 'listo' && res.length === 0 && (
              <p className="text-sm text-[#57524a]">{tr('Aún no hay perfiles que coincidan. Prueba con otras palabras o con las habilidades clave del trabajo.', 'No matching profiles yet. Try other words or the key skills for the job.')}</p>
            )}
            {estado === 'listo' && res.length > 0 && (
              <>
                <h2 className="font-display text-xl font-semibold">{tr(`${res.length} profesionales para lo que buscas`, `${res.length} professionals for what you need`)}</h2>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {res.map((p) => <li key={p.slug}><TalentoCard p={p} /></li>)}
                </ul>
                <div className="mt-8 rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-5 sm:flex sm:items-center sm:justify-between">
                  <p className="text-sm text-[#57524a]">{tr('Para escribirles y ver más resultados, crea tu cuenta gratis.', 'To message them and see more results, create your free account.')}</p>
                  <AppLink onClick={() => trackEvent('signup_start', { path: 'contratar_resultados' })} className="mt-3 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--ferova-brand-2)] sm:mt-0">
                    {tr('Crear cuenta gratis', 'Create free account')} <ArrowRight className="h-4 w-4" />
                  </AppLink>
                </div>
                <AppNotice className="mt-2 text-xs text-[#57524a]" />
              </>
            )}
          </div>
        </section>
      )}

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-3">
          {[
            [tr('1. Describe el trabajo', '1. Describe the job'), tr('Pega el aviso o escríbelo con tus palabras.', 'Paste the posting or write it your way.')],
            [tr('2. Compara perfiles', '2. Compare profiles'), tr('Habilidades, experiencia y portafolio, ordenados por qué tan bien encajan.', 'Skills, experience and portfolio, ranked by fit.')],
            [tr('3. Envía tu solicitud', '3. Send your request'), tr('Con una cuenta gratis le escribes. Si acepta, quedan en contacto directo.', 'With a free account you message them. If they accept, you are in direct contact.')],
          ].map(([t, d]) => (
            <Reveal key={t}>
              <h2 className="font-display text-lg font-semibold">{t}</h2>
              <p className="mt-2 text-sm text-[#57524a]">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr('Preguntas frecuentes para quien contrata', 'FAQ for people hiring')} />

      <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('¿Eres freelancer?', 'Are you a freelancer?')}</h2>
          <p className="mt-2 text-[#57524a]">{tr('Crea tu perfil profesional desde tu CV o tu sitio web y aparece cuando te busquen.', 'Build your professional profile from your CV or website and show up when people search.')}</p>
          <Link to="/profesionales" className="mt-5 inline-flex items-center gap-2 font-medium text-[var(--ferova-brand)] hover:underline">
            {tr('Crear mi perfil profesional', 'Create my professional profile')} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
