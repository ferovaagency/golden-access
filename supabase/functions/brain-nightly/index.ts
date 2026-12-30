// Revisión nocturna del cerebro (como Matrix en el cerebro de Ferova).
//
// Cada noche, para cada cuenta con plan que la incluya (Medio y Pro):
//   1. Pro: actualiza las notas desde todos los módulos de One.
//   2. Revisa la Bandeja con IA: aplica lo que tiene fuente, deja para decidir
//      las contradicciones y descarta lo sensible o repetido.
//   3. Guarda el resumen en ferova_brain_revisiones ("qué cambió anoche").
// Gratis no entra: su Bandeja se revisa a mano.
//
// La invoca un cron con la cabecera x-cron-secret (mismo secreto que
// purge-deleted-accounts; ver docs/CEREBRO_ONE.md). Costo: una consulta de IA
// por propuesta, con un tope de TOPE_PROPUESTAS_NOCHE por cuenta.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { capacidadCerebro } from "../_shared/cerebro.ts";
import { revisarBandejaCuenta, sincronizarModulos } from "../_shared/cerebro-revision.ts";
import { resolvePlanForAccount } from "../_shared/plan.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") || null;
/** Cuentas por ejecución, para no pasar el tiempo máximo de la función. */
const TOPE_CUENTAS = 200;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Metodo no permitido." }, 405);
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ ok: false, message: "No autorizado" }, 403);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const desde = new Date(Date.now() - 20 * 3_600_000).toISOString();

  // Cuentas con algo pendiente en la Bandeja + cuentas con suscripción activa
  // (las Pro se actualizan desde los módulos aunque la Bandeja esté vacía).
  const [{ data: pendientes }, { data: suscritas }, { data: yaRevisadas }] = await Promise.all([
    admin.from("ferova_brain_bandeja").select("account_id").eq("estado", "pendiente").limit(2000),
    admin.from("user_subscriptions").select("user_id").eq("status", "active").limit(5000),
    admin.from("ferova_brain_revisiones").select("account_id").eq("origen", "nocturna").gte("created_at", desde).limit(5000),
  ]);
  const hechas = new Set((yaRevisadas || []).map((r: any) => r.account_id));
  const cuentas = Array.from(new Set([
    ...(pendientes || []).map((r: any) => r.account_id as string),
    ...(suscritas || []).map((r: any) => r.user_id as string),
  ])).filter((id) => !hechas.has(id)).slice(0, TOPE_CUENTAS);

  const resultados: Array<Record<string, unknown>> = [];
  for (const accountId of cuentas) {
    try {
      const { data: u } = await admin.auth.admin.getUserById(accountId);
      const email = u?.user?.email || "";
      if (!u?.user) continue;
      const { data: team } = email ? await admin.from("crm_team_members").select("rol").eq("email", email).maybeSingle() : { data: null };
      const plan = await resolvePlanForAccount(admin, accountId, email);
      const cap = capacidadCerebro(plan, !!team);
      if (!cap.revisionNocturna) continue;
      let modulos = 0;
      if (cap.todosLosModulos) {
        const sync = await sincronizarModulos(admin, accountId, [accountId], true, LOVABLE_API_KEY);
        modulos = sync.creados + sync.actualizados;
      }
      const r = await revisarBandejaCuenta(admin, accountId, { origen: "nocturna", apiKey: LOVABLE_API_KEY, ownerId: accountId, modulos });
      resultados.push({ accountId, plan, modulos, ...r });
    } catch (e) {
      console.error("[brain-nightly] cuenta", accountId, e);
      resultados.push({ accountId, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return json({ ok: true, cuentas: resultados.length, resultados });
});
