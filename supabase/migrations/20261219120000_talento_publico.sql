-- Páginas públicas de talento (pedido de Mafe, 19-dic-2026):
--   /contratar      → quien contrata busca profesionales SIN cuenta (atrae empleadores).
--   /profesionales  → vitrina de perfiles publicados (atrae profesionales a crear el suyo).
--
-- Qué se expone a anon: lo mismo que ya muestra la página pública /talento/:slug, y solo de
-- perfiles que dieron la casilla 4 (c_buscadores: "visible en buscadores"), mayores de edad, con
-- la llave `encontrar_trabajo` activa y plan Medio o Pro (Gratis nunca sale en el buscador).
-- Nunca correo, teléfono ni user_id. Contactar sigue exigiendo cuenta (trabajo_solicitudes).
-- La búsqueda pública NO escribe en trabajo_busquedas (esa tabla es de buscadores con sesión).

-- Palabras con contenido de un texto libre (4+ letras, sin relleno de avisos). Misma lista que
-- trabajo_buscar_texto, para que el orden público y el de la app coincidan.
CREATE OR REPLACE FUNCTION public.trabajo_palabras_clave(p_texto text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT w), '{}')
  FROM unnest(string_to_array(public.trabajo_normalizar(left(coalesce(p_texto, ''), 6000)), ' ')) w
  WHERE length(w) >= 4 AND w <> ALL (ARRAY[
    'para','como','con','que','una','unos','unas','los','las','del','por','este','esta','estos','estas','sobre','entre','tener',
    'tenga','experiencia','anos','buscamos','busco','buscando','necesito','necesitamos','persona','personas','trabajo','empresa',
    'perfil','requisitos','conocimiento','conocimientos','manejo','debe','deben','sera','responsable','nuestro','nuestra','donde',
    'cuando','tambien','todo','todos','toda','todas','muy','mas','minimo','deseable','excluyente','funciones','cargo','puesto',
    'with','the','and','for','you','your','will','have','that','this','from','years','experience','work','team','role','looking',
    'must','should','skills','strong','plus','about','what','into'
  ]);
$$;

CREATE OR REPLACE FUNCTION public.trabajo_buscar_publico(p_texto text)
RETURNS TABLE (slug text, nombre text, titular text, ciudad text, habilidades text[], experiencia text,
               destacado boolean, coincidencias text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_txt text := ' ' || public.trabajo_normalizar(left(coalesce(p_texto, ''), 2000)) || ' ';
  v_palabras text[] := public.trabajo_palabras_clave(left(coalesce(p_texto, ''), 2000));
BEGIN
  IF length(btrim(v_txt)) < 3 THEN RETURN; END IF;
  RETURN QUERY
  WITH cand AS (
    SELECT p.*, public.trabajo_plan_de(p.user_id) AS pl FROM public.trabajo_perfiles p
    WHERE p.c_publicar AND p.c_buscadores AND p.mayor_de_edad
      AND public.feature_enabled_for('encontrar_trabajo', p.user_id)
  ), sc AS (
    SELECT c.*,
      ARRAY(SELECT h FROM unnest(c.habilidades) h
            WHERE length(public.trabajo_normalizar(h)) >= 2
              AND position(' ' || public.trabajo_normalizar(h) || ' ' IN v_txt) > 0) AS coinc,
      (SELECT count(*) FROM unnest(v_palabras) w
        WHERE position(' ' || w || ' ' IN ' ' || public.trabajo_normalizar(c.titular || ' ' || coalesce(c.experiencia, '') || ' ' || array_to_string(c.habilidades, ' ')) || ' ') > 0)::int AS pal
    FROM cand c WHERE c.pl IN ('medio', 'pro')
  ), r AS (
    SELECT sc.*, cardinality(sc.coinc) * 3 + least(sc.pal, 15) AS puntaje
    FROM sc WHERE cardinality(sc.coinc) > 0 OR sc.pal >= 2 OR (cardinality(v_palabras) = 1 AND sc.pal = 1)
  )
  SELECT r.slug, r.nombre, r.titular, r.ciudad, r.habilidades[1:10], left(r.experiencia, 240), (r.pl = 'pro'), r.coinc
  FROM r
  ORDER BY r.puntaje DESC, (r.pl = 'pro') DESC, r.updated_at DESC
  LIMIT 12;
END $$;
REVOKE ALL ON FUNCTION public.trabajo_buscar_publico(text) FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_buscar_publico(text) TO anon, authenticated, service_role;

-- Vitrina: los perfiles publicados más recientes (Pro primero). Solo lo necesario para una tarjeta.
CREATE OR REPLACE FUNCTION public.trabajo_directorio_publico(p_limite int DEFAULT 24)
RETURNS TABLE (slug text, nombre text, titular text, ciudad text, habilidades text[], destacado boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, p.nombre, p.titular, p.ciudad, p.habilidades[1:6], (p.pl = 'pro')
  FROM (SELECT tp.*, public.trabajo_plan_de(tp.user_id) AS pl FROM public.trabajo_perfiles tp
        WHERE tp.c_publicar AND tp.c_buscadores AND tp.mayor_de_edad
          AND public.feature_enabled_for('encontrar_trabajo', tp.user_id)) p
  WHERE p.pl IN ('medio', 'pro')
  ORDER BY (p.pl = 'pro') DESC, p.updated_at DESC
  LIMIT least(greatest(coalesce(p_limite, 24), 1), 48);
$$;
REVOKE ALL ON FUNCTION public.trabajo_directorio_publico(int) FROM public;
GRANT EXECUTE ON FUNCTION public.trabajo_directorio_publico(int) TO anon, authenticated, service_role;
