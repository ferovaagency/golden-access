import type { ComponentType } from 'react';
import type { Locale } from '../../i18n/locale';
import type { PostMeta } from '../../content/blog/postMeta';

export interface Post {
  meta: PostMeta;
  Component: ComponentType<Record<string, unknown>>;
}

interface MdxModule {
  default: ComponentType<Record<string, unknown>>;
  meta: PostMeta;
}

// Las versiones en ingles viven en src/content/blog/en/ con el mismo slug.
// import.meta.glob compila en build time -- cada .mdx nuevo en
// src/content/blog/ aparece aca automaticamente, sin tocar este archivo.
const modules = import.meta.glob<MdxModule>('/src/content/blog/*.mdx', { eager: true });

const modulesEn = import.meta.glob<MdxModule>('/src/content/blog/en/*.mdx', { eager: true });

function toPosts(source: Record<string, MdxModule>): Post[] {
  return Object.values(source)
    .map((mod) => ({ meta: mod.meta, Component: mod.default }))
    .sort((a, b) => b.meta.publishedAt.localeCompare(a.meta.publishedAt));
}

const allPosts: Record<Locale, Post[]> = { es: toPosts(modules), en: toPosts(modulesEn) };

/** Solo lo que es seguro mostrar en el sitio publico. */
export function getPublishedPosts(locale: Locale = 'es'): Post[] {
  return allPosts[locale].filter((post) => post.meta.status === 'published');
}

export function getPostBySlug(slug: string, locale: Locale = 'es'): Post | undefined {
  return getPublishedPosts(locale).find((post) => post.meta.slug === slug);
}

export function getPostsByCategory(categorySlug: string, locale: Locale = 'es'): Post[] {
  return getPublishedPosts(locale).filter((post) => post.meta.category === categorySlug);
}

export function getPostsByAuthor(authorSlug: string, locale: Locale = 'es'): Post[] {
  return getPublishedPosts(locale).filter((post) => post.meta.authorSlug === authorSlug);
}

export function getRelatedPosts(post: Post, locale: Locale = 'es'): Post[] {
  const bySlug = new Map(getPublishedPosts(locale).map((p) => [p.meta.slug, p]));
  return post.meta.relatedSlugs.map((slug) => bySlug.get(slug)).filter((p): p is Post => Boolean(p));
}
