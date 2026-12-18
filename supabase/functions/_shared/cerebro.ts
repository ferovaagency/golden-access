// Reglas del cerebro de Ferova One (beta de Ferova Brain).
//
// Es la misma forma de trabajar del cerebro de Ferova en Obsidian
// (repo ferova-oficina, cerebro/_sistema/Reglas del cerebro.md), llevada a cada
// negocio dentro de One:
//   1. Una nota es un tema, y vive en una sección (Empresa, Clientes,
//      Productos y precios, Equipo, Procesos, Decisiones).
//   2. Las notas se enlazan con [[Título de otra nota]].
//   3. Cada nota dice de dónde salió (fuente) y cuándo se actualizó.
//   4. La persona y la app proponen en la Bandeja; lo que hace el dueño de la
//      cuenta se aplica el mismo día; de noche la IA revisa la Bandeja.
//   5. Gana lo más reciente del dueño.
//   6. Los precios viven en una sola nota ("Productos y precios").
//   7. No se guarda nada sensible (contraseñas, tarjetas, cuentas, llaves).
//   8. Cada cambio queda en un historial que se puede deshacer.
//
// Este archivo es TypeScript puro, sin imports de Deno ni de npm: lo usan las
// edge functions, las pruebas (tests/cerebro.test.ts) y la pantalla, que lo
// reexporta desde src/lib/cerebro.ts.

export const SECCIONES = ['Empresa', 'Clientes', 'Productos y precios', 'Equipo', 'Procesos', 'Decisiones'] as const;
export type Seccion = typeof SECCIONES[number];

export const NOTA_PRECIOS = 'Productos y precios';

export const ESTADOS_BANDEJA = ['pendiente', 'aplicada', 'requiere_decision', 'rechazada'] as const;
export type EstadoBandeja = typeof ESTADOS_BANDEJA[number];

export function esSeccion(value: unknown): value is Seccion {
  return typeof value === 'string' && (SECCIONES as readonly string[]).includes(value);
}

/** Sección que le toca a una nota que aún no tiene (notas viejas, asistente). */
export function seccionPorDefecto(nota: { tipo?: string | null; area?: string | null; source?: string | null }): Seccion {
  const source = nota.source || '';
  if (source === 'auto:negocio') return 'Empresa';
  if (source.startsWith('auto:cliente:')) return 'Clientes';
  if (source === 'auto:precios') return 'Productos y precios';
  if (source === 'auto:equipo') return 'Equipo';
  if (nota.tipo === 'Decisión') return 'Decisiones';
  if (nota.tipo === 'Proceso') return 'Procesos';
  if (nota.area === 'Clientes') return 'Clientes';
  if (nota.area === 'Ventas') return 'Productos y precios';
  if (nota.area === 'Operaciones' || nota.area === 'Desarrollo') return 'Procesos';
  return 'Empresa';
}

// ---------------------------------------------------------------- enlaces

/** Clave para comparar títulos sin importar mayúsculas, tildes ni espacios. */
export function claveTitulo(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Títulos enlazados con [[Título]] o [[Título|texto]], sin repetir. */
export function extraerEnlaces(content: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /\[\[([^\[\]|\n]{1,160})(?:\|[^\[\]\n]{0,160})?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content || '')) !== null) {
    const title = m[1].trim();
    const key = claveTitulo(title);
    if (!title || seen.has(key)) continue;
    seen.add(key);
    out.push(title);
  }
  return out;
}

/** Trozos de texto y enlaces, para pintar una nota sin HTML crudo. */
export type Fragmento = { tipo: 'texto'; texto: string } | { tipo: 'enlace'; titulo: string; texto: string };

export function fragmentar(content: string): Fragmento[] {
  const out: Fragmento[] = [];
  const re = /\[\[([^\[\]|\n]{1,160})(?:\|([^\[\]\n]{0,160}))?\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const text = content || '';
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ tipo: 'texto', texto: text.slice(last, m.index) });
    const titulo = m[1].trim();
    out.push({ tipo: 'enlace', titulo, texto: (m[2] || '').trim() || titulo });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ tipo: 'texto', texto: text.slice(last) });
  return out;
}

export interface NotaMinima { id: string; title: string; content: string; seccion?: string | null; tipo?: string | null; area?: string | null; source?: string | null; estado?: string | null; updated_at?: string }

/** Qué notas enlazan a cada nota (clave = id de la nota enlazada). */
export function enlacesEntrantes(notas: NotaMinima[]): Map<string, NotaMinima[]> {
  const porClave = new Map<string, NotaMinima>();
  for (const n of notas) porClave.set(claveTitulo(n.title), n);
  const entrantes = new Map<string, NotaMinima[]>();
  for (const n of notas) {
    for (const titulo of extraerEnlaces(n.content)) {
      const destino = porClave.get(claveTitulo(titulo));
      if (!destino || destino.id === n.id) continue;
      const lista = entrantes.get(destino.id) || [];
      lista.push(n);
      entrantes.set(destino.id, lista);
    }
  }
  return entrantes;
}

/** Enlaces que apuntan a notas que no existen (para avisar). */
export function enlacesRotos(notas: NotaMinima[]): Array<{ desde: string; titulo: string }> {
  const existentes = new Set(notas.map((n) => claveTitulo(n.title)));
  const out: Array<{ desde: string; titulo: string }> = [];
  for (const n of notas) {
    for (const titulo of extraerEnlaces(n.content)) {
      if (!existentes.has(claveTitulo(titulo))) out.push({ desde: n.title, titulo });
    }
  }
  return out;
}

/** El Inicio: cada sección con sus notas vivas (sin archivadas), más recientes primero. */
export function construirInicio(notas: NotaMinima[]): Array<{ seccion: Seccion; notas: NotaMinima[] }> {
  const vivas = notas.filter((n) => n.estado !== 'Archivado');
  return SECCIONES.map((seccion) => ({
    seccion,
    notas: vivas
      .filter((n) => (esSeccion(n.seccion) ? n.seccion : seccionPorDefecto(n)) === seccion)
      .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')),
  }));
}

// ---------------------------------------------------------------- reglas

function luhn(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/**
 * Regla 7: nada sensible. Devuelve el motivo si el texto trae algo que no se
 * guarda, o null si está limpio. Es deliberadamente conservadora con lo que
 * bloquea: un NIT, un teléfono o un precio no son sensibles.
 */
export function detectarSensible(text: string): string | null {
  const t = text || '';
  if (/\b(contrase(?:ñ|n)a|password|passwd|clave de acceso|pin)\s*[:=]\s*\S+/i.test(t)) return 'una contraseña o clave de acceso';
  if (/\b(sk|pk|rk)[-_](live|test|proj)?[-_]?[A-Za-z0-9]{16,}/.test(t) || /\b(api[ _-]?key|token|secret)\s*[:=]\s*[A-Za-z0-9_\-.]{12,}/i.test(t)) return 'una llave o token de acceso';
  const candidatos = t.match(/\b(?:\d[ -]?){13,19}\b/g) || [];
  for (const c of candidatos) {
    const digits = c.replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return 'un número de tarjeta';
  }
  if (/\b(cvv|cvc|c[oó]digo de seguridad)\s*[:=]?\s*\d{3,4}\b/i.test(t)) return 'el código de seguridad de una tarjeta';
  if (/\b(cuenta\s+(de\s+)?(ahorros|corriente|bancaria)|n[uú]mero de cuenta)\b[^\n]{0,30}?\d{6,}/i.test(t)) return 'un número de cuenta bancaria';
  if (/\b(c[eé]dula|pasaporte|c\.c\.)\b[^\n]{0,15}?\d{6,}/i.test(t)) return 'un número de documento de identidad';
  return null;
}

/** ¿El texto habla de un precio? (moneda o "precio" junto a una cifra). */
export function mencionaPrecio(text: string): boolean {
  const t = text || '';
  if (/(\$|USD|COP|US\$|EUR|€)\s?\d/i.test(t)) return true;
  if (/\d[\d.,]*\s?(USD|COP|d[oó]lares|pesos|euros)\b/i.test(t)) return true;
  if (/\b(precio|tarifa|cuesta|vale)\b[^\n]{0,25}\d/i.test(t)) return true;
  return false;
}

export interface Propuesta {
  titulo: string;
  contenido: string;
  seccion?: string | null;
  fuente?: string | null;
  /** La escribió el dueño de la cuenta (su palabra gana). */
  es_del_dueno?: boolean;
  created_at?: string;
}

export interface Objetivo {
  title: string;
  content: string;
  seccion?: string | null;
  /** Última edición hecha por el dueño, si se sabe. */
  editada_por_dueno_at?: string | null;
}

export type Decision =
  | { accion: 'aplicar' }
  | { accion: 'requiere_decision'; motivo: string }
  | { accion: 'rechazar'; motivo: string };

/**
 * Reglas que se aplican ANTES de gastar una consulta de IA. Si devuelven algo
 * distinto de "aplicar", la propuesta no llega a la IA.
 */
export function revisarAntesDeIA(p: Propuesta, objetivo: Objetivo | null): Decision {
  const sensible = detectarSensible(`${p.titulo}\n${p.contenido}`);
  if (sensible) return { accion: 'rechazar', motivo: `Trae ${sensible}; el cerebro no guarda datos sensibles.` };
  if (!p.contenido.trim()) return { accion: 'rechazar', motivo: 'Está vacía.' };
  if (!p.es_del_dueno && !(p.fuente || '').trim()) return { accion: 'requiere_decision', motivo: 'No dice de dónde salió; sin fuente no se aplica sola.' };
  const destinoPrecios = claveTitulo(objetivo?.title || p.titulo) === claveTitulo(NOTA_PRECIOS) || (objetivo?.seccion || p.seccion) === NOTA_PRECIOS;
  if (!destinoPrecios && mencionaPrecio(p.contenido)) {
    return { accion: 'requiere_decision', motivo: 'Trae un precio y los precios viven solo en la nota "Productos y precios".' };
  }
  return { accion: 'aplicar' };
}

/**
 * Regla 5: gana lo más reciente del dueño. Recibe lo que dijo la IA y lo
 * ajusta: una contradicción con algo que el dueño escribió después de la
 * propuesta se descarta; si la propuesta es del dueño, se aplica.
 */
export function resolverContradiccion(p: Propuesta, objetivo: Objetivo | null, ia: Decision): Decision {
  if (ia.accion !== 'requiere_decision') return ia;
  if (p.es_del_dueno) return { accion: 'aplicar' };
  if (objetivo?.editada_por_dueno_at && p.created_at && objetivo.editada_por_dueno_at > p.created_at) {
    return { accion: 'rechazar', motivo: `Contradice lo que el dueño escribió después (${objetivo.editada_por_dueno_at.slice(0, 10)}); gana lo del dueño.` };
  }
  return ia;
}

// ---------------------------------------------------------------- IA

export interface RespuestaIA {
  accion: 'aplicar' | 'contradiccion' | 'descartar';
  titulo: string;
  seccion: Seccion;
  contenido: string;
  motivo: string;
}

/** Lee la respuesta del modelo con tolerancia (bloque ```json, texto extra). */
export function leerRespuestaIA(raw: string, respaldo: { titulo: string; seccion: Seccion; contenido: string }): RespuestaIA | null {
  if (!raw) return null;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let obj: any;
  try { obj = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  const accion = obj?.accion;
  if (accion !== 'aplicar' && accion !== 'contradiccion' && accion !== 'descartar') return null;
  const contenido = typeof obj.contenido === 'string' && obj.contenido.trim() ? obj.contenido.trim() : respaldo.contenido;
  return {
    accion,
    titulo: typeof obj.titulo === 'string' && obj.titulo.trim() ? obj.titulo.trim().slice(0, 160) : respaldo.titulo,
    seccion: esSeccion(obj.seccion) ? obj.seccion : respaldo.seccion,
    contenido: contenido.slice(0, 20000),
    motivo: typeof obj.motivo === 'string' ? obj.motivo.trim().slice(0, 400) : '',
  };
}

export function promptRevision(args: { propuesta: Propuesta; objetivo: Objetivo | null; titulosExistentes: string[]; hoy: string }): string {
  const { propuesta, objetivo, titulosExistentes, hoy } = args;
  return [
    `Hoy es ${hoy}. Eres quien revisa de noche la Bandeja del cerebro de un negocio en Ferova One.`,
    'Reglas del cerebro: una nota = un tema; se enlaza con [[Título]] a otras notas que existan; cada nota dice su fuente y su fecha;',
    'los precios viven solo en la nota "Productos y precios"; no se guarda nada sensible; gana lo más reciente del dueño.',
    `Secciones válidas: ${SECCIONES.join(', ')}.`,
    '',
    objetivo
      ? `NOTA ACTUAL "${objetivo.title}" (sección ${objetivo.seccion || 'sin sección'}):\n${objetivo.content.slice(0, 6000)}`
      : 'No hay nota actual sobre este tema: si aplicas, se crea una nueva.',
    '',
    `PROPUESTA "${propuesta.titulo}" (fuente: ${propuesta.fuente || 'sin fuente'}):\n${propuesta.contenido.slice(0, 6000)}`,
    '',
    `Notas que existen y se pueden enlazar: ${titulosExistentes.slice(0, 80).join(' | ') || 'ninguna'}.`,
    '',
    'Decide UNA acción:',
    '- "aplicar": la propuesta agrega o corrige algo sin contradecir la nota. Devuelve el contenido COMPLETO de la nota ya integrada,',
    '  sin perder nada de la nota actual que siga vigente, con enlaces [[ ]] solo a títulos de la lista, y al final una línea',
    `  "Fuente: <fuente> · ${hoy}".`,
    '- "contradiccion": la propuesta dice lo contrario de la nota actual. No cambies nada; explica la diferencia en motivo.',
    '- "descartar": es conocimiento general, repetido o no es del negocio.',
    'Responde SOLO un JSON: {"accion":"aplicar|contradiccion|descartar","titulo":"...","seccion":"...","contenido":"...","motivo":"..."}',
  ].join('\n');
}

// ---------------------------------------------------------------- planes

export interface CapacidadCerebro {
  /** La IA revisa la Bandeja cada noche (y el botón "Revisar ahora"). */
  revisionNocturna: boolean;
  /** Historial de versiones con deshacer. */
  historial: boolean;
  /** Se actualiza desde todos los módulos (precios, ventas, proyectos, planner, equipo). */
  todosLosModulos: boolean;
}

/**
 * Reparto aprobado el 18-dic-2026: Gratis = notas a mano (la Bandeja se revisa
 * a mano); Medio = + revisión nocturna; Pro = + historial con deshacer y
 * actualización desde todos los módulos. El equipo interno tiene todo.
 */
export function capacidadCerebro(plan: string | null | undefined, isTeam = false): CapacidadCerebro {
  if (isTeam) return { revisionNocturna: true, historial: true, todosLosModulos: true };
  switch (plan) {
    case 'medio':
    case 'basico':
    case 'intermedio':
      return { revisionNocturna: true, historial: false, todosLosModulos: false };
    case 'pro':
    case 'full':
    case 'legacy':
    case 'completo':
    case 'custom':
      return { revisionNocturna: true, historial: true, todosLosModulos: true };
    default:
      return { revisionNocturna: false, historial: false, todosLosModulos: false };
  }
}

/** Resumen corto de una revisión ("3 aplicadas, 1 por decidir"). */
export function resumenRevision(c: { aplicadas: number; requiere_decision: number; rechazadas: number }): string {
  const partes: string[] = [];
  if (c.aplicadas) partes.push(`${c.aplicadas} ${c.aplicadas === 1 ? 'aplicada' : 'aplicadas'}`);
  if (c.requiere_decision) partes.push(`${c.requiere_decision} por decidir`);
  if (c.rechazadas) partes.push(`${c.rechazadas} ${c.rechazadas === 1 ? 'descartada' : 'descartadas'}`);
  return partes.length ? partes.join(', ') : 'Sin cambios';
}
