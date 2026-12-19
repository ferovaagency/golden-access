// Encontrar trabajo (Cola #54): perfiles de freelancers, puestos de servicios
// independientes (gratis) y solicitudes. Las reglas de acceso viven en la base
// (RLS + llave `encontrar_trabajo`); aquí solo se consulta y se valida lo básico.
import { db } from './db';
import { supabase } from './supabase';
import { invokeFn } from './subscriptionActions';
import { normalizarPerfilPlan, type ItemPortafolio, type PerfilPlan, type Servicio, type Testimonio } from './perfilPlan';

export interface TrabajoPerfil {
  user_id: string; slug: string; nombre: string; titular: string; ciudad: string | null;
  habilidades: string[]; experiencia: string; portafolio_url: string | null; tarifa_referencia: string | null;
  c_publicar: boolean; c_ia: boolean; c_historial: boolean; c_buscadores: boolean; c_contacto: boolean;
  mayor_de_edad: boolean; consentimiento_version: string; consentimiento_at: string | null;
  origen: 'manual' | 'pdf' | 'ia'; sitio_url: string | null; testimonios: Testimonio[]; servicios: Servicio[]; portafolio: ItemPortafolio[];
}
export interface TrabajoPuesto {
  id: string; publicador_id: string; titulo: string; descripcion: string; habilidades: string[];
  modalidad: 'remoto' | 'presencial' | 'hibrido'; ciudad: string | null; remuneracion: string;
  estado: 'abierto' | 'cerrado'; acepta_terminos: boolean; created_at: string;
}
export interface TrabajoSolicitud {
  id: string; publicador_id: string; freelancer_id: string; puesto_id: string | null; mensaje: string;
  estado: 'pendiente' | 'aceptada' | 'rechazada'; created_at: string; respondida_at: string | null;
}
export interface PerfilPublico {
  slug: string; nombre: string; titular: string; ciudad: string | null; habilidades: string[];
  experiencia: string; portafolio_url: string | null; tarifa_referencia: string | null;
  plan: PerfilPlan; indexable: boolean; sitio_url: string | null; testimonios: Testimonio[]; servicios: Servicio[]; portafolio: ItemPortafolio[];
}
export interface TalentoResultado {
  busqueda_id: string; user_id: string; slug: string; nombre: string; titular: string; ciudad: string | null;
  habilidades: string[]; experiencia: string; tarifa_referencia: string | null; portafolio_url?: string | null; destacado: boolean;
  /** Habilidades del perfil que aparecen en lo que se busca (sin puntaje visible). */
  coincidencias?: string[];
}
export interface PerfilBorrador {
  nombre: string; titular: string; ciudad: string; habilidades: string[]; experiencia: string;
  portafolio_url: string; sitio_url: string; testimonios: Testimonio[]; servicios: Servicio[]; portafolio: ItemPortafolio[];
}

export const CONSENT_VERSION = 'v1.1-2026-12-16';

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
export function parseSkills(s: string): string[] {
  return Array.from(new Set(s.split(',').map((x) => x.trim()).filter(Boolean))).slice(0, 20);
}

// Criterios de contenido prohibido (términos 2.5): rechazo básico en el cliente;
// la moderación final es del equipo.
const PROHIBIDO = /(env[ií]a(r)?\s+dinero|pago\s+(previo|por adelantado)|dep[oó]sito\s+para|multinivel|pir[aá]mide|sin\s+experiencia.*\b(menores?|\d{2}\s*a\s*\d{2}\s*a[nñ]os)|solo\s+(hombres|mujeres)|edad\s+entre)/i;
export function textoProhibido(s: string): boolean { return PROHIBIDO.test(s); }

export async function getMiPerfil(uid: string): Promise<TrabajoPerfil | null> {
  const { data, error } = await db<TrabajoPerfil>('trabajo_perfiles').select('*').eq('user_id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}
export async function guardarPerfil(p: Omit<TrabajoPerfil, 'consentimiento_version' | 'consentimiento_at'>): Promise<void> {
  const row = { ...p, consentimiento_version: CONSENT_VERSION, consentimiento_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const { error } = await (supabase as any).from('trabajo_perfiles').upsert(row, { onConflict: 'user_id' });
  if (error) throw new Error(error.code === '23505' ? 'Ese enlace ya está en uso; elige otro.' : error.message);
}
export async function borrarPerfil(uid: string): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_perfiles').delete().eq('user_id', uid);
  if (error) throw new Error(error.message);
}
// Solo perfiles con plan Medio o Pro. Pro primero; luego coincidencias y elecciones recientes.
// La base registra cada búsqueda para aprender de ella (sin puntaje visible).
export async function buscarTalento(habilidad: string): Promise<TalentoResultado[]> {
  const { data, error } = await (supabase as any).rpc('trabajo_buscar', { p_habilidad: habilidad.trim().slice(0, 80), p_limite: 60 });
  if (error) throw new Error(error.message);
  return (data ?? []) as TalentoResultado[];
}
/**
 * Buscar profesionales con el texto del puesto o perfil que se necesita (escrito, pegado o leído de un archivo).
 * Solo planes Medio y Pro; orden por qué tan bien se alinean habilidades y experiencia, y Pro solo desempata.
 */
export async function buscarProfesionales(texto: string): Promise<TalentoResultado[]> {
  const t = texto.trim().slice(0, 6000);
  if (t.length < 3) return [];
  const { data, error } = await (supabase as any).rpc('trabajo_buscar_texto', { p_texto: t, p_limite: 30 });
  if (error) throw new Error(error.message);
  return (data ?? []) as TalentoResultado[];
}
/** Los 3 candidatos que sugiere la IA: máximo 3, sin puntaje. */
export const TOP_CANDIDATOS = 3;
export function sugeridos(rows: TalentoResultado[]): TalentoResultado[] { return rows.slice(0, TOP_CANDIDATOS); }
/** El empleador eligió ver este perfil: alimenta el aprendizaje del buscador. No bloquea la navegación. */
export function registrarSeleccion(busquedaId: string | null, slug: string): void {
  (supabase as any).rpc('trabajo_registrar_seleccion', { p_busqueda: busquedaId, p_slug: slug }).then(() => undefined, () => undefined);
}
export async function miPlanTrabajo(): Promise<PerfilPlan> {
  const { data } = await (supabase as any).rpc('trabajo_mi_plan');
  return normalizarPerfilPlan(data);
}
/** Perfil estándar a partir de un PDF (LinkedIn "Guardar en PDF" o CV) y/o enlaces propios. No lee LinkedIn. */
export async function perfilDesdeFuentes(input: { pdfBase64?: string; pdfNombre?: string; urls: string[] }): Promise<{ borrador: PerfilBorrador; origen: 'pdf' | 'ia' }> {
  // invokeFn devuelve el mensaje real del servidor ("No pude leer esos enlaces…")
  // en vez del genérico "Edge Function returned a non-2xx status code".
  const data = await invokeFn('perfil-desde-fuentes', input);
  if (!data?.ok) throw new Error(data?.message ?? 'No se pudo armar el perfil.');
  return { borrador: data.borrador as PerfilBorrador, origen: data.origen === 'pdf' ? 'pdf' : 'ia' };
}
export async function listarPuestos(): Promise<TrabajoPuesto[]> {
  const { data, error } = await (supabase as any).from('trabajo_puestos').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as TrabajoPuesto[];
}
export async function crearPuesto(uid: string, p: Pick<TrabajoPuesto, 'titulo' | 'descripcion' | 'habilidades' | 'modalidad' | 'ciudad' | 'remuneracion'>): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_puestos').insert({ ...p, publicador_id: uid, acepta_terminos: true });
  if (error) throw new Error(error.message);
}
export async function cerrarPuesto(id: string, estado: 'abierto' | 'cerrado'): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_puestos').update({ estado, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}
export async function borrarPuesto(id: string): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_puestos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
export async function listarSolicitudes(): Promise<TrabajoSolicitud[]> {
  const { data, error } = await (supabase as any).from('trabajo_solicitudes').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as TrabajoSolicitud[];
}
export async function crearSolicitud(uid: string, freelancerId: string, mensaje: string, puestoId: string | null): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_solicitudes').insert({ publicador_id: uid, freelancer_id: freelancerId, mensaje, puesto_id: puestoId });
  if (error) throw new Error(error.message);
}
export async function responderSolicitud(id: string, estado: 'aceptada' | 'rechazada'): Promise<void> {
  const { error } = await (supabase as any).from('trabajo_solicitudes').update({ estado, respondida_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}
export async function contactoDe(solicitudId: string): Promise<string | null> {
  const { data, error } = await (supabase as any).rpc('trabajo_contacto', { p_solicitud: solicitudId });
  if (error) throw new Error(error.message);
  return (data?.[0]?.email as string | undefined) ?? null;
}
export async function perfilPublico(slug: string): Promise<PerfilPublico | null> {
  const { data, error } = await (supabase as any).rpc('trabajo_perfil_publico', { p_slug: slug });
  if (error) throw new Error(error.message);
  const r = data?.[0] as PerfilPublico | undefined;
  return r ? { ...r, plan: normalizarPerfilPlan(r.plan), testimonios: r.testimonios ?? [], servicios: r.servicios ?? [], portafolio: r.portafolio ?? [] } : null;
}

/** Tarjeta pública de un profesional (páginas /contratar y /profesionales, sin sesión). */
export interface TalentoPublico { slug: string; nombre: string; titular: string; ciudad: string | null; habilidades: string[]; experiencia?: string | null; destacado: boolean; coincidencias?: string[] }
/** Búsqueda sin cuenta: solo perfiles Medio/Pro que aceptaron aparecer en buscadores. Máx. 12. */
export async function buscarTalentoPublico(texto: string): Promise<TalentoPublico[]> {
  const t = texto.trim().slice(0, 2000);
  if (t.length < 3) return [];
  const { data, error } = await (supabase as any).rpc('trabajo_buscar_publico', { p_texto: t });
  if (error) throw new Error(error.message);
  return (data ?? []) as TalentoPublico[];
}
/** Vitrina de perfiles publicados (Pro primero, luego los más recientes). */
export async function directorioTalento(limite = 24): Promise<TalentoPublico[]> {
  const { data, error } = await (supabase as any).rpc('trabajo_directorio_publico', { p_limite: limite });
  if (error) throw new Error(error.message);
  return (data ?? []) as TalentoPublico[];
}
