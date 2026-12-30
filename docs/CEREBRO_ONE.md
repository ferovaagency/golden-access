# Memoria de Ferova One como cerebro (beta de Ferova Brain)

Aprobado por Mafe el 18-dic-2026. Funciona como el cerebro de Ferova en Obsidian
(repo `ferova-oficina`, `cerebro/`), dentro de cada cuenta de One.

## Qué ve la persona
- **Inicio:** se arma solo con las 6 secciones (Empresa, Clientes, Productos y
  precios, Equipo, Procesos, Decisiones) y sus notas, más "Qué cambió anoche".
- **Notas:** cada nota tiene sección, fuente y fecha; los `[[Título]]` son
  enlaces; abajo dice desde qué notas la enlazan.
- **Bandeja:** lo que proponen el asistente y los colaboradores.
- El asistente responde con lo que hay en el cerebro (solo lo Aprobado).

## Reglas (código: `supabase/functions/_shared/cerebro.ts`)
- Una nota = un tema. Se enlaza con `[[Título]]`. Toda nota dice su fuente y su fecha.
- Lo que escribe el dueño de la cuenta se aplica al instante; lo que propone un
  colaborador o el asistente entra a la Bandeja.
- De noche la IA revisa la Bandeja: aplica lo que tiene fuente, deja "por
  decidir" lo que contradice una nota y descarta lo repetido. Gana lo más
  reciente del dueño.
- Los precios viven solo en la nota "Productos y precios".
- No se guarda nada sensible (contraseñas, tarjetas, cuentas, documentos, llaves).
- Cada cambio de título, contenido o sección guarda la versión anterior (50 por nota).

## Planes (`capacidadCerebro`)
| | Gratis | Medio | Pro |
|---|---|---|---|
| Notas a mano, enlaces, Inicio, Bandeja a mano | ✓ | ✓ | ✓ |
| Actualización desde perfil y clientes | ✓ | ✓ | ✓ |
| Revisión con IA cada noche y "Revisar ahora" | | ✓ | ✓ |
| Historial con deshacer | | | ✓ |
| Actualización desde precios, ventas, planner y equipo | | | ✓ |

Costo: la revisión usa `google/gemini-2.5-flash` por el AI Gateway de Lovable
(una consulta por propuesta, tope de 30 por cuenta y por noche). Queda en
`ai_usage_log` con `funcion = 'brain-nightly'`.

## Publicar (Sheldon)
1. Respaldo de la base.
2. Aplicar la migración `20261218150000_cerebro_one.sql`.
3. Fusionar el PR y publicar con **Publish** (sin chat ni créditos de Lovable).
4. Programar la revisión nocturna, una vez, en el SQL Editor. Usa el mismo
   secreto que la purga de cuentas (`purge_cron_secret`, ver `GO_LIVE.md` §3).
   Si ese secreto aún no existe en el vault, créalo primero como dice GO_LIVE.

```sql
select cron.schedule(
  'brain-nightly',
  '0 4 * * *', -- 11 p. m. en Bogotá
  $$
  select net.http_post(
    url := 'https://izkhdzzyqfopjveaagwk.supabase.co/functions/v1/brain-nightly',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'purge_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
```

5. Probar: en una cuenta Medio o Pro, pedirle al asistente que recuerde algo,
   abrir Memoria → Bandeja → "Revisar ahora", y ver la nota en Inicio.
