// Firma editorial del blog. Los articulos se firman como equipo hasta que se
// confirmen autores individuales (Manual_Landing_Blog_SEO_Ferova_One, sec. 14).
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
    bio: 'Contenido editorial de Ferova Agency sobre gestión financiera, ventas y operación para pequeñas empresas.',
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
