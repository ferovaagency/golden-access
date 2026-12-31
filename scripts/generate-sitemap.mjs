// Genera public/sitemap.xml antes de cada build (Manual_Landing_Blog_SEO_
// Ferova_One, sec. 6.4: solo URLs publicas canonicas con estado 200, sin
// rutas privadas/borradores, con lastmod real). Corre como prebuild -- ver
// package.json. No requiere Vite: parsea los .mdx directamente con fs.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const BLOG_DIR = join(ROOT, "src", "content", "blog");

// Mismo SITE_URL que src/seo/config.ts -- mantenerlos sincronizados hasta
// que el dominio final este confirmado (manual, sec. 14).
const SITE_URL = readFileSync(join(ROOT, "src/seo/config.ts"), "utf8").match(
  /export const SITE_URL\s*=\s*["']([^"']+)["']/,
)[1];

const STATIC_ROUTES = [
  "/",
  "/funciones",
  "/funciones/finanzas",
  "/funciones/crm",
  "/funciones/planner",
  "/funciones/asistente-ia",
  "/precios",
  "/contratar",
  "/profesionales",
  "/formato-cuenta-de-cobro",
  "/freelancers-colombia",
  "/blog",
  "/privacidad",
  "/terminos",
  "/reembolsos",
  "/subencargados",
  "/seguridad",
  "/novedades",
];

const CATEGORY_SLUGS = [
  "rentabilidad",
  "operacion",
  "ventas",
  "productividad",
  "ia-empresarial",
  "finanzas-colombia",
];
const AUTHOR_SLUGS = ["equipo-ferova"];

function extractMeta(source) {
  const marker = "export const meta = {";
  const start = source.indexOf(marker);
  if (start === -1) return null;
  const braceStart = source.indexOf("{", start);
  let depth = 0;
  let end = -1;
  for (let i = braceStart; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;
  const objectLiteral = source.slice(braceStart, end + 1);
  try {
    // eslint-disable-next-line no-new-func -- contenido propio y confiable (src/content/blog/*.mdx), no input externo.
    return new Function(`return (${objectLiteral});`)();
  } catch (error) {
    console.warn(`[generate-sitemap] no se pudo parsear meta en un archivo: ${error.message}`);
    return null;
  }
}

function loadPublishedPosts() {
  let files = [];
  try {
    files = readdirSync(BLOG_DIR).filter((file) => file.endsWith(".mdx"));
  } catch {
    return [];
  }
  return files
    .map((file) => extractMeta(readFileSync(join(BLOG_DIR, file), "utf-8")))
    .filter((meta) => meta && meta.status === "published" && meta.slug);
}

const today = new Date().toISOString().slice(0, 10);
const posts = loadPublishedPosts();

const urls = [
  ...STATIC_ROUTES.map((path) => ({ path })),
  ...CATEGORY_SLUGS.map((slug) => ({ path: `/blog/categoria/${slug}` })),
  ...posts.map((meta) => ({
    path: `/blog/${meta.slug}`,
    lastmod: meta.updatedAt || meta.publishedAt || today,
  })),
  ...AUTHOR_SLUGS.map((slug) => ({ path: `/autores/${slug}` })),
];

// Cada ruta existe en español (sin prefijo) y en inglés (/en). x-default = español.
// Sin traducción: solo URL en español (misma lista que ES_ONLY_PATHS en src/i18n/locale.ts).
const ES_ONLY = new Set(["/reembolsos", "/subencargados", "/seguridad", "/novedades", "/freelancers-colombia"]);
const enPath = (path) => (path === "/" ? "/en" : `/en${path}`);
const alternates = (path) =>
  ES_ONLY.has(path) ? "" :
  [["es", path], ["en", enPath(path)], ["x-default", path]]
    .map(([lang, p]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE_URL}${p}"/>`)
    .join("");
const entry = (u, path) =>
  `  <url><loc>${SITE_URL}${path}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}${alternates(u.path)}</url>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.flatMap((u) => ES_ONLY.has(u.path) ? [entry(u, u.path)] : [entry(u, u.path), entry(u, enPath(u.path))]).join("\n")}
</urlset>
`;

writeFileSync(join(ROOT, "public", "sitemap.xml"), xml);
console.log(
  `[generate-sitemap] public/sitemap.xml generado con ${urls.length * 2} URLs (es + en) (${posts.length} artículos publicados).`,
);
