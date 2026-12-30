import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { embedAndStoreChunks } from "../_shared/brain.ts";
import { resolveActiveContext } from "../_shared/account.ts";
import { capacidadCerebro, detectarSensible, esSeccion, mencionaPrecio, claveTitulo, NOTA_PRECIOS, seccionPorDefecto } from "../_shared/cerebro.ts";
import { aplicarPropuestaManual, revisarBandejaCuenta, type FilaBandeja } from "../_shared/cerebro-revision.ts";
import { resolvePlanForAccount } from "../_shared/plan.ts";

// CRUD de la memoria del negocio (cerebro) para la pantalla de Memoria.
//
// QUIÉN VE QUÉ
// Antes esta función devolvía 403 a quien no estuviera en `crm_team_members`, y
// su listado incluía las notas con `owner_user_id IS NULL` — que son el cerebro
// interno de FEROVA. Es decir: la Memoria era inaccesible para los clientes, y
// abrirla sin más les habría mostrado el conocimiento interno de la agencia.
//
// Ahora cada negocio tiene su propio cerebro:
//   · del negocio  → `owner_user_id = cuenta activa`; lo ve todo el que tenga
//                    acceso a esa cuenta (socios, colaboradores).
//   · privado      → `owner_user_id = la persona`; sólo ella.
//   · Ferova       → las notas heredadas sin dueño NI organización. Sólo las ve
//                    el equipo interno (crm_team_members), como siempre.
//
// La cuenta activa se resuelve en la base (`active_context_for_user`), no desde
// la petición: esta función usa service_role y se salta la RLS, así que estas
// comprobaciones SON el control de acceso.
//
// CEREBRO (beta de Ferova Brain, 18-dic-2026): ver _shared/cerebro.ts.
//   · Lo que escribe el dueño de la cuenta (o cada quien en lo privado) se
//     aplica al instante. Lo que un colaborador cambia en lo del negocio entra
//     como propuesta a la Bandeja.
//   · Nada sensible: se rechaza al guardar.
//   · Bandeja: aplicar o descartar a mano; "Revisar ahora" con IA (Medio y Pro).
//   · Historial con deshacer (Pro).

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") || "";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

/** Postgres 42703 / PostgREST PGRST204: la columna no existe (migración sin aplicar). */
const esColumnaFaltante = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|Could not find the .* column/i.test(e.message || ""));

const TIPOS = ["Nota", "Decisión", "Proceso", "Documento", "Idea", "Investigación"];
const AREAS = ["Clientes", "Proyectos", "Operaciones", "Ventas", "Desarrollo", "Administración"];
const ESTADOS = ["Por revisar", "Aprobado", "Requiere decisión", "Archivado"];

const pickTipo = (value: unknown) => (typeof value === "string" && TIPOS.includes(value) ? value : null);
const pickArea = (value: unknown) => (typeof value === "string" && AREAS.includes(value) ? value : null);
const pickEstado = (value: unknown) => (typeof value === "string" && ESTADOS.includes(value) ? value : null);

type BitacoraEntry = { at: string; by: string; accion: string; nota: string | null };
const entrada = (by: string, accion: string, nota?: string | null): BitacoraEntry => ({ at: new Date().toISOString(), by, accion, nota: nota?.trim() || null });

/**
 * Entradas sin embeddings (p. ej. las sembradas por migración) se indexan al
 * abrir la Memoria, de a pocas, para que el asistente las encuentre sin que
 * nadie tenga que reeditarlas.
 */
async function ensureEmbeddings(admin: any, ids: string[]) {
  if (!LOVABLE_API_KEY || !ids.length) return;
  // Por lotes: un `.in()` con cientos de UUID arma una URL demasiado larga y
  // la consulta falla; entonces todo parecía "sin indexar" y se reindexaba (y
  // duplicaba) en cada apertura de la Memoria.
  const done = new Set<string>();
  for (let i = 0; i < ids.length; i += 80) {
    const { data: embedded, error } = await admin.from("ferova_knowledge_embeddings").select("knowledge_id").in("knowledge_id", ids.slice(i, i + 80));
    if (error) { console.error("[brain-knowledge] ensureEmbeddings lookup", error); return; }
    for (const row of embedded || []) done.add((row as { knowledge_id: string }).knowledge_id);
  }
  const missing = ids.filter((id) => !done.has(id)).slice(0, 5);
  if (!missing.length) return;
  const { data: rows } = await admin.from("ferova_knowledge").select("id, content").in("id", missing);
  for (const row of rows || []) {
    try { await embedAndStoreChunks(admin, row.id, row.content, LOVABLE_API_KEY, { replace: true }); }
    catch (e) { console.error("[brain-knowledge] ensureEmbeddings", e); }
  }
}

/** Corre en segundo plano: el listado no espera a la IA (antes cada apertura
 *  hacía hasta 5 notas × N trozos de embeddings en serie y podía agotar el
 *  tiempo de la función). */
function enSegundoPlano(p: Promise<unknown>) {
  const guarded = p.catch((e) => console.error("[brain-knowledge] background", e));
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(guarded);
}

async function reembed(admin: any, knowledgeId: string, content: string) {
  // Trocea el contenido (varios embeddings por nota) y reemplaza los previos.
  await embedAndStoreChunks(admin, knowledgeId, content, LOVABLE_API_KEY, { replace: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace("Bearer ", "");
    if (!jwt) return json({ ok: false, message: "No autenticado." }, 401);

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
    if (userErr || !userData?.user?.email) return json({ ok: false, message: "Sesion invalida." }, 401);

    const userId = userData.user.id;
    const email = userData.user.email;

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    // La pertenencia al equipo interno ya NO decide si se entra: sólo si se ve
    // (y se administra) el cerebro heredado de Ferova.
    const { data: member } = await admin.from("crm_team_members").select("email, rol").eq("email", email).maybeSingle();
    const isTeam = !!member;
    const isAdmin = isTeam && ["owner", "admin"].includes((member as { rol?: string }).rol || "");

    const { accountId, orgId } = await resolveActiveContext(admin, userId);
    const esDueno = userId === accountId;

    // Plan de la cuenta activa (decide revisión con IA e historial).
    let ownerEmail = email;
    if (!esDueno) {
      const { data: owner } = await admin.auth.admin.getUserById(accountId);
      ownerEmail = owner?.user?.email || "";
    }
    const plan = await resolvePlanForAccount(admin, accountId, ownerEmail);
    const cap = capacidadCerebro(plan, isTeam);

    const payload = await req.json().catch(() => ({}));
    const action = payload?.action as string;
    const pickSeccion = (value: unknown) => (esSeccion(value) ? value : null);
    const fuenteDe = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 300) : "");
    /** Aviso (no bloquea) cuando el dueño escribe un precio fuera de su nota. */
    const avisoPrecio = (title: string, content: string, seccion: string | null) =>
      seccion !== NOTA_PRECIOS && claveTitulo(title) !== claveTitulo(NOTA_PRECIOS) && mencionaPrecio(content)
        ? `Esta nota menciona un precio. Regla del cerebro: los precios viven en la nota "${NOTA_PRECIOS}".`
        : null;
    /** Propuesta a la Bandeja (colaborador sobre lo del negocio). */
    const proponer = async (fila: { owner: string; knowledge_id: string | null; titulo: string; contenido: string; seccion: string | null; fuente: string }) => {
      const { data, error } = await admin.from("ferova_brain_bandeja").insert({
        owner_user_id: fila.owner, org_id: orgId, account_id: accountId, knowledge_id: fila.knowledge_id,
        titulo: fila.titulo, contenido: fila.contenido, seccion: fila.seccion, fuente: fila.fuente || null,
        origen: "persona", es_del_dueno: false, created_by: userId,
      }).select("id").single();
      if (error || !data) return json({ ok: false, message: error?.message || "No se pudo enviar a la Bandeja." }, 500);
      return json({ ok: true, propuesta: true, id: data.id, message: "Quedó en la Bandeja: el dueño de la cuenta o la revisión de la noche la aplica." });
    };

    // Permiso sobre una fila:
    //   sin dueño  => cerebro de Ferova, sólo un admin del equipo;
    //   de la cuenta => cualquiera con acceso a esa cuenta;
    //   privada    => su dueño y nadie más.
    const canManage = (ownerUserId: string | null) =>
      ownerUserId === null ? isAdmin : ownerUserId === userId || ownerUserId === accountId;

    if (action === "list") {
      // Lo del negocio y lo propio. Las notas de Ferova (sin dueño) sólo entran
      // si quien pregunta es del equipo interno.
      const filtros = [`owner_user_id.eq.${accountId}`, `owner_user_id.eq.${userId}`];
      if (isTeam) filtros.push("owner_user_id.is.null");
      const base = "id, title, content, source, tags, owner_user_id, org_id, created_at, updated_at";
      const documental = `${base}, tipo, area, estado, enlace_origen, fecha_revision, bitacora`;
      const leer = (cols: string): any => admin.from("ferova_knowledge").select(cols).or(filtros.join(",")).order("updated_at", { ascending: false }).limit(500);
      // Con la migración del cerebro (20261218150000) se leen sección, fuente y
      // la última edición del dueño; sin ella, lo del sistema documental; y sin
      // éste, lo básico. Así la Memoria nunca queda en blanco por una migración
      // pendiente (la sección se deduce en seccionPorDefecto).
      let { data, error }: { data: any[] | null; error: any } = await leer(`${documental}, seccion, fuente, dueno_edito_at`);
      if (error && esColumnaFaltante(error)) {
        console.error("[brain-knowledge] faltan columnas del cerebro; aplicar 20261218150000", error.message);
        ({ data, error } = await leer(documental));
      }
      if (error && esColumnaFaltante(error)) {
        // Base sin la migración 20261001020000_memoria_sistema_documental: se lee
        // lo básico y se completa con los valores por defecto de esa migración,
        // en vez de devolver 500 y dejar la Memoria en blanco.
        console.error("[brain-knowledge] faltan columnas del sistema documental; aplicar 20261001020000", error.message);
        ({ data, error } = await leer(base));
        data = (data || []).map((k: any) => ({ ...k, tipo: "Nota", area: null, estado: "Aprobado", enlace_origen: null, fecha_revision: null, bitacora: [] }));
      }
      if (error) return json({ ok: false, message: error.message }, 500);
      enSegundoPlano(ensureEmbeddings(admin, (data || []).map((k: any) => k.id)));
      const items = (data || []).map((k: any) => ({
        ...k,
        // `global` es la etiqueta que la pantalla ya entiende como "lo que ve
        // todo el equipo de este negocio".
        alcance: k.owner_user_id === userId && k.owner_user_id !== accountId ? "privado" : "global",
        seccion: esSeccion(k.seccion) ? k.seccion : seccionPorDefecto(k),
      }));
      const hace14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
      const [{ data: bandeja }, { data: revisiones }] = await Promise.all([
        admin.from("ferova_brain_bandeja")
          .select("id, owner_user_id, knowledge_id, titulo, contenido, seccion, fuente, origen, es_del_dueno, estado, nota_revision, created_by, created_at, revisada_at")
          .eq("account_id", accountId)
          .or(`estado.in.(pendiente,requiere_decision),revisada_at.gte.${hace14}`)
          .in("owner_user_id", [accountId, userId])
          .order("created_at", { ascending: false })
          .limit(100),
        admin.from("ferova_brain_revisiones").select("id, origen, aplicadas, requiere_decision, rechazadas, modulos, detalle, created_at")
          .eq("account_id", accountId).order("created_at", { ascending: false }).limit(5),
      ]);
      const conPermiso = (bandeja || []).map((b: any) => ({ ...b, puede_decidir: b.owner_user_id === userId || (b.owner_user_id === accountId && esDueno) }));
      return json({ ok: true, items, is_admin: isAdmin, es_dueno: esDueno, plan, capacidad: cap, bandeja: conPermiso, revisiones: revisiones || [] });
    }

    if (action === "create") {
      const title = (payload.title || "").toString().trim();
      const content = (payload.content || "").toString().trim();
      const scope = payload.scope === "privado" ? "privado" : "global";
      const tags = Array.isArray(payload.tags) ? payload.tags.slice(0, 20) : [];
      if (!title || !content) return json({ ok: false, message: "Faltan titulo o contenido." }, 400);
      const sensible = detectarSensible(`${title}\n${content}`);
      if (sensible) return json({ ok: false, message: `No se guardó: trae ${sensible}. El cerebro no guarda datos sensibles.` }, 400);
      const seccion = pickSeccion(payload.seccion);
      const fuente = fuenteDe(payload.fuente);
      // Un colaborador no escribe directo en lo del negocio: propone.
      if (scope === "global" && !esDueno) {
        return await proponer({ owner: accountId, knowledge_id: null, titulo: title, contenido: content, seccion, fuente });
      }
      // Sistema documental: lo que una persona escribe a mano queda Aprobado
      // (ella es la revisora), salvo que elija dejarlo "Por revisar" o
      // "Requiere decisión". Lo que escribe una IA entra siempre "Por revisar"
      // (ver rememberKnowledge en _shared/brain.ts).
      const tipo = pickTipo(payload.tipo) || "Nota";
      const area = pickArea(payload.area);
      const estado = pickEstado(payload.estado) || "Aprobado";
      const enlace = typeof payload.enlace_origen === "string" ? payload.enlace_origen.trim().slice(0, 500) || null : null;

      // "global" ahora significa "de este negocio": se guarda a nombre de la
      // cuenta activa, no sin dueño. Sin dueño es el cerebro de Ferova, y una
      // nota de un cliente no puede acabar ahí por descuido.
      const owner = scope === "privado" ? userId : accountId;
      const { data, error } = await admin
        .from("ferova_knowledge")
        .insert({
          title, content, owner_user_id: owner, org_id: orgId, source: "manual", tags, created_by: userId,
          tipo, area, estado, enlace_origen: enlace,
          seccion: seccion || seccionPorDefecto({ tipo, area }), fuente: fuente || enlace || "Escrita a mano",
          ultima_edicion_por: userId, dueno_edito_at: esDueno ? new Date().toISOString() : null,
          fecha_revision: estado === "Aprobado" ? new Date().toISOString().slice(0, 10) : null,
          revisado_por: estado === "Aprobado" ? userId : null,
          bitacora: [entrada(userId, "creada", payload.cambio)],
        })
        .select("id")
        .single();
      if (error && esColumnaFaltante(error)) {
        console.error("[brain-knowledge] create sin columnas del sistema documental", error.message);
        const r = await admin.from("ferova_knowledge")
          .insert({ title, content, owner_user_id: owner, org_id: orgId, source: "manual", tags, created_by: userId })
          .select("id").single();
        if (r.error || !r.data) return json({ ok: false, message: r.error?.message || "No se pudo crear." }, 500);
        await reembed(admin, r.data.id, content);
        return json({ ok: true, id: r.data.id });
      }
      if (error || !data) return json({ ok: false, message: error?.message || "No se pudo crear." }, 500);
      await reembed(admin, data.id, content);
      return json({ ok: true, id: data.id, aviso: avisoPrecio(title, content, seccion) });
    }

    if (action === "update") {
      const id = (payload.id || "").toString();
      if (!id) return json({ ok: false, message: "Falta id." }, 400);
      const { data: row, error: rowErr } = await admin.from("ferova_knowledge").select("owner_user_id, title, content, seccion, bitacora").eq("id", id).maybeSingle();
      if (esColumnaFaltante(rowErr)) return json({ ok: false, message: "La Memoria necesita una actualización de la base para editar y revisar notas. Avísale al equipo de Ferova." }, 409);
      if (!row) return json({ ok: false, message: "No existe." }, 404);
      if (!canManage(row.owner_user_id)) return json({ ok: false, message: "Sin permiso." }, 403);
      const nuevoTitulo = typeof payload.title === "string" ? payload.title.trim() : row.title;
      const nuevoContenido = typeof payload.content === "string" ? payload.content.trim() : row.content;
      const sensible = detectarSensible(`${nuevoTitulo}\n${nuevoContenido}`);
      if (sensible) return json({ ok: false, message: `No se guardó: trae ${sensible}. El cerebro no guarda datos sensibles.` }, 400);
      const fuente = fuenteDe(payload.fuente);
      // Un colaborador que edita lo del negocio propone el cambio.
      if (row.owner_user_id === accountId && !esDueno) {
        return await proponer({ owner: accountId, knowledge_id: id, titulo: nuevoTitulo, contenido: nuevoContenido, seccion: pickSeccion(payload.seccion) || row.seccion, fuente: fuente || (payload.cambio || "").toString().trim() });
      }

      const patch: Record<string, unknown> = {};
      if (typeof payload.title === "string") patch.title = payload.title.trim();
      if (typeof payload.content === "string") patch.content = payload.content.trim();
      if (Array.isArray(payload.tags)) patch.tags = payload.tags.slice(0, 20);
      if (pickTipo(payload.tipo)) patch.tipo = payload.tipo;
      if (payload.area === null || pickArea(payload.area)) patch.area = payload.area;
      if (typeof payload.enlace_origen === "string") patch.enlace_origen = payload.enlace_origen.trim().slice(0, 500) || null;
      if (pickSeccion(payload.seccion)) patch.seccion = payload.seccion;
      if (fuente) patch.fuente = fuente;
      if (Object.keys(patch).length === 0) return json({ ok: false, message: "Nada que actualizar." }, 400);
      patch.ultima_edicion_por = userId;
      if (esDueno || row.owner_user_id === userId) patch.dueno_edito_at = new Date().toISOString();
      // Un tema = una página viva: cada edición deja qué cambió.
      patch.bitacora = [...(Array.isArray(row.bitacora) ? row.bitacora : []), entrada(userId, "editada", payload.cambio)].slice(-100);

      const { error } = await admin.from("ferova_knowledge").update(patch).eq("id", id);
      if (error) return json({ ok: false, message: error.message }, 500);
      if (typeof patch.content === "string" && patch.content !== row.content) await reembed(admin, id, patch.content as string);
      return json({ ok: true, aviso: avisoPrecio(nuevoTitulo, nuevoContenido, (patch.seccion as string) || row.seccion) });
    }

    // Revisión: Por revisar → Aprobado | Requiere decisión | Archivado.
    // Archivar exige nota de cierre (qué era, qué se aprendió, dónde quedó):
    // el método no borra conocimiento, lo cierra con rastro.
    if (action === "revisar") {
      const id = (payload.id || "").toString();
      const estado = pickEstado(payload.estado);
      const nota = typeof payload.nota === "string" ? payload.nota.trim() : "";
      if (!id || !estado) return json({ ok: false, message: "Faltan id o estado válido." }, 400);
      if (estado === "Archivado" && !nota) return json({ ok: false, message: "Para archivar escribe la nota de cierre: qué era, qué se aprendió y dónde quedó." }, 400);
      const { data: row, error: rowErr } = await admin.from("ferova_knowledge").select("owner_user_id, bitacora").eq("id", id).maybeSingle();
      if (esColumnaFaltante(rowErr)) return json({ ok: false, message: "La Memoria necesita una actualización de la base para editar y revisar notas. Avísale al equipo de Ferova." }, 409);
      if (!row) return json({ ok: false, message: "No existe." }, 404);
      if (!canManage(row.owner_user_id)) return json({ ok: false, message: "Sin permiso." }, 403);
      const { error } = await admin.from("ferova_knowledge").update({
        estado,
        fecha_revision: new Date().toISOString().slice(0, 10),
        revisado_por: userId,
        bitacora: [...(Array.isArray(row.bitacora) ? row.bitacora : []), entrada(userId, `estado:${estado}`, nota)].slice(-100),
      }).eq("id", id);
      if (error) return json({ ok: false, message: error.message }, 500);
      return json({ ok: true });
    }

    // ---- Bandeja ------------------------------------------------------------
    const filaDeBandeja = async (id: string): Promise<FilaBandeja | null> => {
      const { data } = await admin.from("ferova_brain_bandeja").select("*").eq("id", id).eq("account_id", accountId).maybeSingle();
      return (data as FilaBandeja) || null;
    };
    // Decide sobre una propuesta quien es dueño de la nota que resultaría:
    // el dueño de la cuenta (lo del negocio) o la persona (lo privado).
    const puedeDecidir = (fila: FilaBandeja) => fila.owner_user_id === userId || (fila.owner_user_id === accountId && esDueno);

    if (action === "bandeja_aplicar" || action === "bandeja_descartar") {
      const fila = await filaDeBandeja((payload.id || "").toString());
      if (!fila) return json({ ok: false, message: "No existe." }, 404);
      if (!puedeDecidir(fila)) return json({ ok: false, message: "Solo el dueño de la cuenta decide sobre esta propuesta." }, 403);
      if (fila.estado === "aplicada" || fila.estado === "rechazada") return json({ ok: false, message: "Esta propuesta ya se cerró." }, 400);
      if (action === "bandeja_descartar") {
        const nota = typeof payload.nota === "string" && payload.nota.trim() ? payload.nota.trim().slice(0, 400) : "Descartada a mano.";
        await admin.from("ferova_brain_bandeja").update({ estado: "rechazada", nota_revision: nota, revisada_at: new Date().toISOString() }).eq("id", fila.id);
        return json({ ok: true });
      }
      const r = await aplicarPropuestaManual(admin, fila, userId, esDueno, LOVABLE_API_KEY || null);
      return r.ok ? json({ ok: true, id: r.id }) : json({ ok: false, message: r.message }, 400);
    }

    if (action === "revisar_ahora") {
      if (!esDueno) return json({ ok: false, message: "Solo el dueño de la cuenta revisa la Bandeja." }, 403);
      if (!cap.revisionNocturna) return json({ ok: false, message: "La revisión con IA es del plan Medio en adelante. En Gratis, aplica o descarta cada propuesta a mano." }, 403);
      const r = await revisarBandejaCuenta(admin, accountId, { origen: "manual", apiKey: LOVABLE_API_KEY || null, ownerId: accountId });
      return json({ ok: true, ...r });
    }

    // ---- Historial (Pro) ------------------------------------------------------
    if (action === "versiones" || action === "restaurar") {
      if (!cap.historial) return json({ ok: false, message: "El historial con deshacer es del plan Pro." }, 403);
      const id = (payload.id || "").toString();
      const { data: row } = await admin.from("ferova_knowledge").select("id, owner_user_id, bitacora").eq("id", id).maybeSingle();
      if (!row) return json({ ok: false, message: "No existe." }, 404);
      if (!canManage(row.owner_user_id) || (row.owner_user_id === accountId && !esDueno)) return json({ ok: false, message: "Sin permiso." }, 403);
      if (action === "versiones") {
        const { data } = await admin.from("ferova_brain_versiones").select("id, title, content, seccion, fuente, motivo, created_at").eq("knowledge_id", id).order("created_at", { ascending: false }).limit(50);
        return json({ ok: true, versiones: data || [] });
      }
      const { data: v } = await admin.from("ferova_brain_versiones").select("title, content, seccion, fuente, created_at").eq("id", (payload.version_id || "").toString()).eq("knowledge_id", id).maybeSingle();
      if (!v) return json({ ok: false, message: "Esa versión no existe." }, 404);
      const { error } = await admin.from("ferova_knowledge").update({
        title: v.title, content: v.content, seccion: v.seccion, fuente: v.fuente,
        ultima_edicion_por: userId, dueno_edito_at: new Date().toISOString(),
        bitacora: [...(Array.isArray(row.bitacora) ? row.bitacora : []), entrada(userId, "restaurada", `Versión del ${String(v.created_at).slice(0, 10)}`)].slice(-100),
      }).eq("id", id);
      if (error) return json({ ok: false, message: error.message }, 500);
      await reembed(admin, id, v.content);
      return json({ ok: true });
    }

    if (action === "delete") {
      const id = (payload.id || "").toString();
      if (!id) return json({ ok: false, message: "Falta id." }, 400);
      const { data: row } = await admin.from("ferova_knowledge").select("owner_user_id").eq("id", id).maybeSingle();
      if (!row) return json({ ok: true }); // ya no existe
      if (!canManage(row.owner_user_id)) return json({ ok: false, message: "Sin permiso." }, 403);
      const { error } = await admin.from("ferova_knowledge").delete().eq("id", id);
      if (error) return json({ ok: false, message: error.message }, 500);
      return json({ ok: true });
    }

    return json({ ok: false, message: "Accion no reconocida." }, 400);
  } catch (err) {
    console.error("[brain-knowledge] error", err);
    return json({ ok: false, message: err instanceof Error ? err.message : String(err) }, 500);
  }
});
