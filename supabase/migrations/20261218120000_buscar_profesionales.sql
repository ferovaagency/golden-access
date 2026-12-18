-- Buscar profesionales (pedido de Mafe, 18-dic-2026).
-- 1) Quien busca escribe, pega o sube el puesto o perfil que necesita (texto libre).
-- 2) Solo salen perfiles con plan Medio o Pro (Gratis nunca).
-- 3) Orden: qué tan bien se alinean habilidades y experiencia con el texto. Pro solo desempata entre perfiles
--    igual de relevantes (consentimiento v1.1, aprobado 16-dic). Antes el buscador ponía Pro primero siempre.
-- 4) Portafolio del perfil: hasta 8 trabajos {titulo, url, descripcion}, armado desde la web del profesional.

ALTER TABLE public.trabajo_perfiles
  ADD COLUMN IF NOT EXISTS portafolio jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(portafolio) = 'array' AND jsonb_array_length(portafolio) <= 8);

-- Minúsculas, sin tildes y solo letras/números (conserva + # . para "c++", "c#", "node.js").
CREATE OR REPLACE FUNCTION public.trabajo_normalizar(t text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT btrim(regexp_replace(translate(lower(coalesce(t, '')), 'áéíóúüñàèìòùâêîôûç', 'aeiouunaeiouaeiouc'), '[^a-z0-9+#.]+', ' ', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.trabajo_buscar_texto(p_texto text, p_limite int DEFAULT 30)
RETURNS TABLE (busqueda_id uuid, user_id uuid, slug text, nombre text, titular text, ciudad text, habilidades text[],
               experiencia text, tarifa_referencia text, portafolio_url text, destacado boolean, coincidencias text[])
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_txt text := ' ' || public.trabajo_normalizar(left(coalesce(p_texto, ''), 6000)) || ' ';
  v_palabras text[];
BEGIN
  IF auth.uid() IS NULL OR NOT public.feature_enabled_for('encontrar_trabajo', auth.uid()) THEN RETURN; END IF;
  IF btrim(v_txt) = '' THEN RETURN; END IF;
  -- Palabras con contenido (4+ letras, sin las de relleno de un aviso).
  SELECT coalesce(array_agg(DISTINCT w), '{}') INTO v_palabras
  FROM unnest(string_to_array(btrim(v_txt), ' ')) w
  WHERE length(w) >= 4 AND w <> ALL (ARRAY[
    'para','como','con','que','una','unos','unas','los','las','del','por','este','esta','estos','estas','sobre','entre','tener',
    'tenga','experiencia','anos','buscamos','busco','buscando','necesito','necesitamos','persona','personas','trabajo','empresa',
    'perfil','requisitos','conocimiento','conocimientos','manejo','debe','deben','sera','responsable','nuestro','nuestra','donde',
    'cuando','tambien','todo','todos','toda','todas','muy','mas','minimo','deseable','excluyente','funciones','cargo','puesto',
    'with','the','and','for','you','your','will','have','that','this','from','years','experience','work','team','role','looking',
    'must','should','skills','strong','plus','about','what','into'
  ]);
  RETURN QUERY
  WITH cand AS (
    SELECT p.*, public.trabajo_plan_de(p.user_id) AS pl FROM public.trabajo_perfiles p
    WHERE p.c_publicar AND p.mayor_de_edad AND p.user_id <> auth.uid()
      AND public.feature_enabled_for('encontrar_trabajo', p.user_id)
  ), sc AS (
    SELECT c.*,
      ARRAY(SELECT h FROM unnest(c.habilidades) h
            WHERE length(public.trabajo_normalizar(h)) >= 2
              AND position(' ' || public.trabajo_normalizar(h) || ' ' IN v_txt) > 0) AS coinc,
      (SELECT count(*) FROM unnest(v_palabras) w
        WHERE position(' ' || w || ' ' IN ' ' || public.trabajo_normalizar(c.titular || ' ' || coalesce(c.experiencia, '') || ' ' || array_to_string(c.habilidades, ' ')) || ' ') > 0)::int AS pal,
      (SELECT count(*) FROM public.trabajo_selecciones s WHERE s.perfil_user_id = c.user_id AND s.created_at > now() - interval '90 days')::int AS elegidos
    FROM cand c WHERE c.pl IN ('medio', 'pro')
  ), r AS (
    SELECT sc.*, cardinality(sc.coinc) * 3 + least(sc.pal, 15) AS puntaje
    FROM sc WHERE cardinality(sc.coinc) > 0 OR sc.pal >= 2
  ), ins AS (
    INSERT INTO public.trabajo_busquedas (buscador_id, termino, resultados)
    VALUES (auth.uid(), left(btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g')), 80), (SELECT count(*) FROM r)::int)
    RETURNING id
  )
  SELECT ins.id, r.user_id, r.slug, r.nombre, r.titular, r.ciudad, r.habilidades, left(r.experiencia, 400), r.tarifa_referencia,
         r.portafolio_url, (r.pl = 'pro'), r.coinc
  FROM r CROSS JOIN ins
  ORDER BY r.puntaje DESC, (r.pl = 'pro') DESC, r.elegidos DESC, r.updated_at DESC
  LIMIT least(greatest(p_limite, 1), 30);
END $$;
REVOKE ALL ON FUNCTION public.trabajo_buscar_texto(text, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trabajo_buscar_texto(text, int) TO authenticated, service_role;

-- El buscador por habilidad (trabajo_buscar) sigue existiendo, pero con el orden aprobado: primero la
-- relevancia y Pro solo como desempate. Antes Pro iba primero aunque coincidiera menos.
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
           row_number() OVER (ORDER BY
             (SELECT count(*) FROM unnest(c.habilidades) h WHERE v_term <> '' AND lower(h) LIKE '%' || v_term || '%') DESC,
             (c.pl = 'pro') DESC,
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

-- Página pública: ahora también devuelve el portafolio (todos los planes, como el enlace de portafolio).
DROP FUNCTION IF EXISTS public.trabajo_perfil_publico(text);
CREATE FUNCTION public.trabajo_perfil_publico(p_slug text)
RETURNS TABLE (slug text, nombre text, titular text, ciudad text, habilidades text[], experiencia text, portafolio_url text, tarifa_referencia text,
               plan text, indexable boolean, sitio_url text, testimonios jsonb, servicios jsonb, portafolio jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.nombre, p.titular, p.ciudad, p.habilidades, p.experiencia, p.portafolio_url, p.tarifa_referencia,
         p.pl, (p.pl IN ('medio', 'pro') AND p.c_buscadores),
         CASE WHEN p.pl = 'pro' THEN p.sitio_url END,
         CASE WHEN p.pl = 'pro' THEN p.testimonios ELSE '[]'::jsonb END,
         CASE WHEN p.pl = 'pro' THEN p.servicios ELSE '[]'::jsonb END,
         p.portafolio
  FROM (SELECT tp.*, public.trabajo_plan_de(tp.user_id) AS pl FROM public.trabajo_perfiles tp
        WHERE tp.slug = lower(p_slug) AND tp.c_publicar AND tp.mayor_de_edad
          AND public.feature_enabled_for('encontrar_trabajo', tp.user_id)) p;
$$;
REVOKE ALL ON FUNCTION public.trabajo_perfil_publico(text) FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_perfil_publico(text) TO anon, authenticated, service_role;
