-- Avisos por correo de solicitudes nuevas (29-dic-2026, pedido de Mafe).
-- Al entrar una solicitud se guarda un aviso y se llama a la app que envía los
-- correos (repo ferova-ia-companion, /api/public/aviso) con { sitio, id, token }.
-- La app lee el contenido con ese token y escribe a gerencia@. Si algo falla, la
-- solicitud se guarda igual. Para apagarlos: DROP TRIGGER aviso_correo ON la tabla.
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE TABLE IF NOT EXISTS public.avisos_correo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  datos jsonb NOT NULL,
  intentos int NOT NULL DEFAULT 0,
  creado_at timestamptz NOT NULL DEFAULT now(),
  enviado_at timestamptz,
  ultimo_error text
);
CREATE INDEX IF NOT EXISTS idx_avisos_correo_creado ON public.avisos_correo (creado_at DESC);
ALTER TABLE public.avisos_correo ENABLE ROW LEVEL SECURITY; -- sin políticas a propósito: solo por funciones
REVOKE ALL ON public.avisos_correo FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.avisos_correo TO service_role;

CREATE OR REPLACE FUNCTION public.aviso_correo_crear(p_datos jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record;
BEGIN
  INSERT INTO public.avisos_correo (datos) VALUES (p_datos);
  -- Freno contra envíos en masa: queda guardado, pero no sale correo.
  IF (SELECT count(*) FROM public.avisos_correo WHERE creado_at > now() - interval '1 hour') > 20 THEN
    RETURN;
  END IF;
  -- El nuevo y, de paso, hasta cuatro que no hayan salido.
  FOR r IN
    SELECT a.id, a.token FROM public.avisos_correo a
    WHERE a.enviado_at IS NULL AND a.intentos < 3 AND a.creado_at > now() - interval '3 days'
    ORDER BY a.creado_at DESC LIMIT 5
  LOOP
    PERFORM net.http_post(
      url := 'https://librero-ia.ferova.com.co/api/public/aviso',
      body := jsonb_build_object('sitio', 'one', 'id', r.id, 'token', r.token),
      timeout_milliseconds := 15000
    );
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'aviso_correo_crear: %', SQLERRM;
END $$;
REVOKE ALL ON FUNCTION public.aviso_correo_crear(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.aviso_correo_tomar(p_id uuid, p_token text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.avisos_correo SET intentos = intentos + 1
  WHERE id = p_id AND token = p_token AND enviado_at IS NULL AND intentos < 5
  RETURNING datos;
$$;
REVOKE ALL ON FUNCTION public.aviso_correo_tomar(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aviso_correo_tomar(uuid, text) TO anon, authenticated, service_role;

-- Al salir el correo se borra la copia de los datos: la solicitud ya vive en su tabla.
CREATE OR REPLACE FUNCTION public.aviso_correo_marcar(p_id uuid, p_token text, p_error text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.avisos_correo
  SET enviado_at = CASE WHEN p_error IS NULL THEN now() END,
      datos = CASE WHEN p_error IS NULL THEN '{}'::jsonb ELSE datos END,
      ultimo_error = left(p_error, 300)
  WHERE id = p_id AND token = p_token AND enviado_at IS NULL AND intentos > 0;
$$;
REVOKE ALL ON FUNCTION public.aviso_correo_marcar(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aviso_correo_marcar(uuid, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.aviso_correo_product_feedback()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.aviso_correo_crear(
    jsonb_build_object('tipo', 'Mensaje desde la app: ' || coalesce(NEW.tipo, 'otro'), 'correo', NEW.email, 'mensaje', NEW.mensaje)
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'aviso_correo_product_feedback: %', SQLERRM;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.aviso_correo_product_feedback() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aviso_correo ON public.product_feedback;
CREATE TRIGGER aviso_correo AFTER INSERT ON public.product_feedback
  FOR EACH ROW EXECUTE FUNCTION public.aviso_correo_product_feedback();

CREATE OR REPLACE FUNCTION public.aviso_correo_trabajo_puestos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.aviso_correo_crear(
    jsonb_build_object(
      'tipo', 'Proyecto nuevo publicado en Encontrar trabajo',
      'correo', (SELECT u.email FROM auth.users u WHERE u.id = NEW.publicador_id),
      'mensaje', NEW.titulo || E'\n\n' || NEW.descripcion,
      'detalle', jsonb_build_object('Remuneración', NEW.remuneracion, 'Modalidad', NEW.modalidad, 'Ciudad', NEW.ciudad)
    )
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'aviso_correo_trabajo_puestos: %', SQLERRM;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.aviso_correo_trabajo_puestos() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aviso_correo ON public.trabajo_puestos;
CREATE TRIGGER aviso_correo AFTER INSERT ON public.trabajo_puestos
  FOR EACH ROW EXECUTE FUNCTION public.aviso_correo_trabajo_puestos();

-- El mensaje entre las dos partes es privado: aquí solo se avisa que hubo una solicitud.

CREATE OR REPLACE FUNCTION public.aviso_correo_trabajo_solicitudes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.aviso_correo_crear(
    jsonb_build_object(
      'tipo', 'Solicitud de contacto a un profesional',
      'detalle', jsonb_build_object('Proyecto', (SELECT p.titulo FROM public.trabajo_puestos p WHERE p.id = NEW.puesto_id))
    )
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'aviso_correo_trabajo_solicitudes: %', SQLERRM;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.aviso_correo_trabajo_solicitudes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aviso_correo ON public.trabajo_solicitudes;
CREATE TRIGGER aviso_correo AFTER INSERT ON public.trabajo_solicitudes
  FOR EACH ROW EXECUTE FUNCTION public.aviso_correo_trabajo_solicitudes();
