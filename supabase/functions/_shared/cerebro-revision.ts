// Trabajo del cerebro que hacen las edge functions (Deno): revisar la Bandeja,
// aplicar una propuesta y actualizar las notas desde los módulos de One.
// Las reglas puras viven en ./cerebro.ts.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { generateText } from "npm:ai";
import { createLovableAiGatewayProvider } from "./ai-gateway.ts";
import { logAiUsage } from "./ai-usage.ts";
import { embedAndStoreChunks } from "./brain.ts";
import {
  NOTA_PRECIOS, claveTitulo, esSeccion, leerRespuestaIA, promptRevision, resolverContradiccion, revisarAntesDeIA,
  seccionPorDefecto, type Decision, type Seccion,
} from "./cerebro.ts";

type Admin = SupabaseClient<any, "public", "public", any, any>;

export const MODELO_REVISION = "google/gemini-2.5-flash";
/** Tope de propuestas que la IA revisa por cuenta y por noche (costo por uso). */
export const TOPE_PROPUESTAS_NOCHE = 30;

const hoyBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

const entrada = (by: string | null, accion: string, nota?: string | null) => ({ at: new Date().toISOString(), by: by ?? "cerebro", accion, nota: nota?.trim() || null });

export interface FilaBandeja {
  id: string;
  owner_user_id: string;
  org_id: string | null;
  account_id: string;
  knowledge_id: string | null;
  titulo: string;
  contenido: string;
  seccion: string | null;
  fuente: string | null;
  origen: string;
  es_del_dueno: boolean;
  estado: string;
  created_by: string | null;
  created_at: string;
}

interface NotaCerebro {
  id: string;
  title: string;
  content: string;
  seccion: string | null;
  fuente: string | null;
  owner_user_id: string | null;
  dueno_edito_at: string | null;
  bitacora: unknown;
  estado: string;
}

async function notasDe(admin: Admin, owners: string[]): Promise<NotaCerebro[]> {
  const { data } = await admin
    .from("ferova_knowledge")
    .select("id, title, content, seccion, fuente, owner_user_id, dueno_edito_at, bitacora, estado")
    .in("owner_user_id", owners)
    .neq("estado", "Archivado")
    .limit(1000);
  return (data || []) as NotaCerebro[];
}

function buscarObjetivo(fila: FilaBandeja, notas: NotaCerebro[]): NotaCerebro | null {
  if (fila.knowledge_id) return notas.find((n) => n.id === fila.knowledge_id) || null;
  const clave = claveTitulo(fila.titulo);
  return notas.find((n) => n.owner_user_id === fila.owner_user_id && claveTitulo(n.title) === clave) || null;
}

async function reembed(admin: Admin, id: string, content: string, apiKey: string | null) {
  if (!apiKey) return;
  try { await embedAndStoreChunks(admin, id, content, apiKey, { replace: true }); }
  catch (e) { console.error("[cerebro] embeddings", e); }
}

/** Escribe el resultado en la nota (o crea una nueva). Devuelve el id. */
async function escribirNota(
  admin: Admin,
  fila: FilaBandeja,
  objetivo: NotaCerebro | null,
  cambio: { titulo: string; contenido: string; seccion: Seccion; fuente: string },
  por: string | null,
  accion: string,
  apiKey: string | null,
): Promise<string | null> {
  const hoy = new Date().toISOString().slice(0, 10);
  if (objetivo) {
    const bitacora = [...(Array.isArray(objetivo.bitacora) ? objetivo.bitacora : []), entrada(por, accion, `Desde la Bandeja · fuente: ${cambio.fuente}`)].slice(-100);
    const patch: Record<string, unknown> = {
      title: cambio.titulo, content: cambio.contenido, seccion: cambio.seccion, fuente: cambio.fuente,
      estado: "Aprobado", fecha_revision: hoy, revisado_por: por, ultima_edicion_por: por, bitacora,
    };
    if (fila.es_del_dueno) patch.dueno_edito_at = new Date().toISOString();
    const { error } = await admin.from("ferova_knowledge").update(patch).eq("id", objetivo.id);
    if (error) { console.error("[cerebro] update", error); return null; }
    if (cambio.contenido !== objetivo.content) await reembed(admin, objetivo.id, cambio.contenido, apiKey);
    return objetivo.id;
  }
  const { data, error } = await admin.from("ferova_knowledge").insert({
    title: cambio.titulo, content: cambio.contenido, owner_user_id: fila.owner_user_id, org_id: fila.org_id,
    source: fila.origen === "asistente" ? "asistente" : "bandeja", tags: [], created_by: fila.created_by,
    tipo: cambio.seccion === "Decisiones" ? "Decisión" : cambio.seccion === "Procesos" ? "Proceso" : "Nota",
    estado: "Aprobado", seccion: cambio.seccion, fuente: cambio.fuente, fecha_revision: hoy, revisado_por: por,
    ultima_edicion_por: por, dueno_edito_at: fila.es_del_dueno ? new Date().toISOString() : null,
    bitacora: [entrada(por, accion, `Desde la Bandeja · fuente: ${cambio.fuente}`)],
  }).select("id").single();
  if (error || !data) { console.error("[cerebro] insert", error); return null; }
  await reembed(admin, data.id as string, cambio.contenido, apiKey);
  return data.id as string;
}

async function cerrarFila(admin: Admin, id: string, estado: string, nota: string | null, knowledgeId?: string | null) {
  const patch: Record<string, unknown> = { estado, nota_revision: nota, revisada_at: new Date().toISOString() };
  if (knowledgeId) patch.knowledge_id = knowledgeId;
  await admin.from("ferova_brain_bandeja").update(patch).eq("id", id);
}

function seccionDe(fila: FilaBandeja, objetivo: NotaCerebro | null): Seccion {
  if (esSeccion(fila.seccion)) return fila.seccion;
  if (objetivo && esSeccion(objetivo.seccion)) return objetivo.seccion;
  return claveTitulo(fila.titulo) === claveTitulo(NOTA_PRECIOS) ? "Productos y precios" : seccionPorDefecto({ source: fila.origen });
}

/**
 * Aplica a mano una propuesta (lo hace una persona desde la Bandeja). Si la
 * propuesta edita una nota, su contenido reemplaza al de la nota; si es nueva
 * y ya hay una nota con ese título, se agrega al final con su fuente y fecha.
 */
export async function aplicarPropuestaManual(admin: Admin, fila: FilaBandeja, por: string, porEsDueno: boolean, apiKey: string | null): Promise<{ ok: boolean; message?: string; id?: string }> {
  const notas = await notasDe(admin, [fila.owner_user_id]);
  const objetivo = buscarObjetivo(fila, notas);
  const pre = revisarAntesDeIA({ titulo: fila.titulo, contenido: fila.contenido, seccion: fila.seccion, fuente: fila.fuente, es_del_dueno: true }, objetivo);
  if (pre.accion === "rechazar") return { ok: false, message: pre.motivo };
  const fuente = (fila.fuente || "").trim() || "Aprobada a mano en la Bandeja";
  const contenido = objetivo && !fila.knowledge_id
    ? `${objetivo.content.trim()}\n\n${fila.contenido.trim()}\nFuente: ${fuente} · ${hoyBogota()}`
    : fila.contenido.trim();
  const id = await escribirNota(admin, { ...fila, es_del_dueno: porEsDueno }, objetivo,
    { titulo: objetivo?.title || fila.titulo, contenido, seccion: seccionDe(fila, objetivo), fuente }, por, "aplicada a mano", apiKey);
  if (!id) return { ok: false, message: "No se pudo escribir la nota." };
  await cerrarFila(admin, fila.id, "aplicada", "Aplicada a mano.", id);
  return { ok: true, id };
}

/**
 * La revisión nocturna (o "Revisar ahora") de UNA cuenta: aplica lo que tiene
 * fuente, marca contradicciones para decidir y descarta lo sensible.
 */
export async function revisarBandejaCuenta(
  admin: Admin,
  accountId: string,
  opts: { origen: "nocturna" | "manual"; apiKey: string | null; ownerId: string; modulos?: number },
): Promise<{ aplicadas: number; requiere_decision: number; rechazadas: number; pendientes: number }> {
  const { data: filas } = await admin
    .from("ferova_brain_bandeja")
    .select("*")
    .eq("account_id", accountId)
    .eq("estado", "pendiente")
    .order("created_at", { ascending: true })
    .limit(TOPE_PROPUESTAS_NOCHE + 1);
  const lista = (filas || []) as FilaBandeja[];
  const aRevisar = lista.slice(0, TOPE_PROPUESTAS_NOCHE);
  const owners = Array.from(new Set([accountId, ...aRevisar.map((f) => f.owner_user_id)]));
  const notas = await notasDe(admin, owners);
  const gateway = opts.apiKey ? createLovableAiGatewayProvider(opts.apiKey) : null;
  const detalle: Array<{ titulo: string; accion: string; motivo: string | null }> = [];
  const cuenta = { aplicadas: 0, requiere_decision: 0, rechazadas: 0 };
  const hoy = hoyBogota();

  for (const fila of aRevisar) {
    const objetivo = buscarObjetivo(fila, notas);
    const propuesta = { titulo: fila.titulo, contenido: fila.contenido, seccion: fila.seccion, fuente: fila.fuente, es_del_dueno: fila.es_del_dueno, created_at: fila.created_at };
    const objetivoMin = objetivo ? { title: objetivo.title, content: objetivo.content, seccion: objetivo.seccion, editada_por_dueno_at: objetivo.dueno_edito_at } : null;
    let decision: Decision = revisarAntesDeIA(propuesta, objetivoMin);
    const respaldo = { titulo: objetivo?.title || fila.titulo, seccion: seccionDe(fila, objetivo), contenido: objetivo ? `${objetivo.content}\n\n${fila.contenido}` : fila.contenido };
    let cambio = { ...respaldo, fuente: (fila.fuente || "").trim() || "Orden del dueño" };

    let iaAccion: string | null = null;
    if (decision.accion === "aplicar") {
      if (!gateway) {
        decision = { accion: "requiere_decision", motivo: "La revisión con IA no está disponible; queda para revisar a mano." };
      } else {
        try {
          const result = await generateText({
            model: gateway(MODELO_REVISION),
            prompt: promptRevision({ propuesta, objetivo: objetivoMin, titulosExistentes: notas.map((n) => n.title), hoy }),
          });
          logAiUsage(admin, { userId: accountId, funcion: "brain-nightly", modelo: MODELO_REVISION, usage: result.usage }).catch(() => {});
          const ia = leerRespuestaIA(result.text, respaldo);
          iaAccion = ia?.accion ?? null;
          if (!ia) decision = { accion: "requiere_decision", motivo: "La IA no dio una respuesta clara; queda para revisar a mano." };
          else if (ia.accion === "descartar") decision = { accion: "rechazar", motivo: ia.motivo || "Repetida o no es del negocio." };
          else if (ia.accion === "contradiccion") decision = resolverContradiccion(propuesta, objetivoMin, { accion: "requiere_decision", motivo: ia.motivo || "Contradice la nota actual." });
          else {
            cambio = { titulo: ia.titulo, contenido: ia.contenido, seccion: ia.seccion, fuente: cambio.fuente };
            // La IA no puede meter algo sensible ni mover precios fuera de su nota.
            const post = revisarAntesDeIA({ ...propuesta, titulo: ia.titulo, contenido: ia.contenido, seccion: ia.seccion }, objetivoMin);
            decision = post.accion === "aplicar" ? { accion: "aplicar" } : post;
          }
          // Lo del dueño gana aunque la IA vea contradicción (resolverContradiccion):
          // su texto entra tal cual, al final de la nota.
          if (decision.accion === "aplicar" && iaAccion === "contradiccion") cambio = { ...respaldo, fuente: cambio.fuente };
        } catch (e) {
          console.error("[cerebro] IA", e);
          decision = { accion: "requiere_decision", motivo: "La IA falló al revisar; queda para revisar a mano." };
        }
      }
    }

    if (decision.accion === "aplicar") {
      const id = await escribirNota(admin, fila, objetivo, cambio, null, opts.origen === "nocturna" ? "aplicada en la revisión nocturna" : "aplicada en una revisión", opts.apiKey);
      if (id) {
        await cerrarFila(admin, fila.id, "aplicada", null, id);
        cuenta.aplicadas++;
        detalle.push({ titulo: cambio.titulo, accion: objetivo ? "actualizada" : "nueva", motivo: null });
        // La lista local refleja la nota nueva para las siguientes propuestas.
        if (!objetivo) notas.push({ id, title: cambio.titulo, content: cambio.contenido, seccion: cambio.seccion, fuente: cambio.fuente, owner_user_id: fila.owner_user_id, dueno_edito_at: null, bitacora: [], estado: "Aprobado" });
        else Object.assign(objetivo, { title: cambio.titulo, content: cambio.contenido, seccion: cambio.seccion });
        continue;
      }
      decision = { accion: "requiere_decision", motivo: "No se pudo escribir la nota." };
    }
    if (decision.accion === "requiere_decision") {
      await cerrarFila(admin, fila.id, "requiere_decision", decision.motivo);
      cuenta.requiere_decision++;
      detalle.push({ titulo: fila.titulo, accion: "por decidir", motivo: decision.motivo });
    } else if (decision.accion === "rechazar") {
      await cerrarFila(admin, fila.id, "rechazada", decision.motivo);
      cuenta.rechazadas++;
      detalle.push({ titulo: fila.titulo, accion: "descartada", motivo: decision.motivo });
    }
  }

  if (aRevisar.length || opts.modulos) {
    await admin.from("ferova_brain_revisiones").insert({
      account_id: accountId, origen: opts.origen, ...cuenta, modulos: opts.modulos ?? 0, detalle,
    });
  }
  return { ...cuenta, pendientes: Math.max(0, lista.length - aRevisar.length) };
}

// ------------------------------------------------------------ módulos

function clean(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  if (typeof value === "object") return Object.values(value as Record<string, unknown>).filter(Boolean).join(", ");
  return String(value).trim();
}

const fmt = (n: number, moneda = "COP") => `${moneda} ${Math.round(n).toLocaleString("es-CO")}`;

interface EntradaModulo { source: string; title: string; content: string; seccion: Seccion; fuente: string; tipo: string; area: string | null }

/**
 * Notas que salen de los datos de One. Perfil y clientes para todos (como
 * siempre); con `todos` también precios, ventas, entregas del planner y
 * equipo (plan Pro). Son datos, no opiniones: quedan Aprobadas con su fuente.
 */
export async function entradasDeModulos(admin: Admin, accountId: string, todos: boolean): Promise<EntradaModulo[]> {
  const hoy = hoyBogota();
  const out: EntradaModulo[] = [];
  const [{ data: profile }, { data: clientes }] = await Promise.all([
    admin.from("business_profile").select("nombre_negocio, industria, tipo_negocio, tamano_equipo, ciudad").eq("user_id", accountId).maybeSingle(),
    admin.from("finance_clientes").select("id, nombre, tipo, activo, responsable, objetivos, kpis, entregables").eq("user_id", accountId),
  ]);
  const nombreNegocio = profile?.nombre_negocio ? clean(profile.nombre_negocio) : "";
  const tituloEmpresa = nombreNegocio ? `Perfil del negocio: ${nombreNegocio}` : "";
  if (nombreNegocio) {
    const parts = [
      `Negocio: ${nombreNegocio}.`,
      profile?.industria && `Industria: ${clean(profile.industria)}.`,
      profile?.tipo_negocio && `Tipo: ${clean(profile.tipo_negocio)}.`,
      profile?.tamano_equipo && `Equipo: ${clean(profile.tamano_equipo)}.`,
      profile?.ciudad && `Ciudad: ${clean(profile.ciudad)}.`,
      todos ? `Ver [[${NOTA_PRECIOS}]] y [[Equipo]].` : "",
    ].filter(Boolean);
    out.push({ source: "auto:negocio", title: tituloEmpresa, content: parts.join(" "), seccion: "Empresa", fuente: `Perfil del negocio en Ferova One · ${hoy}`, tipo: "Documento", area: "Administración" });
  }
  for (const c of clientes ?? []) {
    const parts = [
      `Cliente ${clean(c.nombre)}${c.tipo ? ` (${clean(c.tipo)})` : ""}.`,
      c.responsable && `Responsable: ${clean(c.responsable)}.`,
      c.objetivos && `Objetivos: ${clean(c.objetivos)}.`,
      c.kpis && `KPIs: ${clean(c.kpis)}.`,
      c.entregables && `Entregables: ${clean(c.entregables)}.`,
      `Estado: ${c.activo === false ? "inactivo" : "activo"}.`,
      tituloEmpresa ? `Parte de [[${tituloEmpresa}]].` : "",
    ].filter(Boolean);
    out.push({ source: `auto:cliente:${c.id}`, title: `Cliente: ${clean(c.nombre)}`, content: parts.join(" "), seccion: "Clientes", fuente: `Clientes de Ferova One · ${hoy}`, tipo: "Documento", area: "Clientes" });
  }
  if (!todos) return out;

  const hace90 = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
  const en30 = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const [{ data: servicios }, { data: ventas }, { data: tareas }, { data: equipo }] = await Promise.all([
    admin.from("finance_servicios").select("id, nombre, tipo, descripcion, precio_habitual, precio_habitual_moneda, precio_ofrecido, incluye, no_incluye").eq("user_id", accountId).order("nombre"),
    admin.from("finance_ventas").select("cliente_id, servicio_id, cantidad, precio_venta_unitario, moneda, trm_conversion, fecha").eq("user_id", accountId).gte("fecha", hace90),
    admin.from("planner_tasks").select("title, deadline, client_ref, status").eq("user_id", accountId).neq("status", "done").not("deadline", "is", null).lte("deadline", en30).order("deadline").limit(25),
    admin.from("collaborators").select("nombre, email, activo").eq("owner_user_id", accountId).eq("activo", true),
  ]);

  // Regla del cerebro: los precios viven en UNA sola nota.
  if (servicios?.length) {
    const lineas = servicios.map((s: any) => {
      const precio = s.precio_habitual ?? s.precio_ofrecido;
      const partes = [`- ${clean(s.nombre)}${s.tipo ? ` (${clean(s.tipo)})` : ""}: ${precio != null ? fmt(Number(precio), s.precio_habitual_moneda || "COP") : "sin precio"}`];
      if (s.incluye) partes.push(`incluye ${clean(s.incluye)}`);
      if (s.no_incluye) partes.push(`no incluye ${clean(s.no_incluye)}`);
      return partes.join("; ");
    });
    out.push({ source: "auto:precios", title: NOTA_PRECIOS, content: `Precios vigentes de los servicios.\n${lineas.join("\n")}`, seccion: "Productos y precios", fuente: `Servicios de Ferova One · ${hoy}`, tipo: "Documento", area: "Ventas" });
  }

  if (ventas?.length) {
    const nombreCliente = new Map((clientes || []).map((c: any) => [c.id, clean(c.nombre)]));
    const porCliente = new Map<string, number>();
    let total = 0;
    for (const v of ventas as any[]) {
      const monto = Number(v.cantidad || 1) * Number(v.precio_venta_unitario || 0) * (v.moneda && v.moneda !== "COP" ? Number(v.trm_conversion || 1) : 1);
      total += monto;
      porCliente.set(v.cliente_id, (porCliente.get(v.cliente_id) || 0) + monto);
    }
    const top = Array.from(porCliente.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, monto]) => `- [[Cliente: ${nombreCliente.get(id) || "sin nombre"}]]: ${fmt(monto)} (${total ? Math.round((monto / total) * 100) : 0} %)`);
    out.push({ source: "auto:ventas", title: "Ventas de los últimos 90 días", content: `Total vendido: ${fmt(total)} en ${ventas.length} ventas.\nClientes que más compran:\n${top.join("\n")}`, seccion: "Clientes", fuente: `Ventas de Ferova One, desde ${hace90} · ${hoy}`, tipo: "Documento", area: "Ventas" });
  }

  if (tareas?.length) {
    const lineas = (tareas as any[]).map((t) => `- ${String(t.deadline).slice(0, 10)}: ${clean(t.title)}${t.client_ref ? ` (${clean(t.client_ref)})` : ""}`);
    out.push({ source: "auto:entregas", title: "Próximas entregas", content: `Entregas de los próximos 30 días según el planner.\n${lineas.join("\n")}`, seccion: "Procesos", fuente: `Planner de Ferova One · ${hoy}`, tipo: "Documento", area: "Operaciones" });
  }

  if (equipo?.length) {
    const lineas = (equipo as any[]).map((p) => `- ${clean(p.nombre) || "Sin nombre"}`);
    out.push({ source: "auto:equipo", title: "Equipo", content: `Personas con acceso a la cuenta.\n${lineas.join("\n")}`, seccion: "Equipo", fuente: `Colaboradores de Ferova One · ${hoy}`, tipo: "Documento", area: "Administración" });
  }
  return out;
}

/** Crea o actualiza las notas de los módulos (una por `source`, sin duplicar). */
export async function sincronizarModulos(admin: Admin, accountId: string, owners: string[], todos: boolean, apiKey: string | null): Promise<{ creados: number; actualizados: number; sin_cambios: number; total: number }> {
  const entries = await entradasDeModulos(admin, accountId, todos);
  let creados = 0, actualizados = 0, sinCambios = 0;
  for (const e of entries) {
    const { data: existing } = await admin
      .from("ferova_knowledge")
      .select("id, content, title, bitacora")
      .in("owner_user_id", owners)
      .eq("source", e.source)
      .limit(1)
      .maybeSingle();
    // La fecha de la fuente cambia cada día: se compara sin ella.
    if (existing) {
      if ((existing.content || "") === e.content && existing.title === e.title) { sinCambios++; continue; }
      await admin.from("ferova_knowledge").update({
        title: e.title, content: e.content, seccion: e.seccion, fuente: e.fuente, ultima_edicion_por: null, updated_at: new Date().toISOString(),
        bitacora: [...(Array.isArray(existing.bitacora) ? existing.bitacora : []), entrada(null, "actualizada desde los módulos", e.fuente)].slice(-100),
      }).eq("id", existing.id);
      await reembed(admin, existing.id as string, e.content, apiKey);
      actualizados++;
    } else {
      const { data: ins, error } = await admin.from("ferova_knowledge").insert({
        title: e.title, content: e.content, owner_user_id: accountId, source: e.source, tags: ["auto"], created_by: accountId,
        tipo: e.tipo, area: e.area, estado: "Aprobado", seccion: e.seccion, fuente: e.fuente,
        bitacora: [entrada(null, "creada desde los módulos", e.fuente)],
      }).select("id").single();
      if (error || !ins) { console.error("[cerebro] módulo", error); continue; }
      await reembed(admin, ins.id as string, e.content, apiKey);
      creados++;
    }
  }
  return { creados, actualizados, sin_cambios: sinCambios, total: entries.length };
}
