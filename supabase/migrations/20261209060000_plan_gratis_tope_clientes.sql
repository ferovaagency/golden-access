-- Plan Gratis (#59): el tope de 3 clientes/proyectos activos se hace cumplir
-- también en el servidor (antes solo lo validaba el navegador) y el CHECK de
-- user_subscriptions acepta los ids nuevos que escribe el webhook de Whop.

ALTER TABLE public.user_subscriptions DROP CONSTRAINT IF EXISTS user_subscriptions_plan_check;
ALTER TABLE public.user_subscriptions
  ADD CONSTRAINT user_subscriptions_plan_check
  CHECK (plan = ANY (ARRAY[
    'projects', 'finance', 'planner', 'crm', 'completo', 'custom', 'financiero', 'crm_ventas',
    'basico', 'intermedio', 'full', 'free', 'medio', 'pro'
  ]));

CREATE OR REPLACE FUNCTION public.enforce_free_plan_client_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
  v_paid boolean;
  v_count integer;
BEGIN
  IF NEW.activo IS NOT TRUE THEN RETURN NEW; END IF;
  -- Escrituras del servicio (service_role, migraciones) no se limitan.
  IF auth.role() = 'service_role' THEN RETURN NEW; END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.user_subscriptions s
     WHERE s.user_id = NEW.user_id AND s.status = 'active'
       AND (s.expires_at IS NULL OR s.expires_at >= now())
       AND s.plan <> 'free'
  ) INTO v_paid;
  IF v_paid THEN RETURN NEW; END IF;

  SELECT lower(email) INTO v_email FROM auth.users WHERE id = NEW.user_id;
  IF v_email IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.courtesy_access_grants g WHERE lower(g.email) = v_email
  ) THEN RETURN NEW; END IF;

  SELECT count(*) INTO v_count FROM public.finance_clientes c
   WHERE c.user_id = NEW.user_id AND c.activo AND c.id <> NEW.id;
  IF v_count >= 3 THEN
    RAISE EXCEPTION 'El plan Gratis permite hasta 3 clientes/proyectos activos. Pasa a Intermedio o Full para agregar más.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_free_plan_client_cap ON public.finance_clientes;
CREATE TRIGGER trg_free_plan_client_cap
  BEFORE INSERT OR UPDATE OF activo ON public.finance_clientes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_free_plan_client_cap();
