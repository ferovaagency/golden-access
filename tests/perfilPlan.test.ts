import assert from 'node:assert/strict';
import { normalizarPerfilPlan, perfilIncluye, personJsonLd, parseServicios, parseTestimonios, servicioPath } from '../src/lib/perfilPlan';

assert.equal(normalizarPerfilPlan('pro'), 'pro');
assert.equal(normalizarPerfilPlan('medio'), 'medio');
assert.equal(normalizarPerfilPlan('basico'), 'free', 'solo el servidor mapea planes viejos');
assert.equal(normalizarPerfilPlan(undefined), 'free');

// Gratis: nada de índice, buscador ni recomendaciones.
assert.deepEqual(perfilIncluye('free'), { indexable: false, enBuscador: false, enTop3: false, prioridad: false, paginaPorServicio: false, enlaceSitio: false, testimonios: false });
// Medio: indexa y sale en buscador y top 3, sin extras de Pro.
const medio = perfilIncluye('medio');
assert.ok(medio.indexable && medio.enBuscador && medio.enTop3);
assert.ok(!medio.prioridad && !medio.paginaPorServicio && !medio.enlaceSitio && !medio.testimonios);
// Pro: todo.
assert.ok(Object.values(perfilIncluye('pro')).every(Boolean));

const base = { slug: 'ana-diaz', nombre: 'Ana Díaz', titular: 'SEO', ciudad: 'Cali', habilidades: ['SEO'], sitio_url: 'https://ana.co', portafolio_url: 'http://x.co' };
const ldMedio = personJsonLd(base, 'medio');
assert.equal(ldMedio['@type'], 'Person');
assert.deepEqual(ldMedio.sameAs ?? [], [], 'Medio no enlaza su sitio y http se descarta');
assert.deepEqual(personJsonLd(base, 'pro').sameAs, ['https://ana.co']);

assert.equal(servicioPath('ana', 'seo-tecnico'), '/talento/ana/seo-tecnico');
assert.deepEqual(parseServicios('SEO técnico: auditoría\nSEO técnico: repetido\nCopy').map((s) => s.slug), ['seo-tecnico', 'copy']);
assert.deepEqual(parseTestimonios('Luis: muy bien\nsolo texto'), [{ autor: 'Luis', texto: 'muy bien' }, { autor: 'Cliente', texto: 'solo texto' }]);
console.log('perfilPlan OK');

// Portafolio (18-dic): "Título | https://… | descripción" por línea, máx. 8, solo https.
import { parsePortafolio, portafolioATexto } from '../src/lib/perfilPlan';
const port = parsePortafolio('Tienda de café | https://cafe.co | Rediseño y SEO\nApp interna | http://inseguro.co\nSolo título\n' + Array.from({ length: 10 }, (_, i) => `P${i} | https://p${i}.co`).join('\n'));
assert.equal(port.length, 8);
assert.deepEqual(port[0], { titulo: 'Tienda de café', url: 'https://cafe.co', descripcion: 'Rediseño y SEO' });
assert.equal(port[1].url, ''); // http no se acepta como enlace
assert.equal(port[2].titulo, 'Solo título');
assert.deepEqual(parsePortafolio(portafolioATexto(port)), port);
console.log('perfilPlan: portafolio ok');
