-- Ferova One · función "Encontrar trabajo" (Cola #54, 15-dic-2026).
-- Perfiles de freelancers, puestos de servicios independientes (publicar es
-- gratis) y solicitudes de contacto. Nace APAGADA: la llave `encontrar_trabajo`
-- queda en "interno" y solo el equipo Ferova la ve hasta que Mafe/Sheldon la
-- publiquen desde Administración > Funciones (condición: revisión de Legal).
-- Consentimientos separados por finalidad según el borrador legal v1.0
-- (cerebro/legal/Borrador · términos bolsa de empleo Ferova One.md).
-- plan_minimo 'basico' = cualquier plan de pago (Medio, Pro y los anteriores).

INSERT INTO public.feature_flags (key, nombre, descripcion, estado, plan_minimo) VALUES
  ('encontrar_trabajo', 'Encontrar trabajo',
   'Perfil público de freelancer, puestos de servicios independientes gratis y solicitudes de contacto. Solo planes de pago. Requiere revisión de Legal antes de publicar.',
   'interno', 'basico')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.trabajo_perfiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,60}$'),
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 2 AND 80),
  titular text NOT NULL DEFAULT '' CHECK (char_length(titular) <= 120),
  ciudad text CHECK (char_length(ciudad) <= 80),
  habilidades text[] NOT NULL DEFAULT '{}' CHECK (cardinality(habilidades) <= 20),
  experiencia text NOT NULL DEFAULT '' CHECK (char_length(experiencia) <= 3000),
  portafolio_url text CHECK (portafolio_url IS NULL OR portafolio_url ~* '^https?://'),
  tarifa_referencia text CHECK (char_length(tarifa_referencia) <= 80),
  -- Casillas (todas nacen desmarcadas; ver texto legal).
  c_publicar boolean NOT NULL DEFAULT false,   -- 1: publicar perfil a registrados (necesaria)
  c_ia boolean NOT NULL DEFAULT false,         -- 2: aparecer en recomendaciones
  c_historial boolean NOT NULL DEFAULT false,  -- 3: usar historial (requiere 2)
  c_buscadores boolean NOT NULL DEFAULT false, -- 4: visible en Google
  c_contacto boolean NOT NULL DEFAULT false,   -- 5: entregar contacto al aceptar
  consentimiento_version text NOT NULL DEFAULT 'v1.0-2026-12-05',
  consentimiento_at timestamptz,
  mayor_de_edad boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT c_historial OR c_ia),
  CHECK (NOT c_buscadores OR c_publicar),
  CHECK (NOT c_contacto OR c_publicar)
);
CREATE INDEX IF NOT EXISTS idx_trabajo_perfiles_hab ON public.trabajo_perfiles USING gin (habilidades);

CREATE TABLE IF NOT EXISTS public.trabajo_puestos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publicador_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo text NOT NULL CHECK (char_length(titulo) BETWEEN 5 AND 120),
  descripcion text NOT NULL CHECK (char_length(descripcion) BETWEEN 20 AND 4000),
  habilidades text[] NOT NULL DEFAULT '{}' CHECK (cardinality(habilidades) <= 20),
  modalidad text NOT NULL DEFAULT 'remoto' CHECK (modalidad IN ('remoto', 'presencial', 'hibrido')),
  ciudad text CHECK (char_length(ciudad) <= 80),
  remuneracion text NOT NULL CHECK (char_length(remuneracion) BETWEEN 2 AND 160),
  estado text NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'cerrado')),
  acepta_terminos boolean NOT NULL DEFAULT false CHECK (acepta_terminos),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trabajo_puestos_estado ON public.trabajo_puestos (estado, created_at DESC);

CREATE TABLE IF NOT EXISTS public.trabajo_solicitudes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publicador_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  puesto_id uuid REFERENCES public.trabajo_puestos(id) ON DELETE SET NULL,
  mensaje text NOT NULL CHECK (char_length(mensaje) BETWEEN 5 AND 1000),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aceptada', 'rechazada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  respondida_at timestamptz,
  CHECK (publicador_id <> freelancer_id)
);
CREATE INDEX IF NOT EXISTS idx_trabajo_solicitudes_free ON public.trabajo_solicitudes (freelancer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trabajo_solicitudes_pub ON public.trabajo_solicitudes (publicador_id, created_at DESC);

ALTER TABLE public.trabajo_perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trabajo_puestos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trabajo_solicitudes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trabajo_perfiles, public.trabajo_puestos TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.trabajo_solicitudes TO authenticated;
GRANT ALL ON public.trabajo_perfiles, public.trabajo_puestos, public.trabajo_solicitudes TO service_role;

-- Perfiles: el dueño ve y edita el suyo; otros registrados con la función
-- habilitada ven solo los publicados con casilla 1.
DROP POLICY IF EXISTS "perfil propio" ON public.trabajo_perfiles;
CREATE POLICY "perfil propio" ON public.trabajo_perfiles FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND public.feature_enabled_for('encontrar_trabajo', auth.uid()));
DROP POLICY IF EXISTS "perfiles publicados" ON public.trabajo_perfiles;
CREATE POLICY "perfiles publicados" ON public.trabajo_perfiles FOR SELECT TO authenticated
  USING (c_publicar AND mayor_de_edad AND public.feature_enabled_for('encontrar_trabajo', auth.uid()));

-- Puestos: abiertos visibles para quien tiene la función; el dueño gestiona.
DROP POLICY IF EXISTS "puestos abiertos" ON public.trabajo_puestos;
CREATE POLICY "puestos abiertos" ON public.trabajo_puestos FOR SELECT TO authenticated
  USING (publicador_id = auth.uid() OR (estado = 'abierto' AND public.feature_enabled_for('encontrar_trabajo', auth.uid())));
DROP POLICY IF EXISTS "puestos propios insert" ON public.trabajo_puestos;
CREATE POLICY "puestos propios insert" ON public.trabajo_puestos FOR INSERT TO authenticated
  WITH CHECK (publicador_id = auth.uid() AND public.feature_enabled_for('encontrar_trabajo', auth.uid()));
DROP POLICY IF EXISTS "puestos propios update" ON public.trabajo_puestos;
CREATE POLICY "puestos propios update" ON public.trabajo_puestos FOR UPDATE TO authenticated
  USING (publicador_id = auth.uid()) WITH CHECK (publicador_id = auth.uid());
DROP POLICY IF EXISTS "puestos propios delete" ON public.trabajo_puestos;
CREATE POLICY "puestos propios delete" ON public.trabajo_puestos FOR DELETE TO authenticated
  USING (publicador_id = auth.uid());

-- Solicitudes: las ven las dos partes. Crea quien publica (hacia un perfil
-- publicado); responde (acepta/rechaza) solo el freelancer.
DROP POLICY IF EXISTS "solicitudes partes" ON public.trabajo_solicitudes;
CREATE POLICY "solicitudes partes" ON public.trabajo_solicitudes FOR SELECT TO authenticated
  USING (auth.uid() IN (publicador_id, freelancer_id));
DROP POLICY IF EXISTS "solicitudes crea publicador" ON public.trabajo_solicitudes;
CREATE POLICY "solicitudes crea publicador" ON public.trabajo_solicitudes FOR INSERT TO authenticated
  WITH CHECK (
    publicador_id = auth.uid() AND estado = 'pendiente'
    AND public.feature_enabled_for('encontrar_trabajo', auth.uid())
    AND EXISTS (SELECT 1 FROM public.trabajo_perfiles p WHERE p.user_id = freelancer_id AND p.c_publicar AND p.mayor_de_edad)
    AND (puesto_id IS NULL OR EXISTS (SELECT 1 FROM public.trabajo_puestos t WHERE t.id = puesto_id AND t.publicador_id = auth.uid()))
    AND (SELECT count(*) FROM public.trabajo_solicitudes s WHERE s.publicador_id = auth.uid() AND s.created_at > now() - interval '24 hours') < 10
    AND NOT EXISTS (SELECT 1 FROM public.trabajo_solicitudes s WHERE s.publicador_id = auth.uid() AND s.freelancer_id = trabajo_solicitudes.freelancer_id AND s.estado = 'pendiente')
  );
DROP POLICY IF EXISTS "solicitudes responde freelancer" ON public.trabajo_solicitudes;
CREATE POLICY "solicitudes responde freelancer" ON public.trabajo_solicitudes FOR UPDATE TO authenticated
  USING (freelancer_id = auth.uid())
  WITH CHECK (freelancer_id = auth.uid() AND estado IN ('aceptada', 'rechazada'));

-- El freelancer solo puede cambiar estado y respondida_at; el resto queda
-- inmutable (publicador_id, freelancer_id, puesto_id, mensaje, created_at).
-- La política no puede comparar OLD con NEW, por eso va un trigger.
CREATE OR REPLACE FUNCTION public.trabajo_solicitudes_solo_responder()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.publicador_id IS DISTINCT FROM OLD.publicador_id
     OR NEW.freelancer_id IS DISTINCT FROM OLD.freelancer_id
     OR NEW.puesto_id IS DISTINCT FROM OLD.puesto_id
     OR NEW.mensaje IS DISTINCT FROM OLD.mensaje
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Solo se puede responder la solicitud (estado)';
  END IF;
  IF OLD.estado <> 'pendiente' THEN
    RAISE EXCEPTION 'La solicitud ya fue respondida';
  END IF;
  NEW.respondida_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_trabajo_solicitudes_solo_responder ON public.trabajo_solicitudes;
CREATE TRIGGER trg_trabajo_solicitudes_solo_responder BEFORE UPDATE ON public.trabajo_solicitudes
  FOR EACH ROW EXECUTE FUNCTION public.trabajo_solicitudes_solo_responder();

-- Defensa extra: columnas actualizables por API.
REVOKE UPDATE ON public.trabajo_solicitudes FROM authenticated;
GRANT UPDATE (estado, respondida_at) ON public.trabajo_solicitudes TO authenticated;

-- Perfil público (anon): SOLO con casillas 1 y 4 y mayor de edad. Sin correo
-- ni teléfono. La función de la app (casilla 4) es la única puerta pública.
CREATE OR REPLACE FUNCTION public.trabajo_perfil_publico(p_slug text)
RETURNS TABLE (slug text, nombre text, titular text, ciudad text, habilidades text[], experiencia text, portafolio_url text, tarifa_referencia text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.nombre, p.titular, p.ciudad, p.habilidades, p.experiencia, p.portafolio_url, p.tarifa_referencia
  FROM public.trabajo_perfiles p
  WHERE p.slug = lower(p_slug) AND p.c_publicar AND p.c_buscadores AND p.mayor_de_edad
    AND public.feature_enabled_for('encontrar_trabajo', p.user_id);
$$;
REVOKE ALL ON FUNCTION public.trabajo_perfil_publico(text) FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_perfil_publico(text) TO anon, authenticated, service_role;

-- Los slugs indexables (para el sitemap) — solo slug.
CREATE OR REPLACE FUNCTION public.trabajo_slugs_publicos()
RETURNS TABLE (slug text, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.updated_at FROM public.trabajo_perfiles p
  WHERE p.c_publicar AND p.c_buscadores AND p.mayor_de_edad
    AND public.feature_enabled_for('encontrar_trabajo', p.user_id);
$$;
REVOKE ALL ON FUNCTION public.trabajo_slugs_publicos() FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_slugs_publicos() TO anon, authenticated, service_role;

-- Contacto: solo el publicador de una solicitud ACEPTADA y solo si el
-- freelancer marcó la casilla 5.
CREATE OR REPLACE FUNCTION public.trabajo_contacto(p_solicitud uuid)
RETURNS TABLE (email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.email::text FROM public.trabajo_solicitudes s
  JOIN public.trabajo_perfiles p ON p.user_id = s.freelancer_id
  JOIN auth.users u ON u.id = s.freelancer_id
  WHERE s.id = p_solicitud AND s.publicador_id = auth.uid() AND s.estado = 'aceptada' AND p.c_contacto;
$$;
REVOKE ALL ON FUNCTION public.trabajo_contacto(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trabajo_contacto(uuid) TO authenticated, service_role;

