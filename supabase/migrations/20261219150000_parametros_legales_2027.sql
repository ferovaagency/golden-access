-- Parámetros legales 2027 y su entrada automática a las 00:01 del 1 de enero
-- (hora de Colombia).
--
-- 1. tax_rules recibe las reglas de 2027:
--    - UVT 2027 = $55.673: proyecto de resolución DIAN del 25-nov-2026 (IPC de
--      ingresos medios 6,30 %). Si la resolución definitiva trae otro valor, se
--      inserta una versión 2 de la regla y el job la aplica en su siguiente corrida.
--    - SMMLV 2027 = $1.927.746 y auxilio de transporte $294.254: acuerdo de
--      concertación del 15-dic-2026 (+10,10 % y +18,13 %); falta el decreto.
--    - Topes en UVT y tarifas: iguales a 2026. La reforma tributaria en trámite
--      podría cambiarlos (p. ej. el tope de renta de 1.090 UVT); si se aprueba,
--      se inserta la regla nueva para 2027 y el job la aplica.
-- 2. aplicar_parametros_legales(): pasa a finance_config de cada negocio el valor
--    vigente del año, pero solo donde el negocio tenga un valor oficial anterior
--    (no pisa lo que alguien haya puesto a mano). Deja constancia en
--    parametros_legales_aplicados.
-- 3. pg_cron la ejecuta todos los días a las 05:01 UTC = 00:01 de Colombia
--    (sin horario de verano). El 1 de enero es la corrida que hace el cambio de
--    año; las demás no encuentran nada que cambiar salvo que se haya corregido
--    una regla (por ejemplo, la resolución definitiva de la UVT).
--
-- 4. Otros países: tax_rules recibe los valores conocidos de MX, AR, ES, US, PE,
--    CL y EC (nivel nacional/federal, consultados el 19-dic-2026, por verificar).
--    Cada negocio solo recibe los valores del país de su perfil fiscal
--    (user_fiscal_profile.country; sin perfil = Colombia). Lo que no tenemos no
--    se inserta: en la app queda en 0 (src/lib/parametrosPaises.ts).
--
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.

-- 1. Reglas 2027 --------------------------------------------------------------

INSERT INTO public.tax_rules (country, taxpayer_type, tax_type, effective_year, threshold, rate, base, source, valid_from, version)
VALUES
  ('CO', 'todos', 'auxilio_transporte', 2026, 249095, NULL, 'Auxilio de transporte mensual', 'Gobierno de Colombia', '2026-01-01', 1),
  ('CO', 'todos', 'uvt', 2027, 55673, NULL, 'Valor UVT del año gravable',
   'DIAN: proyecto de resolución del 25-nov-2026 (provisional hasta la resolución definitiva)', '2027-01-01', 1),
  ('CO', 'todos', 'smmlv', 2027, 1927746, NULL, 'Salario mínimo mensual legal vigente',
   'Acuerdo de concertación del 15-dic-2026, +10,10 % (provisional hasta el decreto)', '2027-01-01', 1),
  ('CO', 'todos', 'auxilio_transporte', 2027, 294254, NULL, 'Auxilio de transporte mensual',
   'Acuerdo de concertación del 15-dic-2026, +18,13 % (provisional hasta el decreto)', '2027-01-01', 1)
ON CONFLICT (country, taxpayer_type, tax_type, effective_year, version) DO NOTHING;

-- Topes y tarifas: se repiten para 2027 sin cambios.
INSERT INTO public.tax_rules (country, jurisdiction, taxpayer_type, tax_type, effective_year, threshold, rate, base, source, valid_from, version)
SELECT country, jurisdiction, taxpayer_type, tax_type, 2027, threshold, rate, base,
       source || ' · sin cambios para 2027 (revisar si se aprueba la reforma tributaria en trámite)',
       DATE '2027-01-01', 1
FROM public.tax_rules
WHERE country = 'CO'
  AND effective_year = 2026
  AND version = 1
  AND tax_type NOT IN ('uvt', 'smmlv', 'auxilio_transporte')
ON CONFLICT (country, taxpayer_type, tax_type, effective_year, version) DO NOTHING;

UPDATE public.tax_rules
SET valid_to = DATE '2026-12-31'
WHERE country = 'CO' AND effective_year = 2026 AND valid_to IS NULL;

-- Otros países (por verificar). Mismos tax_type que Colombia para que el job los
-- mapee a las mismas columnas de finance_config: 'uvt' = unidad tributaria de
-- referencia del país, 'smmlv' = salario mínimo mensual.
INSERT INTO public.tax_rules (country, taxpayer_type, tax_type, effective_year, threshold, rate, base, source, valid_from, valid_to, version)
VALUES
  ('MX', 'todos', 'uvt', 2026, 117.31, NULL, 'UMA diaria', 'INEGI, vigente 1-feb-2026 a 31-ene-2027 (por verificar)', '2026-02-01', '2027-01-31', 1),
  ('MX', 'todos', 'smmlv', 2026, 9582.47, NULL, 'Salario mínimo general mensual (315.04 diarios × 365 / 12)', 'CONASAMI (por verificar)', '2026-01-01', '2026-12-31', 1),
  ('MX', 'todos', 'smmlv', 2027, 10588.65, NULL, 'Salario mínimo general mensual (348.12 diarios × 365 / 12)', 'CONASAMI, anuncio del 7-dic-2026 (por verificar)', '2027-01-01', NULL, 1),
  ('MX', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.16, 'Tasa general de IVA', 'LIVA (por verificar)', '2026-01-01', NULL, 1),
  ('AR', 'todos', 'smmlv', 2026, 406400, NULL, 'Salario mínimo, vital y móvil mensual (diciembre)', 'Resolución 4/2026 del Consejo del Salario (por verificar)', '2026-12-01', '2026-12-31', 1),
  ('AR', 'todos', 'smmlv', 2027, 414200, NULL, 'Salario mínimo, vital y móvil mensual (enero; sube cada mes hasta abril)', 'Resolución 4/2026 del Consejo del Salario (por verificar)', '2027-01-01', '2027-01-31', 1),
  ('AR', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.21, 'Alícuota general de IVA', 'Ley de IVA (por verificar)', '2026-01-01', NULL, 1),
  ('ES', 'todos', 'uvt', 2026, 600, NULL, 'IPREM mensual', 'IPREM 2026 (por verificar)', '2026-01-01', NULL, 1),
  ('ES', 'todos', 'smmlv', 2026, 1424.5, NULL, 'SMI mensual: 1.221 € × 14 pagas / 12', 'RD 126/2026 (por verificar)', '2026-01-01', NULL, 1),
  ('ES', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.21, 'Tipo general de IVA', 'LIVA (por verificar)', '2026-01-01', NULL, 1),
  ('ES', 'declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.15, 'Retención de IRPF en facturas profesionales', 'IRPF (por verificar; 7 % los primeros años)', '2026-01-01', NULL, 1),
  ('ES', 'no_declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.15, 'Retención de IRPF en facturas profesionales', 'IRPF (por verificar; 7 % los primeros años)', '2026-01-01', NULL, 1),
  ('US', 'todos', 'smmlv', 2026, 1256.67, NULL, 'Salario mínimo federal mensual (USD 7,25 × 2.080 h / 12)', 'FLSA (por verificar; cada estado puede tener uno mayor)', '2026-01-01', NULL, 1),
  ('US', 'independiente', 'tarifa_salud', 2026, NULL, 0.029, 'Medicare (self-employment tax)', 'IRS Schedule SE (por verificar)', '2026-01-01', NULL, 1),
  ('US', 'independiente', 'tarifa_pension', 2026, NULL, 0.124, 'Social Security (self-employment tax)', 'IRS Schedule SE (por verificar)', '2026-01-01', NULL, 1),
  ('US', 'independiente', 'ibc_porcentaje', 2026, NULL, 0.9235, 'Base: 92,35 % de la ganancia neta', 'IRS Schedule SE (por verificar)', '2026-01-01', NULL, 1),
  ('PE', 'todos', 'uvt', 2026, 5500, NULL, 'Unidad Impositiva Tributaria', 'DS 301-2025-EF (por verificar)', '2026-01-01', NULL, 1),
  ('PE', 'todos', 'smmlv', 2026, 1230, NULL, 'Remuneración mínima vital', 'DS 015-2026-TR, desde 1-oct-2026 (por verificar)', '2026-10-01', NULL, 1),
  ('PE', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.18, 'IGV 16 % + IPM 2 %', 'SUNAT (por verificar)', '2026-01-01', NULL, 1),
  ('PE', 'declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.08, 'Retención de renta de 4.ª categoría', 'SUNAT (por verificar)', '2026-01-01', NULL, 1),
  ('PE', 'no_declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.08, 'Retención de renta de 4.ª categoría', 'SUNAT (por verificar)', '2026-01-01', NULL, 1),
  ('CL', 'todos', 'uvt', 2026, 72802, NULL, 'UTM de diciembre de 2026 (cambia cada mes)', 'SII (por verificar)', '2026-12-01', NULL, 1),
  ('CL', 'todos', 'smmlv', 2026, 553553, NULL, 'Ingreso mínimo mensual', 'Ley 21.830 (por verificar)', '2026-05-01', NULL, 1),
  ('CL', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.19, 'Tasa de IVA', 'SII (por verificar)', '2026-01-01', NULL, 1),
  ('CL', 'declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.1525, 'Retención de boletas de honorarios', 'Ley 21.133 (por verificar)', '2026-01-01', '2026-12-31', 1),
  ('CL', 'no_declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.1525, 'Retención de boletas de honorarios', 'Ley 21.133 (por verificar)', '2026-01-01', '2026-12-31', 1),
  ('CL', 'declarante', 'tarifa_retencion_servicios', 2027, NULL, 0.16, 'Retención de boletas de honorarios', 'Ley 21.133 (por verificar)', '2027-01-01', NULL, 1),
  ('CL', 'no_declarante', 'tarifa_retencion_servicios', 2027, NULL, 0.16, 'Retención de boletas de honorarios', 'Ley 21.133 (por verificar)', '2027-01-01', NULL, 1),
  ('EC', 'todos', 'smmlv', 2026, 482, NULL, 'Salario básico unificado', 'Ministerio del Trabajo (por verificar)', '2026-01-01', '2026-12-31', 1),
  ('EC', 'todos', 'smmlv', 2027, 500, NULL, 'Salario básico unificado', 'Decreto Ejecutivo 538 del 23-nov-2026 (por verificar)', '2027-01-01', NULL, 1),
  ('EC', 'responsable_iva', 'tarifa_iva', 2026, NULL, 0.15, 'Tarifa general de IVA', 'SRI (por verificar)', '2026-01-01', NULL, 1),
  ('EC', 'declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.10, 'Retención en la fuente por honorarios profesionales', 'SRI (por verificar)', '2026-01-01', NULL, 1),
  ('EC', 'no_declarante', 'tarifa_retencion_servicios', 2026, NULL, 0.10, 'Retención en la fuente por honorarios profesionales', 'SRI (por verificar)', '2026-01-01', NULL, 1)
ON CONFLICT (country, taxpayer_type, tax_type, effective_year, version) DO NOTHING;

-- 2. Bitácora y función ------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.parametros_legales_aplicados (
  id bigserial PRIMARY KEY,
  anio int NOT NULL,
  country text NOT NULL DEFAULT 'CO',
  columna text NOT NULL,
  valores_anteriores numeric[] NOT NULL,
  valor_nuevo numeric NOT NULL,
  filas int NOT NULL,
  aplicado_en timestamptz NOT NULL DEFAULT now()
);
-- Solo el service role y la función la usan.
ALTER TABLE public.parametros_legales_aplicados ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'CO';
ALTER TABLE public.parametros_legales_aplicados ENABLE ROW LEVEL SECURITY;

-- La versión anterior de la función no tenía la columna country en el resultado.
DROP FUNCTION IF EXISTS public.aplicar_parametros_legales(int, boolean);

CREATE OR REPLACE FUNCTION public.aplicar_parametros_legales(p_anio int DEFAULT NULL, p_simular boolean DEFAULT false)
RETURNS TABLE (pais text, columna text, valor_nuevo numeric, valores_anteriores numeric[], filas int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- Año vigente en Colombia contando desde las 00:01 del 1 de enero.
  v_anio int := coalesce(p_anio, extract(year FROM (now() AT TIME ZONE 'America/Bogota') - interval '1 minute')::int);
  m record;
  v_pais text;
  v_nuevo numeric;
  v_viejos numeric[];
  v_filas int;
  -- Solo los negocios cuyo perfil fiscal es de ese país (sin perfil = Colombia).
  v_filtro_pais constant text := 'coalesce((SELECT upper(p.country) FROM user_fiscal_profile p WHERE p.user_id = fc.user_id), ''CO'') = $2';
BEGIN
  FOR v_pais IN SELECT DISTINCT r.country FROM tax_rules r WHERE r.effective_year <= v_anio ORDER BY 1
  LOOP
  FOR m IN
    SELECT * FROM (VALUES
      ('uvt',                        'todos',           'uvt',                        'threshold'),
      ('smmlv',                      'todos',           'smmlv',                      'threshold'),
      ('tope_no_declarante_uvt',     'independiente',   'tope_no_declarante_uvt',     'threshold'),
      ('tope_no_paga_renta_uvt',     'independiente',   'tope_no_paga_renta_uvt',     'threshold'),
      ('tope_responsable_iva_uvt',   'independiente',   'tope_responsable_iva_uvt',   'threshold'),
      ('retencion_servicio_min_uvt', 'independiente',   'retencion_servicio_min_uvt', 'threshold'),
      ('tarifa_ret_declarante',      'declarante',      'tarifa_retencion_servicios', 'rate'),
      ('tarifa_ret_no_declarante',   'no_declarante',   'tarifa_retencion_servicios', 'rate'),
      ('tarifa_salud',               'independiente',   'tarifa_salud',               'rate'),
      ('tarifa_pension',             'independiente',   'tarifa_pension',             'rate'),
      ('ibc_porcentaje',             'independiente',   'ibc_porcentaje',             'rate'),
      ('tarifa_iva',                 'responsable_iva', 'tarifa_iva',                 'rate')
    ) AS t(col, contribuyente, impuesto, campo)
  LOOP
    -- Valor vigente: la versión más alta de la regla para el año en ese país.
    SELECT CASE WHEN m.campo = 'threshold' THEN r.threshold ELSE r.rate END
      INTO v_nuevo
      FROM tax_rules r
     WHERE r.country = v_pais AND r.taxpayer_type = m.contribuyente AND r.tax_type = m.impuesto
       AND r.effective_year = v_anio
     ORDER BY r.version DESC
     LIMIT 1;
    CONTINUE WHEN v_nuevo IS NULL;

    -- Valores oficiales que reemplaza: los de años anteriores y las versiones
    -- superadas del mismo año. Un valor que no esté aquí lo puso el negocio a mano.
    SELECT coalesce(array_agg(DISTINCT x.val), '{}')
      INTO v_viejos
      FROM (
        SELECT CASE WHEN m.campo = 'threshold' THEN r.threshold ELSE r.rate END AS val
          FROM tax_rules r
         WHERE r.country = v_pais AND r.taxpayer_type = m.contribuyente AND r.tax_type = m.impuesto
           AND r.effective_year <= v_anio
      ) x
     WHERE x.val IS NOT NULL AND x.val <> v_nuevo;
    CONTINUE WHEN cardinality(v_viejos) = 0;

    IF p_simular THEN
      EXECUTE format('SELECT count(*)::int FROM finance_config fc WHERE fc.%I = ANY($1) AND %s', m.col, v_filtro_pais)
        INTO v_filas USING v_viejos, v_pais;
    ELSE
      EXECUTE format('UPDATE finance_config fc SET %I = $1, updated_at = now() WHERE fc.%I = ANY($2) AND %s', m.col, m.col, replace(v_filtro_pais, '$2', '$3'))
        USING v_nuevo, v_viejos, v_pais;
      GET DIAGNOSTICS v_filas = ROW_COUNT;
      IF v_filas > 0 THEN
        INSERT INTO parametros_legales_aplicados (anio, country, columna, valores_anteriores, valor_nuevo, filas)
        VALUES (v_anio, v_pais, m.col, v_viejos, v_nuevo, v_filas);
      END IF;
    END IF;

    pais := v_pais;
    columna := m.col;
    valor_nuevo := v_nuevo;
    valores_anteriores := v_viejos;
    filas := v_filas;
    RETURN NEXT;
  END LOOP;
  END LOOP;
END;
$$;

-- Cambia la configuración de todos los negocios: nadie fuera del servidor la llama.
REVOKE ALL ON FUNCTION public.aplicar_parametros_legales(int, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.aplicar_parametros_legales(int, boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_parametros_legales(int, boolean) TO service_role;

-- 3. Programación -------------------------------------------------------------

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'parametros-legales-anuales';

-- 05:01 UTC = 00:01 en Colombia (cron.timezone = GMT).
SELECT cron.schedule(
  'parametros-legales-anuales',
  '1 5 * * *',
  $$SELECT count(*) FROM public.aplicar_parametros_legales();$$
);
