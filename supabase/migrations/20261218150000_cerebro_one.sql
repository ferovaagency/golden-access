-- Memoria de Ferova One como cerebro (beta de Ferova Brain). Aprobado por Mafe
-- el 18-dic-2026. Mismas reglas del cerebro de Ferova en Obsidian:
--   · Secciones: Empresa, Clientes, Productos y precios, Equipo, Procesos,
--     Decisiones. El Inicio se arma solo en la pantalla.
--   · Cada nota dice su fuente y su fecha; las notas se enlazan con [[Título]].
--   · La persona y la app proponen en la Bandeja; lo del dueño se aplica el
--     mismo día; de noche la IA revisa la Bandeja (función brain-nightly).
--   · Cada cambio de título, contenido o sección deja una versión que se puede
--     restaurar (historial).
--
-- No cambia el alcance (del negocio / privado / Ferova interno) ni los estados
-- del sistema documental (Por revisar, Aprobado, Requiere decisión, Archivado).
-- Las tablas nuevas sólo se leen y escriben desde las edge functions
-- (service_role): sin políticas para authenticated, como el resto del cerebro.

-- 1. Nota: sección, fuente y quién la tocó por última vez.
alter table public.ferova_knowledge
  add column if not exists seccion             text,
  add column if not exists fuente              text,
  add column if not exists ultima_edicion_por  uuid references auth.users(id) on delete set null,
  add column if not exists dueno_edito_at      timestamptz;

alter table public.ferova_knowledge drop constraint if exists ferova_knowledge_seccion_check;
alter table public.ferova_knowledge add constraint ferova_knowledge_seccion_check
  check (seccion is null or seccion in ('Empresa', 'Clientes', 'Productos y precios', 'Equipo', 'Procesos', 'Decisiones'));

comment on column public.ferova_knowledge.seccion is 'Sección del cerebro (Empresa, Clientes, Productos y precios, Equipo, Procesos, Decisiones).';
comment on column public.ferova_knowledge.fuente is 'De dónde salió la nota (regla del cerebro: toda nota dice su fuente).';
comment on column public.ferova_knowledge.dueno_edito_at is 'Última edición hecha por el dueño de la cuenta: en una contradicción gana lo más reciente del dueño.';

-- Notas que ya existen: misma regla que seccionPorDefecto() en _shared/cerebro.ts.
update public.ferova_knowledge set seccion = case
    when source = 'auto:negocio' then 'Empresa'
    when source like 'auto:cliente:%' then 'Clientes'
    when tipo = 'Decisión' then 'Decisiones'
    when tipo = 'Proceso' then 'Procesos'
    when area = 'Clientes' then 'Clientes'
    when area = 'Ventas' then 'Productos y precios'
    when area in ('Operaciones', 'Desarrollo') then 'Procesos'
    else 'Empresa'
  end
where seccion is null;

update public.ferova_knowledge set fuente = case
    when source like 'auto:%' then 'Datos de Ferova One'
    when source = 'asistente' then 'Conversación con el asistente'
    when enlace_origen is not null then enlace_origen
    else 'Escrita a mano'
  end
where fuente is null;

-- 2. Historial: cada cambio guarda la versión anterior (se puede restaurar).
create table if not exists public.ferova_brain_versiones (
  id            uuid primary key default gen_random_uuid(),
  knowledge_id  uuid not null references public.ferova_knowledge(id) on delete cascade,
  title         text not null,
  content       text not null,
  seccion       text,
  fuente        text,
  editada_por   uuid references auth.users(id) on delete set null,
  motivo        text,
  created_at    timestamptz not null default now()
);
create index if not exists ferova_brain_versiones_nota_idx on public.ferova_brain_versiones(knowledge_id, created_at desc);
alter table public.ferova_brain_versiones enable row level security;
revoke all on public.ferova_brain_versiones from anon, authenticated;

create or replace function public.ferova_brain_guardar_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ultima jsonb;
begin
  if new.title is not distinct from old.title
     and new.content is not distinct from old.content
     and new.seccion is not distinct from old.seccion then
    return new;
  end if;
  ultima := case when jsonb_typeof(new.bitacora) = 'array' and jsonb_array_length(new.bitacora) > 0
                 then new.bitacora -> (jsonb_array_length(new.bitacora) - 1) end;
  insert into public.ferova_brain_versiones (knowledge_id, title, content, seccion, fuente, editada_por, motivo)
  values (old.id, old.title, old.content, old.seccion, old.fuente, old.ultima_edicion_por,
          coalesce(nullif(ultima ->> 'nota', ''), ultima ->> 'accion'));
  -- Se guardan las 50 versiones más recientes de cada nota.
  delete from public.ferova_brain_versiones v
  where v.knowledge_id = old.id
    and v.id not in (select id from public.ferova_brain_versiones where knowledge_id = old.id order by created_at desc limit 50);
  return new;
end;
$$;

drop trigger if exists ferova_brain_version_trg on public.ferova_knowledge;
create trigger ferova_brain_version_trg
  before update on public.ferova_knowledge
  for each row execute function public.ferova_brain_guardar_version();

revoke all on function public.ferova_brain_guardar_version() from public, anon, authenticated;

-- 3. Bandeja: lo que la persona (sin ser dueña), el asistente o la app proponen.
create table if not exists public.ferova_brain_bandeja (
  id              uuid primary key default gen_random_uuid(),
  -- Dueño de la nota que resultaría: la cuenta (del negocio) o una persona (privada).
  owner_user_id   uuid not null,
  org_id          uuid,
  account_id      uuid not null,
  knowledge_id    uuid references public.ferova_knowledge(id) on delete set null,
  titulo          text not null,
  contenido       text not null,
  seccion         text,
  fuente          text,
  origen          text not null default 'persona',
  es_del_dueno    boolean not null default false,
  estado          text not null default 'pendiente',
  nota_revision   text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  revisada_at     timestamptz,
  constraint ferova_brain_bandeja_estado_check check (estado in ('pendiente', 'aplicada', 'requiere_decision', 'rechazada')),
  constraint ferova_brain_bandeja_seccion_check check (seccion is null or seccion in ('Empresa', 'Clientes', 'Productos y precios', 'Equipo', 'Procesos', 'Decisiones'))
);
create index if not exists ferova_brain_bandeja_cuenta_idx on public.ferova_brain_bandeja(account_id, estado, created_at desc);
create index if not exists ferova_brain_bandeja_pendiente_idx on public.ferova_brain_bandeja(estado) where estado = 'pendiente';
alter table public.ferova_brain_bandeja enable row level security;
revoke all on public.ferova_brain_bandeja from anon, authenticated;

comment on table public.ferova_brain_bandeja is 'Bandeja del cerebro: propuestas que revisa la IA de noche (Medio y Pro) o la persona a mano (Gratis).';

-- 4. Revisiones: "qué cambió anoche".
create table if not exists public.ferova_brain_revisiones (
  id                 uuid primary key default gen_random_uuid(),
  account_id         uuid not null,
  origen             text not null default 'nocturna',
  aplicadas          integer not null default 0,
  requiere_decision  integer not null default 0,
  rechazadas         integer not null default 0,
  modulos            integer not null default 0,
  detalle            jsonb not null default '[]'::jsonb,
  created_at         timestamptz not null default now(),
  constraint ferova_brain_revisiones_origen_check check (origen in ('nocturna', 'manual'))
);
create index if not exists ferova_brain_revisiones_cuenta_idx on public.ferova_brain_revisiones(account_id, created_at desc);
alter table public.ferova_brain_revisiones enable row level security;
revoke all on public.ferova_brain_revisiones from anon, authenticated;

comment on table public.ferova_brain_revisiones is 'Cada revisión de la Bandeja: cuántas se aplicaron, cuántas esperan decisión y el detalle [{titulo, accion, motivo}].';
