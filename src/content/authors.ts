// Manual_Landing_Blog_SEO_Ferova_One, sec. 14: "Autores del blog" queda
// explicitamente pendiente de confirmar. Este placeholder deja la
// arquitectura (Person schema, biografia, enlace /autores/:slug) lista para
// cuando existan autores reales -- reemplazar antes de publicar en serio.
export interface Author {
  slug: string;
  name: string;
  role: string;
  bio: string;
}

export const AUTHORS: Author[] = [
  {
    slug: 'equipo-ferova',
    name: 'Equipo Ferova',
    role: 'Ferova Agency',
    bio: 'Contenido editorial de Ferova Agency sobre gestión financiera, ventas y operación para pequeñas empresas. Perfil placeholder -- reemplazar con autores reales y su experiencia antes de publicar.',
  },
];

const AUTHORS_EN: Record<string, Partial<Author>> = {
  'equipo-ferova': {
    name: 'Ferova Team',
    bio: 'Editorial content from Ferova Agency on financial management, sales and operations for small businesses.',
  },
};

export function localizeAuthor(author: Author, locale: 'es' | 'en'): Author {
  return locale === 'en' ? { ...author, ...AUTHORS_EN[author.slug] } : author;
}

export function getAuthor(slug: string): Author | undefined {
  return AUTHORS.find((author) => author.slug === slug);
}
