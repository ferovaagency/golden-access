-- Perfil estándar y página pública por plan (Cola #93).
-- Gratis: página con noindex, fuera del buscador y de los 3 candidatos.
-- Medio: indexada (title/description + schema Person), sale en buscador y top 3.
-- Pro: lo de Medio + prioridad, página por servicio, enlace a su sitio y testimonios.
-- El plan se calcula en el servidor (nunca lo manda el navegador).

ALTER TABLE public.trabajo_perfiles
  ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual', 'pdf', 'ia')),
  ADD COLUMN IF NOT EXISTS sitio_url text CHECK (sitio_url IS NULL OR (char_length(sitio_url) <= 300 AND sitio_url ~* '^https://')),
  ADD COLUMN IF NOT EXISTS testimonios jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(testimonios) = 'array' AND jsonb_array_length(testimonios) <= 6),
  ADD COLUMN IF NOT EXISTS servicios jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(servicios) = 'array' AND jsonb_array_length(servicios) <= 6);

-- Plan efectivo: suscripción activa y no vencida → su plan; cortesía → su plan; nada → free.
CREATE OR REPLACE FUNCTION public.trabajo_plan_de(p_uid uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_plan text;
BEGIN
  SELECT s.plan INTO v_plan FROM public.user_subscriptions s
  WHERE s.user_id = p_uid AND s.status = 'active' AND (s.expires_at IS NULL OR s.expires_at >= now())
  ORDER BY s.created_at DESC LIMIT 1;
  IF v_plan IS NULL THEN
    SELECT g.plan INTO v_plan FROM public.courtesy_access_grants g
    JOIN auth.users u ON lower(u.email) = lower(g.email) WHERE u.id = p_uid LIMIT 1;
    IF NOT FOUND THEN RETURN 'free'; END IF;
    v_plan := COALESCE(v_plan, 'full');
  END IF;
  RETURN CASE WHEN v_plan IN ('pro', 'full') THEN 'pro' WHEN v_plan = 'free' THEN 'free' ELSE 'medio' END;
END $$;
REVOKE ALL ON FUNCTION public.trabajo_plan_de(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trabajo_plan_de(uuid) TO service_role;

-- Aprendizaje del buscador: qué buscan los empleadores y qué perfiles eligen. Solo por RPC.
CREATE TABLE IF NOT EXISTS public.trabajo_busquedas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buscador_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  termino text NOT NULL CHECK (char_length(termino) <= 80),
  resultados int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.trabajo_selecciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  busqueda_id uuid REFERENCES public.trabajo_busquedas(id) ON DELETE SET NULL,
  buscador_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  perfil_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trabajo_selecciones_perfil ON public.trabajo_selecciones (perfil_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trabajo_busquedas_termino ON public.trabajo_busquedas (termino);
ALTER TABLE public.trabajo_busquedas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trabajo_selecciones ENABLE ROW LEVEL SECURITY;
-- Sin políticas ni GRANT: nadie las lee desde el navegador.

-- Buscador: solo Medio y Pro; Pro primero; luego coincidencias y elecciones de los últimos 90 días.
-- Cada llamada deja la búsqueda registrada (término y nº de resultados) para aprender de ella.
CREATE OR REPLACE FUNCTION public.trabajo_buscar(p_habilidad text, p_limite int DEFAULT 60)
RETURNS TABLE (busqueda_id uuid, user_id uuid, slug text, nombre text, titular text, ciudad text, habilidades text[], experiencia text, tarifa_referencia text, destacado boolean)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_term text := left(lower(btrim(coalesce(p_habilidad, ''))), 80);
BEGIN
  IF auth.uid() IS NULL OR NOT public.feature_enabled_for('encontrar_trabajo', auth.uid()) THEN RETURN; END IF;
  RETURN QUERY
  WITH cand AS (
    SELECT p.*, public.trabajo_plan_de(p.user_id) AS pl FROM public.trabajo_perfiles p
    WHERE p.c_publicar AND p.mayor_de_edad AND p.user_id <> auth.uid()
      AND (v_term = '' OR EXISTS (SELECT 1 FROM unnest(p.habilidades) h WHERE lower(h) LIKE '%' || v_term || '%'))
  ), r AS (
    SELECT c.user_id, c.slug, c.nombre, c.titular, c.ciudad, c.habilidades, left(c.experiencia, 400) AS experiencia, c.tarifa_referencia, (c.pl = 'pro') AS destacado,
           row_number() OVER (ORDER BY (c.pl = 'pro') DESC,
             (SELECT count(*) FROM unnest(c.habilidades) h WHERE v_term <> '' AND lower(h) LIKE '%' || v_term || '%') DESC,
             (SELECT count(*) FROM public.trabajo_selecciones s WHERE s.perfil_user_id = c.user_id AND s.created_at > now() - interval '90 days') DESC,
             c.updated_at DESC) AS ord
    FROM cand c WHERE c.pl IN ('medio', 'pro')
  ), ins AS (
    INSERT INTO public.trabajo_busquedas (buscador_id, termino, resultados) VALUES (auth.uid(), v_term, (SELECT count(*) FROM r)::int) RETURNING id
  )
  SELECT ins.id, r.user_id, r.slug, r.nombre, r.titular, r.ciudad, r.habilidades, r.experiencia, r.tarifa_referencia, r.destacado
  FROM r CROSS JOIN ins ORDER BY r.ord LIMIT least(greatest(p_limite, 1), 60);
END $$;
REVOKE ALL ON FUNCTION public.trabajo_buscar(text, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trabajo_buscar(text, int) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.trabajo_registrar_seleccion(p_busqueda uuid, p_slug text)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.trabajo_selecciones (busqueda_id, buscador_id, perfil_user_id)
  SELECT (SELECT b.id FROM public.trabajo_busquedas b WHERE b.id = p_busqueda AND b.buscador_id = auth.uid()), auth.uid(), t.user_id
  FROM public.trabajo_perfiles t
  WHERE auth.uid() IS NOT NULL AND t.slug = lower(p_slug) AND t.user_id <> auth.uid() AND t.c_publicar AND t.mayor_de_edad
    AND public.trabajo_plan_de(t.user_id) IN ('medio', 'pro');
$$;
REVOKE ALL ON FUNCTION public.trabajo_registrar_seleccion(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trabajo_registrar_seleccion(uuid, text) TO authenticated, service_role;

-- Página pública: la ve cualquiera con enlace (c_publicar); se indexa solo con Medio/Pro y c_buscadores.
-- Testimonios, servicios y enlace al sitio solo se devuelven en Pro.
DROP FUNCTION IF EXISTS public.trabajo_perfil_publico(text);
CREATE FUNCTION public.trabajo_perfil_publico(p_slug text)
RETURNS TABLE (slug text, nombre text, titular text, ciudad text, habilidades text[], experiencia text, portafolio_url text, tarifa_referencia text,
               plan text, indexable boolean, sitio_url text, testimonios jsonb, servicios jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.nombre, p.titular, p.ciudad, p.habilidades, p.experiencia, p.portafolio_url, p.tarifa_referencia,
         p.pl, (p.pl IN ('medio', 'pro') AND p.c_buscadores),
         CASE WHEN p.pl = 'pro' THEN p.sitio_url END,
         CASE WHEN p.pl = 'pro' THEN p.testimonios ELSE '[]'::jsonb END,
         CASE WHEN p.pl = 'pro' THEN p.servicios ELSE '[]'::jsonb END
  FROM (SELECT tp.*, public.trabajo_plan_de(tp.user_id) AS pl FROM public.trabajo_perfiles tp
        WHERE tp.slug = lower(p_slug) AND tp.c_publicar AND tp.mayor_de_edad
          AND public.feature_enabled_for('encontrar_trabajo', tp.user_id)) p;
$$;
REVOKE ALL ON FUNCTION public.trabajo_perfil_publico(text) FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_perfil_publico(text) TO anon, authenticated, service_role;

-- Sitemap: solo páginas indexables.
DROP FUNCTION IF EXISTS public.trabajo_slugs_publicos();
CREATE FUNCTION public.trabajo_slugs_publicos()
RETURNS TABLE (slug text, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.updated_at FROM public.trabajo_perfiles p
  WHERE p.c_publicar AND p.c_buscadores AND p.mayor_de_edad
    AND public.feature_enabled_for('encontrar_trabajo', p.user_id)
    AND public.trabajo_plan_de(p.user_id) IN ('medio', 'pro');
$$;
REVOKE ALL ON FUNCTION public.trabajo_slugs_publicos() FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_slugs_publicos() TO anon, authenticated, service_role;

-- Mi plan en Encontrar trabajo (para mostrar qué incluye mi página).
CREATE OR REPLACE FUNCTION public.trabajo_mi_plan() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.trabajo_plan_de(auth.uid()); $$;
REVOKE ALL ON FUNCTION public.trabajo_mi_plan() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trabajo_mi_plan() TO authenticated, service_role;
