// Construye el "cerebro" del negocio automáticamente desde los datos reales
// (perfil del negocio + clientes; en Pro también precios, ventas, entregas del
// planner y equipo), sin que nadie tenga que escribirlo a mano. Cada nota lleva
// una clave estable en `source` para no duplicar, su sección y su fuente con
// fecha (reglas del cerebro, _shared/cerebro.ts).
//
// Las notas quedan a nombre de la cuenta activa (lo del negocio). Las que una
// versión anterior guardó a nombre de la persona se siguen actualizando.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { resolveActiveContext } from "../_shared/account.ts";
import { capacidadCerebro } from "../_shared/cerebro.ts";
import { sincronizarModulos } from "../_shared/cerebro-revision.ts";
import { resolvePlanForAccount } from "../_shared/plan.ts";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json({ ok: false, message: "No autenticado" }, 401);

    const userClient = createClient(URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData.user) return json({ ok: false, message: "Sesión inválida" }, 401);
    const userId = userData.user.id;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ ok: false, message: "IA no configurada (falta LOVABLE_API_KEY)." }, 503);

    const admin = createClient(URL, SERVICE);
    const { accountId } = await resolveActiveContext(admin, userId);
    // Solo el dueño sincroniza lo del negocio (un colaborador propone).
    if (accountId !== userId) return json({ ok: true, creados: 0, actualizados: 0, sin_cambios: 0, total: 0 });

    const email = userData.user.email || "";
    const { data: team } = email ? await admin.from("crm_team_members").select("rol").eq("email", email).maybeSingle() : { data: null };
    const plan = await resolvePlanForAccount(admin, accountId, email);
    const cap = capacidadCerebro(plan, !!team);

    const r = await sincronizarModulos(admin, accountId, [accountId, userId], cap.todosLosModulos, apiKey);
    return json({ ok: true, ...r, todos_los_modulos: cap.todosLosModulos });
  } catch (err) {
    console.error("[brain-sync] error", err);
    return json({ ok: false, message: (err as Error).message }, 500);
  }
});
