// Prueba de las migraciones de Encontrar trabajo + Buscar profesionales en PGlite (Postgres en WASM).
// No corre en `npm test` porque PGlite no es dependencia del proyecto. Para correrla:
//   mkdir -p /tmp/pg && cd /tmp/pg && npm i @electric-sql/pglite && cp <repo>/tests/sql/buscarProfesionales.pglite.mjs . && node buscarProfesionales.pglite.mjs <repo>
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
const db = new PGlite();
const repo = process.argv[2] || process.cwd();
import assert from 'node:assert/strict';
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create table public.feature_flags (key text primary key, nombre text, descripcion text, estado text, plan_minimo text);
create or replace function public.feature_enabled_for(f text, u uuid) returns boolean language sql stable as $$ select true $$;
`);
for (const f of ['20261215120000_encontrar_trabajo.sql','20261216120000_perfiles_estandar.sql','20261218120000_buscar_profesionales.sql']) {
  try { await db.exec(fs.readFileSync(`${repo}/supabase/migrations/${f}`, 'utf8')); console.log('ok', f); }
  catch (e) { console.log('FAIL', f, e.message); process.exit(1); }
}
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`;
for (let i = 1; i <= 5; i++) await db.query(`insert into auth.users values ($1, $2)`, [U(i), `u${i}@x.co`]);
const perf = async (i, plan, titular, skills, exp) => {
  await db.query(`insert into trabajo_perfiles (user_id, slug, nombre, titular, habilidades, experiencia, c_publicar, mayor_de_edad) values ($1,$2,$3,$4,$5,$6,true,true)`, [U(i), 'perfil-'+i, 'P'+i, titular, skills, exp]);
  await db.query(`update trabajo_perfiles set plan_perfil=$2 where user_id=$1`, [U(i), plan]); // superuser: trigger permite
};
await perf(2, 'medio', 'Consultora SEO técnico', ['SEO', 'Shopify', 'Google Search Console'], 'Auditorías técnicas y migraciones de tiendas Shopify.');
await perf(3, 'pro', 'Diseñador UX', ['Figma', 'SEO'], 'Diseño de interfaces para apps.');
await perf(4, 'free', 'SEO experto', ['SEO', 'Shopify', 'Search Console'], 'Muchas migraciones Shopify.');
await perf(5, 'pro', 'Consultor SEO', ['SEO', 'Shopify', 'Google Search Console'], 'Auditorías técnicas y migraciones de tiendas Shopify.');
await db.exec(`set app.uid = '${U(1)}'`);
const q = 'Buscamos consultor de SEO técnico con experiencia en Shopify y Google Search Console para una migración de tienda.';
const r = await db.query(`select nombre, destacado, coincidencias from trabajo_buscar_texto($1, 30)`, [q]);
assert.deepEqual(r.rows.map((x) => x.nombre), ['P5', 'P2', 'P3'], 'Gratis fuera; relevancia primero; Pro solo desempata');
assert.deepEqual(r.rows[0].coincidencias, ['SEO', 'Shopify', 'Google Search Console']);
const r2 = await db.query(`select nombre, destacado from trabajo_buscar('seo', 60)`);
assert.deepEqual(r2.rows.map((x) => x.nombre), ['P5', 'P3', 'P2'], 'mismo número de coincidencias: Pro desempata');
const r3 = await db.query(`select count(*) n from trabajo_busquedas`);
assert.equal(r3.rows[0].n, 2, 'cada búsqueda queda registrada');
const r4 = await db.query(`select slug, portafolio from trabajo_perfil_publico('perfil-2')`);
assert.deepEqual(r4.rows[0].portafolio, []);
const r5 = await db.query(`select count(*) n from trabajo_buscar_texto('', 30)`); assert.equal(r5.rows[0].n, 0, 'texto vacío no busca');
console.log('buscar profesionales (SQL): ok');
