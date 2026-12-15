// Encontrar trabajo (Cola #54): perfiles de freelancers, puestos de servicios
// independientes (gratis) y solicitudes. Las reglas de acceso viven en la base
// (RLS + llave `encontrar_trabajo`); aquí solo se consulta y se valida lo básico.
import { db } from './db';
import { supabase } from './supabase';

export interface TrabajoPerfil {
  user_id: string; slug: string; nombre: string; titular: string; ciudad: string | null;
  habilidades: string[]; experiencia: string; portafolio_url: string | null; tarifa_referencia: string | null;
  c_publicar: boolean; c_ia: boolean; c_historial: boolean; c_buscadores: boolean; c_contacto: boolean;
  mayor_de_edad: boolean; consentimiento_version: string; consentimiento_at: string | null;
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
}

export const CONSENT_VERSION = 'v1.0-2026-12-05';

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
export async function buscarTalento(habilidad: string): Promise<TrabajoPerfil[]> {
  let q = (supabase as any).from('trabajo_perfiles').select('*').eq('c_publicar', true).order('updated_at', { ascending: false }).limit(60);
  const h = habilidad.trim();
  if (h) q = q.or(`habilidades.cs.{${h.replace(/[{},"]/g, '')}},titular.ilike.%${h.replace(/[%,()]/g, '')}%`);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as TrabajoPerfil[];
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
  return (data?.[0] as PerfilPublico | undefined) ?? null;
}
