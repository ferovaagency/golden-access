// Prueba de la migración del cerebro en una base PostgreSQL en memoria.
// Uso: npm i --no-save @electric-sql/pglite && node tests/sql/cerebro.pglite.mjs
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
await db.exec(`
create schema auth; create table auth.users (id uuid primary key);
create role anon; create role authenticated;
create table public.ferova_knowledge (
  id uuid primary key default gen_random_uuid(), title text not null, content text not null, source text, tags text[] default '{}',
  owner_user_id uuid, org_id uuid, created_by uuid, created_at timestamptz default now(), updated_at timestamptz default now(),
  tipo text not null default 'Nota', area text, estado text not null default 'Aprobado', enlace_origen text,
  fecha_revision date, revisado_por uuid, bitacora jsonb not null default '[]'::jsonb, compartir_arriba boolean default false, publicar_abajo boolean default false);
insert into auth.users values ('00000000-0000-0000-0000-000000000001');
insert into public.ferova_knowledge (title, content, source, tipo, area, owner_user_id) values
 ('Perfil', 'x', 'auto:negocio', 'Documento', 'Administración', '00000000-0000-0000-0000-000000000001'),
 ('Cliente: Acme', 'y', 'auto:cliente:1', 'Documento', 'Clientes', '00000000-0000-0000-0000-000000000001'),
 ('Decidimos', 'z', 'manual', 'Decisión', null, '00000000-0000-0000-0000-000000000001'),
 ('Algo del asistente', 'w', 'asistente', 'Nota', 'Ventas', '00000000-0000-0000-0000-000000000001');
`);
await db.exec(fs.readFileSync(new URL('../../supabase/migrations/20261218150000_cerebro_one.sql', import.meta.url),'utf8'));
const r = (await db.query(`select title, seccion, fuente from ferova_knowledge order by title`)).rows;
assert.deepEqual(r.map(x=>[x.title,x.seccion,x.fuente]), [
 ['Algo del asistente','Productos y precios','Conversación con el asistente'],
 ['Cliente: Acme','Clientes','Datos de Ferova One'],
 ['Decidimos','Decisiones','Escrita a mano'],
 ['Perfil','Empresa','Datos de Ferova One']]);
const id = (await db.query(`select id from ferova_knowledge where title='Perfil'`)).rows[0].id;
await db.query(`update ferova_knowledge set estado='Por revisar' where id=$1`,[id]);
assert.equal((await db.query(`select count(*)::int n from ferova_brain_versiones`)).rows[0].n, 0, 'cambio de estado no guarda versión');
await db.query(`update ferova_knowledge set content='x2', bitacora='[{"accion":"editada","nota":"subió el precio"}]' where id=$1`,[id]);
const v = (await db.query(`select content, motivo from ferova_brain_versiones`)).rows;
assert.deepEqual(v, [{content:'x', motivo:'subió el precio'}]);
for (let i=0;i<55;i++) await db.query(`update ferova_knowledge set content=$2 where id=$1`,[id,'c'+i]);
assert.equal((await db.query(`select count(*)::int n from ferova_brain_versiones where knowledge_id=$1`,[id])).rows[0].n, 50, 'se guardan 50');
let fail=false; try { await db.query(`insert into ferova_brain_bandeja (owner_user_id, account_id, titulo, contenido, estado) values ($1,$1,'t','c','inventado')`,['00000000-0000-0000-0000-000000000001']); } catch { fail=true; }
assert.ok(fail,'estado inválido rechazado');
await db.query(`insert into ferova_brain_bandeja (owner_user_id, account_id, titulo, contenido) values ($1,$1,'t','c')`,['00000000-0000-0000-0000-000000000001']);
await db.query(`delete from ferova_knowledge where id=$1`,[id]);
assert.equal((await db.query(`select count(*)::int n from ferova_brain_versiones`)).rows[0].n, 0, 'versiones se borran con la nota');
fail=false; try { await db.query(`update ferova_knowledge set seccion='Otra'`);} catch {fail=true}
assert.ok(fail,'sección inválida rechazada');
// idempotente
await db.exec(fs.readFileSync(new URL('../../supabase/migrations/20261218150000_cerebro_one.sql', import.meta.url),'utf8'));
console.log('cerebro (SQL): ok');
