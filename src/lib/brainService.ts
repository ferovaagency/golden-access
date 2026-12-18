import { supabase } from './supabase';
import type { CapacidadCerebro, EstadoBandeja, Seccion } from './cerebro';

// Capa de servicio para la Memoria del negocio (cerebro). Llama a la edge
// function brain-knowledge, que aplica las reglas de admin/colaborador.

export type BrainScope = 'global' | 'privado';

// Sistema documental (réplica del método de la Bandeja de conocimiento IA de
// Notion): todo lo que escribe una IA entra "Por revisar"; el asistente sólo
// usa lo "Aprobado"; nada se borra, se archiva con nota.
export const BRAIN_TIPOS = ['Nota', 'Decisión', 'Proceso', 'Documento', 'Idea', 'Investigación'] as const;
export const BRAIN_AREAS = ['Clientes', 'Proyectos', 'Operaciones', 'Ventas', 'Desarrollo', 'Administración'] as const;
export const BRAIN_ESTADOS = ['Por revisar', 'Aprobado', 'Requiere decisión', 'Archivado'] as const;
export type BrainTipo = typeof BRAIN_TIPOS[number];
export type BrainArea = typeof BRAIN_AREAS[number];
export type BrainEstado = typeof BRAIN_ESTADOS[number];

export interface BrainBitacora { at: string; by: string; accion: string; nota: string | null }

export interface BrainItem {
  id: string;
  title: string;
  content: string;
  source: string | null;
  tags: string[];
  owner_user_id: string | null;
  alcance: BrainScope;
  created_at: string;
  updated_at: string;
  tipo: BrainTipo;
  area: BrainArea | null;
  estado: BrainEstado;
  enlace_origen: string | null;
  fecha_revision: string | null;
  bitacora: BrainBitacora[];
  /** Cerebro: sección, de dónde salió y cuándo lo tocó el dueño. */
  seccion: Seccion;
  fuente: string | null;
  dueno_edito_at: string | null;
}

export interface BandejaItem {
  id: string;
  owner_user_id: string;
  knowledge_id: string | null;
  titulo: string;
  contenido: string;
  seccion: Seccion | null;
  fuente: string | null;
  origen: string;
  es_del_dueno: boolean;
  estado: EstadoBandeja;
  nota_revision: string | null;
  created_by: string | null;
  created_at: string;
  revisada_at: string | null;
  /** Quien mira puede aplicarla o descartarla (lo decide el servidor). */
  puede_decidir: boolean;
}

export interface RevisionCerebro {
  id: string;
  origen: 'nocturna' | 'manual';
  aplicadas: number;
  requiere_decision: number;
  rechazadas: number;
  modulos: number;
  detalle: Array<{ titulo: string; accion: string; motivo: string | null }>;
  created_at: string;
}

export interface VersionNota { id: string; title: string; content: string; seccion: string | null; fuente: string | null; motivo: string | null; created_at: string }

export interface MemoriaData {
  items: BrainItem[];
  isAdmin: boolean;
  esDueno: boolean;
  capacidad: CapacidadCerebro;
  bandeja: BandejaItem[];
  revisiones: RevisionCerebro[];
}

/** Resultado al guardar: `propuesta` = quedó en la Bandeja; `aviso` = regla del cerebro (no bloquea). */
export interface GuardadoMemoria { id?: string; propuesta?: boolean; aviso?: string | null; message?: string }

async function callBrain<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('brain-knowledge', { body });
  if (error) throw new Error(error.message || 'Error de conexión con la memoria');
  if (data && data.ok === false) throw new Error(data.message || 'Operación rechazada');
  return data as T;
}

export async function listMemoria(): Promise<MemoriaData> {
  const data = await callBrain<any>({ action: 'list' });
  return {
    items: data.items || [],
    isAdmin: !!data.is_admin,
    esDueno: data.es_dueno !== false,
    capacidad: data.capacidad || { revisionNocturna: false, historial: false, todosLosModulos: false },
    bandeja: data.bandeja || [],
    revisiones: data.revisiones || [],
  };
}

export async function createMemoria(input: { title: string; content: string; scope: BrainScope; tags?: string[]; tipo?: BrainTipo; area?: BrainArea | null; estado?: BrainEstado; enlace_origen?: string | null; seccion?: Seccion; fuente?: string }): Promise<GuardadoMemoria> {
  return callBrain<GuardadoMemoria>({ action: 'create', ...input });
}

/** `cambio` = qué cambió y por qué; queda en la bitácora (un tema = una página viva). */
export async function updateMemoria(input: { id: string; title?: string; content?: string; tags?: string[]; tipo?: BrainTipo; area?: BrainArea | null; enlace_origen?: string | null; cambio?: string; seccion?: Seccion; fuente?: string }): Promise<GuardadoMemoria> {
  return callBrain<GuardadoMemoria>({ action: 'update', ...input });
}

export async function aplicarPropuesta(id: string): Promise<void> {
  await callBrain({ action: 'bandeja_aplicar', id });
}

export async function descartarPropuesta(id: string, nota?: string): Promise<void> {
  await callBrain({ action: 'bandeja_descartar', id, nota });
}

/** La revisión con IA de la Bandeja, ahora (Medio y Pro; de noche corre sola). */
export async function revisarBandejaAhora(): Promise<{ aplicadas: number; requiere_decision: number; rechazadas: number; pendientes: number }> {
  return callBrain({ action: 'revisar_ahora' });
}

export async function versionesNota(id: string): Promise<VersionNota[]> {
  const data = await callBrain<{ versiones: VersionNota[] }>({ action: 'versiones', id });
  return data.versiones || [];
}

export async function restaurarVersion(id: string, versionId: string): Promise<void> {
  await callBrain({ action: 'restaurar', id, version_id: versionId });
}

/** Revisión: Aprobado / Requiere decisión / Archivado (archivar exige nota de cierre). */
export async function revisarMemoria(input: { id: string; estado: BrainEstado; nota?: string }): Promise<void> {
  await callBrain({ action: 'revisar', ...input });
}

export async function deleteMemoria(id: string): Promise<void> {
  await callBrain({ action: 'delete', id });
}

/** Construye/actualiza el cerebro automáticamente desde los datos del negocio
 *  (perfil + clientes). Devuelve cuántas entradas creó/actualizó. */
export async function syncMemoria(): Promise<{ creados: number; actualizados: number; total: number }> {
  const { data, error } = await supabase.functions.invoke('brain-sync', { body: {} });
  if (error) throw new Error(error.message || 'No se pudo sincronizar el cerebro');
  if (data && data.ok === false) throw new Error(data.message || 'No se pudo sincronizar el cerebro');
  return { creados: data?.creados ?? 0, actualizados: data?.actualizados ?? 0, total: data?.total ?? 0 };
}
