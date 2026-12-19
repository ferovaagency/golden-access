import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, FileText, Globe, Search, Star } from 'lucide-react';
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

// /profesionales — página pública para atraer a FREELANCERS: qué es el perfil profesional, qué
// incluye cada plan y una vitrina con perfiles reales ya publicados (enlazan a /talento/:slug).
export default function ProfesionalesPage() {
  const tr = useTr();
  const [perfiles, setPerfiles] = useState<TalentoPublico[] | null>(null);
  // Import dinámico: el cliente de Supabase usa localStorage y esta página también se prerenderiza en Node.
  useEffect(() => { import('../../lib/trabajoService').then((m) => m.directorioTalento(24)).then(setPerfiles).catch(() => setPerfiles([])); }, []);

  const PLANES = [
    {
      nombre: tr('Gratis', 'Free'),
      items: [tr('Perfil con enlace para compartir', 'Profile with a shareable link'), tr('Armado desde tu CV o tu sitio web', 'Built from your CV or website'), tr('Portafolio con tus trabajos', 'Portfolio with your work')],
    },
    {
      nombre: 'Medio',
      items: [tr('Todo lo de Gratis', 'Everything in Free'), tr('Apareces en el buscador de quien contrata', 'You appear in the hiring search'), tr('Perfil visible en Google', 'Profile visible on Google'), tr('Puedes salir entre los 3 sugeridos', 'You can be one of the top 3 suggested')],
    },
    {
      nombre: 'Pro',
      items: [tr('Todo lo de Medio', 'Everything in Medio'), tr('Una página por cada servicio', 'One page per service'), tr('Testimonios y enlace a tu sitio', 'Testimonials and a link to your site'), tr('Desempate a tu favor ante perfiles igual de relevantes', 'Ties broken in your favor among equally relevant profiles')],
    },
  ];
  const FAQS = [
    { q: tr('¿Tengo que llenar el perfil a mano?', 'Do I have to fill the profile in by hand?'), a: tr('No. Subes tu CV en PDF (o el PDF de tu perfil de LinkedIn) o pegas el enlace de tu sitio web, y la IA arma un borrador con tus habilidades, servicios y portafolio. Tú lo revisas y lo publicas.', 'No. Upload your CV as a PDF (or your LinkedIn profile PDF) or paste your website link, and the AI drafts it with your skills, services and portfolio. You review it and publish it.') },
    { q: tr('¿Quién puede ver mi perfil?', 'Who can see my profile?'), a: tr('Solo si tú lo publicas. Tú eliges si aparece en buscadores como Google y si quien contrata puede ver tu correo cuando aceptas su solicitud.', 'Only if you publish it. You choose whether it appears on search engines like Google and whether hirers can see your email when you accept their request.') },
    { q: tr('¿Ferova cobra comisión por los trabajos que consiga?', 'Does Ferova take a cut of the work I land?'), a: tr('No. El acuerdo y el pago son directamente entre tú y tu cliente.', 'No. The agreement and the payment are directly between you and your client.') },
  ];
  const PROSE = [
    {
      heading: tr('Un perfil que trabaja por ti', 'A profile that works for you'),
      paragraphs: [tr('Quien contrata en Ferova One describe el trabajo que necesita y el buscador le muestra los perfiles cuyas habilidades y experiencia encajan. Tu perfil es tu carta de presentación: titular, ciudad, habilidades, experiencia y los proyectos de tu portafolio.', 'People hiring on Ferova One describe the work they need and the search shows the profiles whose skills and experience fit. Your profile is your introduction: headline, city, skills, experience and the projects in your portfolio.')],
    },
    {
      heading: tr('Y el resto de tu negocio en el mismo lugar', 'And the rest of your business in the same place'),
      paragraphs: [tr('Cuando consigues el cliente, Ferova One te ayuda a cobrar con criterio: costos, precio recomendado por servicio, horas, proyectos y un asistente con IA que conoce tu negocio.', 'Once you land the client, Ferova One helps you charge with judgment: costs, recommended price per service, hours, projects and an AI assistant that knows your business.')],
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--ferova-canvas)] font-sans text-[#1f1b16]">
      <SeoHead
        title={tr('Perfil profesional para freelancers: consigue clientes', 'Professional profile for freelancers: get clients')}
        description={tr('Crea tu perfil profesional desde tu CV o tu sitio web, muestra tu portafolio y aparece cuando las empresas buscan freelancers. Sin comisiones.', 'Build your professional profile from your CV or website, show your portfolio and appear when companies look for freelancers. No commissions.')}
        path="/profesionales"
        jsonLd={[
          faqPageSchema(FAQS),
          breadcrumbSchema([{ name: tr('Inicio', 'Home'), path: '/' }, { name: tr('Profesionales', 'Professionals'), path: '/profesionales' }]),
        ]}
      />
      <MarketingHeader />

      <section className="border-b border-[var(--ferova-line)]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20">
          <Reveal>
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--ferova-brand)]">{tr('Para freelancers', 'For freelancers')}</span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{tr('Que te encuentren los clientes que buscan lo que haces', 'Get found by clients looking for what you do')}</h1>
            <p className="mt-4 text-base text-[#57524a]">{tr('Sube tu CV o pega el enlace de tu sitio web: armamos tu perfil profesional con tu portafolio en minutos. Publícalo y aparece cuando una empresa describa el trabajo que necesita.', 'Upload your CV or paste your website link: we build your professional profile with your portfolio in minutes. Publish it and show up when a company describes the work it needs.')}</p>
            <AppLink onClick={() => trackEvent('signup_start', { path: 'profesionales_hero' })} className="mt-8 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
              {tr('Crear mi perfil gratis', 'Create my free profile')} <ArrowRight className="h-4 w-4" />
            </AppLink>
            <AppNotice className="mt-2 text-xs text-[#57524a]" />
          </Reveal>
          <Reveal>
            <ul className="space-y-3">
              {[
                [FileText, tr('Desde tu CV', 'From your CV'), tr('Sube el PDF y la IA saca habilidades, experiencia y servicios.', 'Upload the PDF and the AI pulls out skills, experience and services.')],
                [Globe, tr('Desde tu sitio web', 'From your website'), tr('Lee tu página y tu portafolio, con los enlaces a cada trabajo.', 'It reads your site and portfolio, with links to each project.')],
                [Search, tr('En el buscador de quien contrata', 'In the hiring search'), tr('Te encuentran por lo que sabes hacer, no por palabras exactas.', 'People find you by what you can do, not exact keywords.')],
              ].map(([Icon, t, d]) => {
                const I = Icon as typeof FileText;
                return (
                  <li key={t as string} className="flex gap-3 rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-4 shadow-[var(--ferova-shadow)]">
                    <I className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ferova-brand)]" />
                    <div><p className="font-medium">{t as string}</p><p className="text-sm text-[#57524a]">{d as string}</p></div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Qué incluye tu perfil en cada plan', 'What your profile includes on each plan')}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {PLANES.map((p) => (
              <div key={p.nombre} className="rounded-[var(--ferova-radius-card)] border border-[var(--ferova-line)] bg-[var(--ferova-surface)] p-6">
                <h3 className="font-display text-lg font-semibold">{p.nombre}</h3>
                <ul className="mt-3 space-y-2">{p.items.map((it) => <li key={it} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ferova-brand)]" /> {it}</li>)}</ul>
              </div>
            ))}
          </div>
          <Link to="/precios" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-[var(--ferova-brand)] hover:underline">{tr('Ver precios de los planes', 'See plan pricing')} <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      {perfiles && perfiles.length > 0 && (
        <section className="border-b border-[var(--ferova-line)]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="inline-flex items-center gap-2 font-display text-2xl font-semibold"><Star className="h-5 w-5 text-[var(--ferova-brand)]" /> {tr('Profesionales en Ferova One', 'Professionals on Ferova One')}</h2>
            <p className="mt-2 text-sm text-[#57524a]">{tr('Perfiles publicados por sus dueños. ¿Buscas contratar?', 'Profiles published by their owners. Looking to hire?')} <Link to="/contratar" className="font-medium text-[var(--ferova-brand)] underline">{tr('Busca por lo que necesitas', 'Search by what you need')}</Link>.</p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {perfiles.map((p) => <li key={p.slug}><TalentoCard p={p} /></li>)}
            </ul>
          </div>
        </section>
      )}

      <FeatureProse sections={PROSE} faqs={FAQS} faqTitle={tr('Preguntas frecuentes sobre el perfil profesional', 'Professional profile FAQ')} />

      <section className="border-t border-[var(--ferova-line)] bg-[var(--ferova-soft)]">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h2 className="font-display text-2xl font-semibold">{tr('Tu próximo cliente puede estar buscándote hoy', 'Your next client may be looking for you today')}</h2>
          <AppLink onClick={() => trackEvent('signup_start', { path: 'profesionales_final' })} className="mt-5 inline-flex items-center gap-2 rounded-[var(--ferova-radius-pill)] bg-[var(--ferova-brand)] px-6 py-3 font-display font-medium text-white hover:bg-[var(--ferova-brand-2)]">
            {tr('Crear mi perfil gratis', 'Create my free profile')} <ArrowRight className="h-4 w-4" />
          </AppLink>
          <AppNotice className="mt-2 text-xs text-[#57524a]" />
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
