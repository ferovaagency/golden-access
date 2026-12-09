# Planes Gratis / Intermedio / Full: lo que falta (no se hizo a propósito)

Rama `feat/planes-gratis-intermedio-full`. **No hacer merge** hasta cerrar esta lista:
la landing no puede publicar precios nuevos mientras el checkout cobre 19/29/99.

## Hecho en el código
- Gratis 0 USD: CRM y Proyectos, tope de 3 clientes/proyectos (`proyectos_activos: 3` en `src/lib/planService.ts`; clientes y proyectos son las mismas filas de `finance_clientes`). Sin Finanzas, Planner ni IA.
- Intermedio 29 USD/mes o 243,60 USD/año. Full 50 USD/mes o 420 USD/año (WhatsApp y Marketing ROI solo Full).
- Fuera: banner de prueba de 7 días y avisos de prueba. Nombres unificados (Gratis / Intermedio / Full) en la app.

## Falta (requiere OK de Mafe: pagos, Supabase de producción)
1. **Whop**: crear el plan Intermedio 29 USD/mes y 243,60 USD/año. Poner los IDs en `src/lib/whop.ts` (`DEFAULT_PLAN_IDS.medio`, hoy vacíos, la UI muestra "Próximamente") o en las variables de entorno.
2. **Full**: el plan Whop actual cobra 99; crear los precios de 50/mes y 420/año y actualizar `DEFAULT_PLAN_IDS.pro`.
3. **Webhook** `supabase/functions/whop-webhook`: mapear los nuevos IDs a `medio` y `pro` (no tocado).
4. **Basic 19**: retirar el plan en Whop/Paddle. En el código solo queda como alias de lectura para usuarios antiguos (`basico`).
5. **Filas en base** con `estado = 'trial'` o plan `basico`: decidir a qué plan pasan (migración, no creada).
6. **Pasarela**: confirmar si es Whop o Paddle. El código usa Whop; los textos legales (`routes/Privacidad`, `Reembolsos`, `Subencargados`, `en/PrivacidadEn`) todavía mencionan Paddle.
7. **Tope de Gratis en servidor**: resuelto en `20261209060000_plan_gratis_tope_clientes.sql` (trigger de 3 clientes activos en `finance_clientes`). Falta forzar el tope en otras tablas si se agregan.
8. **Landing**: no publicar los precios nuevos hasta cerrar 1–3.

## Conflicto de datos
El cerebro (Ferova Brain) dice Gratis = 2 clientes y 1 proyecto; la tarea pide 3 y 3. Se implementó 3/3. Si manda el cerebro, es cambiar `proyectos_activos` en `PLAN_LIMITS.free`.

## No tocado (histórico o código muerto)
- `routes/Novedades.tsx` (changelog histórico) y `marketing/landing/ApprovedLanding.jsx` (código muerto con texto de prueba de 7 días).
- `billing/TrialBanner.tsx` queda sin uso; `PlanSettings` conserva el texto "En prueba" por si hay filas antiguas.
