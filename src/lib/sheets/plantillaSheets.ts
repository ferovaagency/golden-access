/**
 * Lee la plantilla de carga inicial (pestañas "Clientes" y "Productos y
 * servicios") desde un Google Sheet compartido con "cualquier persona con el
 * enlace". No necesita conectar Google: la edge function sheets-import baja
 * cada pestaña como CSV público.
 *
 * Ojo con el CSV público de Google (gviz): si la pestaña pedida NO existe,
 * devuelve la PRIMERA pestaña de la hoja en vez de un error. Por eso cada
 * pestaña se acepta sólo si sus encabezados son los de esa pestaña; si no, se
 * avisa y se salta, en vez de cargar clientes como si fueran productos.
 */

export const PESTANA_CLIENTES = 'Clientes';
export const PESTANA_SERVICIOS = 'Productos y servicios';

const normal = (v: unknown) =>
  String(v ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

function aCsv(filas: unknown[][]): string {
  return filas
    .map((fila) =>
      fila
        .map((celda) => {
          const s = String(celda ?? '');
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\n');
}

export function esPestanaClientes(filas: unknown[][]): boolean {
  const h = (filas[0] || []).map(normal);
  return h.includes('nombre') && !h.includes('costounitario') && (h.includes('tipo') || h.includes('declarante'));
}

export function esPestanaServicios(filas: unknown[][]): boolean {
  const h = (filas[0] || []).map(normal);
  return h.includes('nombre') && h.includes('costounitario');
}

/** Puro, para poder probarlo: decide qué pestañas sirven y las pasa a CSV. */
export function plantillaDesdeValores(values: Record<string, unknown[][]>): { clientesCsv: string | null; serviciosCsv: string | null; avisos: string[] } {
  const avisos: string[] = [];
  const cli = values[PESTANA_CLIENTES] || [];
  const srv = values[PESTANA_SERVICIOS] || [];
  let clientesCsv: string | null = null;
  let serviciosCsv: string | null = null;
  if (cli.length > 1 && esPestanaClientes(cli)) clientesCsv = aCsv(cli);
  else avisos.push(`No encontré la pestaña "${PESTANA_CLIENTES}" con sus encabezados (nombre, tipo, declarante…).`);
  if (srv.length > 1 && esPestanaServicios(srv)) serviciosCsv = aCsv(srv);
  else avisos.push(`No encontré la pestaña "${PESTANA_SERVICIOS}" con sus encabezados (nombre, costo_unitario…).`);
  return { clientesCsv, serviciosCsv, avisos };
}

export async function leerPlantillaDesdeGoogleSheets(url: string) {
  const limpio = (url || '').trim();
  if (!/\/spreadsheets\/d\/[a-zA-Z0-9-_]+/.test(limpio)) {
    throw new Error('Pega el enlace completo de la hoja: https://docs.google.com/spreadsheets/d/…');
  }
  const { supabase } = await import('../../integrations/supabase/client');
  const { data, error } = await supabase.functions.invoke('sheets-import', {
    body: { url: limpio, tabs: [PESTANA_CLIENTES, PESTANA_SERVICIOS] },
  });
  if (error) {
    const ctx = (error as { context?: { text?: () => Promise<string> } }).context;
    const detalle = ctx?.text ? await ctx.text().catch(() => null) : null;
    let mensaje = detalle;
    try { mensaje = detalle ? JSON.parse(detalle).message || detalle : null; } catch { /* texto plano */ }
    throw new Error(mensaje || error.message || 'No se pudo leer la hoja.');
  }
  if (!data?.ok) throw new Error(data?.message || 'No se pudo leer la hoja.');
  return plantillaDesdeValores(data.values as Record<string, unknown[][]>);
}
