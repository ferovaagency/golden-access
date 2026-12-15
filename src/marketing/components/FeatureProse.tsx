import { Reveal } from './Reveal';

export interface ProseSection {
  heading: string;
  paragraphs: string[];
}

export interface ProseFaq {
  q: string;
  a: string;
}

/** JSON-LD FAQPage a partir de las mismas preguntas que se ven en pantalla. */
export function faqPageSchema(faqs: ProseFaq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** Texto editorial de las paginas /funciones*: secciones H2 + preguntas frecuentes H3. Texto plano, rastreable. */
export function FeatureProse({ sections, faqs, faqTitle }: { sections: ProseSection[]; faqs?: ProseFaq[]; faqTitle?: string }) {
  return (
    <section className="border-t border-[var(--ferova-line)]">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <Reveal>
          {sections.map((s) => (
            <div key={s.heading} className="mb-10 last:mb-0">
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{s.heading}</h2>
              {s.paragraphs.map((p) => (
                <p key={p} className="mt-3 text-[#57524a]">{p}</p>
              ))}
            </div>
          ))}
          {faqs && faqs.length > 0 && (
            <div className="mt-12">
              <h2 className="font-display text-2xl font-semibold text-[#1f1b16]">{faqTitle}</h2>
              {faqs.map((f) => (
                <div key={f.q} className="mt-5">
                  <h3 className="font-display text-base font-semibold text-[#1f1b16]">{f.q}</h3>
                  <p className="mt-1 text-[#57524a]">{f.a}</p>
                </div>
              ))}
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
