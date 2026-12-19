import { supabase } from './supabase';
import { assertWithinLimit } from './planGate';
import { parametrosLegalesVigentes } from './parametrosLegales';
import {
  AppData,
  Config,
  Cliente,
  Servicio,
  Herramienta,
  OtroGasto,
  PagoEgreso,
  Venta,
  Hora,
  AbonoLog,
} from '../types';

/**
 * FINANCE SERVICE - Supabase como fuente de verdad
 *
 * Reemplaza a sheetsService.ts como almacenamiento primario. Cada tabla vive
 * en Supabase con RLS por user_id (una fila por agencia/cliente de Ferova OS).
 * Google Sheets pasa a ser un respaldo opcional manual (ver backupAppDataToSheets
 * en sheetsService.ts), no la base de datos activa.
 */

// UVT y salario mínimo del año vigente (cambian solos a las 00:01 del 1 de enero,
// hora de Colombia). Es una función para que una pestaña abierta en el cambio de
// año siembre los valores nuevos.
const DEFAULT_CONFIG = (): Config => ({
  trm: 4000,
  uvt: parametrosLegalesVigentes().uvt,
  smmlv: parametrosLegalesVigentes().smmlv,
  tope_no_declarante_uvt: 1400,
  tope_no_paga_renta_uvt: 1090,
  tope_responsable_iva_uvt: 3500,
  retencion_servicio_min_uvt: 4,
  tarifa_ret_declarante: 0.04,
  tarifa_ret_no_declarante: 0.06,
  tarifa_salud: 0.125,
  tarifa_pension: 0.16,
  ibc_porcentaje: 0.40,
  tarifa_iva: 0.19,
  salario_propuesto: 4000000,
  horas_objetivo_mes: 160,
  meta_ventas_mensual: 12000000,
  margen_minimo: 0.30,
  umbral_perdida_horas: 0.75,
});

function throwIfError<T>(label: string, res: { data: T; error: any }): T {
  if (res.error) throw new Error(`[financeService] ${label}: ${res.error.message}`);
  return res.data;
}

async function loadConfig(userId: string): Promise<Config> {
  const res = await supabase.from('finance_config').select('*').eq('user_id', userId).maybeSingle();
  if (res.error) throw new Error(`[financeService] loadConfig: ${res.error.message}`);
  if (res.data) {
    const { user_id, updated_at, ...config } = res.data as any;
    return { ...DEFAULT_CONFIG(), ...config } as Config;
  }
  // Multiple screens can load finance data at the same time after sign-in.
  // Seed once and let the subsequent read return the canonical row instead
  // of failing when another request won the race to insert it.
  const insertRes = await supabase
    .from('finance_config')
    .upsert({ user_id: userId, ...DEFAULT_CONFIG() }, { onConflict: 'user_id', ignoreDuplicates: true });
  throwIfError('loadConfig (seed)', insertRes as any);

  const createdRes = await supabase.from('finance_config').select('*').eq('user_id', userId).single();
  const created = throwIfError('loadConfig (seed read)', createdRes as any);
  const { user_id, updated_at, ...config } = created as any;
  return { ...DEFAULT_CONFIG(), ...config } as Config;
}

export async function loadFinanceData(userId: string): Promise<AppData> {
  const [
    config,
    clientesRes,
    serviciosRes,
    herramientasRes,
    herrServRes,
    otrosGastosRes,
    pagosEgresosRes,
    ventasRes,
    abonosRes,
    horasRes,
    cxcLigadasRes,
    cxcPagosRes,
  ] = await Promise.all([
    loadConfig(userId),
    supabase.from('finance_clientes').select('*').eq('user_id', userId),
    supabase.from('finance_servicios').select('*').eq('user_id', userId),
    supabase.from('finance_herramientas').select('*').eq('user_id', userId),
    supabase.from('finance_herramienta_servicios').select('*').eq('user_id', userId),
    supabase.from('finance_otros_gastos').select('*').eq('user_id', userId),
    supabase.from('finance_pagos_egresos').select('*').eq('user_id', userId),
    supabase.from('finance_ventas').select('*').eq('user_id', userId),
    supabase.from('finance_abonos').select('*').eq('user_id', userId),
    supabase.from('finance_horas').select('*').eq('user_id', userId),
    // Cobros de cuentas por cobrar ligadas a una venta: son abonos de esa venta
    // aunque se registren desde otra pantalla.
    supabase.from('finance_receivables').select('id, venta_id').eq('user_id', userId).not('venta_id', 'is', null),
    supabase.from('finance_receivable_payments').select('*').eq('user_id', userId),
  ]);

  const clientesRaw = throwIfError('clientes', clientesRes as any) as any[];
  const serviciosRaw = throwIfError('servicios', serviciosRes as any) as any[];
  const herramientasRaw = throwIfError('herramientas', herramientasRes as any) as any[];
  const herrServRaw = throwIfError('herramienta_servicios', herrServRes as any) as any[];
  const otrosGastosRaw = throwIfError('otros_gastos', otrosGastosRes as any) as any[];
  const pagosEgresosRaw = throwIfError('pagos_egresos', pagosEgresosRes as any) as any[];
  const ventasRaw = throwIfError('ventas', ventasRes as any) as any[];
  const abonosRaw = throwIfError('abonos', abonosRes as any) as any[];
  const horasRaw = throwIfError('horas', horasRes as any) as any[];

  // Cobros de cuentas por cobrar que apuntan a una venta. Son abonos de esa
  // venta, pero su fuente única sigue siendo cuentas por cobrar: se muestran
  // aquí para que el saldo de la venta sea real, y `saveVentas` los excluye al
  // reescribir finance_abonos para no duplicarlos ni pisarlos.
  // Un fallo leyéndolos no debe tumbar la carga entera de finanzas.
  const cxcVentaPorId = new Map<string, string>(
    (((cxcLigadasRes as any)?.data ?? []) as Array<{ id: string; venta_id: string | null }>)
      .filter((r) => r.venta_id)
      .map((r) => [r.id, r.venta_id as string]),
  );
  const abonosCxcPorVenta = new Map<string, AbonoLog[]>();
  for (const pago of (((cxcPagosRes as any)?.data ?? []) as Array<{ id: string; receivable_id: string; fecha: string; monto: number | string; notas: string | null }>)) {
    const ventaId = cxcVentaPorId.get(pago.receivable_id);
    if (!ventaId) continue;
    const lista = abonosCxcPorVenta.get(ventaId) ?? [];
    lista.push({
      fecha: pago.fecha,
      monto: Number(pago.monto),
      notas: pago.notas ?? 'Cobro registrado en cuentas por cobrar',
      origen: 'cxc',
      origen_ref: pago.id,
    });
    abonosCxcPorVenta.set(ventaId, lista);
  }

  const clienteNombreMap = new Map(clientesRaw.map((c) => [c.id, c.nombre]));
  const servicioNombreMap = new Map(serviciosRaw.map((s) => [s.id, s.nombre]));

  const clientes: Cliente[] = clientesRaw.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    declarante: c.declarante,
    activo: c.activo,
    fecha_creacion: c.fecha_creacion,
    notas: c.notas ?? undefined,
    marca_info: c.marca_info ?? undefined,
    objetivos: c.objetivos ?? undefined,
    kpis: c.kpis ?? undefined,
    entregables: c.entregables ?? undefined,
    progreso: c.progreso ?? undefined,
    responsable: c.responsable ?? undefined,
  }));

  const servicios: Servicio[] = serviciosRaw.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    tipo: (s.tipo === 'producto' ? 'producto' : 'servicio') as Servicio['tipo'],
    costo_unitario: Number(s.costo_unitario),
    descripcion: s.descripcion ?? undefined,
    costo_entrega_estimado: s.costo_entrega_estimado != null ? Number(s.costo_entrega_estimado) : null,
    margen_objetivo: s.margen_objetivo != null ? Number(s.margen_objetivo) : null,
    precio_habitual: s.precio_habitual != null ? Number(s.precio_habitual) : null,
    precio_habitual_moneda: (s.precio_habitual_moneda as 'COP' | 'USD') || 'COP',
    precio_ofrecido: s.precio_ofrecido != null ? Number(s.precio_ofrecido) : null,
    aplica_iva: Boolean(s.aplica_iva),
  }));

  const herramientas: Herramienta[] = herramientasRaw.map((h) => ({
    id: h.id,
    nombre: h.nombre,
    monto: Number(h.monto),
    moneda: h.moneda,
    tipo_cobro: h.tipo_cobro,
    servicios_ids: herrServRaw
      .filter((hs) => hs.herramienta_id === h.id)
      .map((hs) => hs.servicio_id)
      .join(','),
    notas: h.notas ?? undefined,
  }));

  const otrosGastos: OtroGasto[] = otrosGastosRaw.map((g) => ({
    id: g.id,
    nombre: g.nombre,
    monto: Number(g.monto),
    moneda: g.moneda,
    categoria: g.categoria,
    comprobante_url: g.comprobante_url ?? undefined,
    comprobante_nombre: g.comprobante_nombre ?? undefined,
  }));

  const pagosEgresos: PagoEgreso[] = pagosEgresosRaw.map((p) => ({
    id: p.id,
    fecha: p.fecha,
    concepto: p.concepto,
    categoria: p.categoria,
    monto: Number(p.monto),
    moneda: p.moneda,
    metodo_pago: p.metodo_pago ?? '',
    notas: p.notas ?? undefined,
    iva: p.iva != null ? Number(p.iva) : 0,
    retencion: p.retencion != null ? Number(p.retencion) : 0,
    account_id: p.account_id ?? undefined,
    comprobante_url: p.comprobante_url ?? undefined,
    comprobante_nombre: p.comprobante_nombre ?? undefined,
    origen: (p.origen ?? 'manual') as PagoEgreso['origen'],
    origen_ref: p.origen_ref ?? undefined,
  }));

  const ventas: Venta[] = ventasRaw.map((v) => ({
    id: v.id,
    fecha: v.fecha,
    cliente_id: v.cliente_id,
    cliente_nombre: clienteNombreMap.get(v.cliente_id) || 'Cliente',
    servicio_id: v.servicio_id,
    servicio_nombre: servicioNombreMap.get(v.servicio_id) || 'Servicio',
    cantidad: Number(v.cantidad),
    precio_venta_unitario: Number(v.precio_venta_unitario),
    costo_unitario: Number(v.costo_unitario),
    moneda: v.moneda,
    tipo: v.tipo,
    adelanto: Number(v.adelanto),
    estado_pago: v.estado_pago,
    notas: v.notas ?? undefined,
    pasarela_pago: v.pasarela_pago ?? undefined,
    comision_pasarela_porcentaje: v.comision_pasarela_porcentaje == null ? undefined : Number(v.comision_pasarela_porcentaje),
    comision_pasarela_fija: v.comision_pasarela_fija == null ? undefined : Number(v.comision_pasarela_fija),
    comision_retiro: v.comision_retiro == null ? undefined : Number(v.comision_retiro),
    trm_conversion: v.trm_conversion == null ? undefined : Number(v.trm_conversion),
    iva: v.iva != null ? Number(v.iva) : 0,
    retencion: v.retencion != null ? Number(v.retencion) : 0,
    numero_factura: v.numero_factura ?? undefined,
    account_id: v.account_id ?? undefined,
    abonos: [
      ...abonosRaw
        .filter((a) => a.venta_id === v.id)
        .map((a) => ({
          fecha: a.fecha,
          monto: Number(a.monto),
          tipo_pago: a.tipo_pago ?? undefined,
          notas: a.notas ?? undefined,
        })),
      // Cobros hechos desde cuentas por cobrar: antes la venta seguía viéndose
      // pendiente aunque el cliente ya hubiera pagado en la otra pantalla.
      ...(abonosCxcPorVenta.get(v.id) ?? []),
    ].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')),
  }));

  const horas: Hora[] = horasRaw.map((h) => ({
    id: h.id,
    fecha: h.fecha,
    cliente_id: h.cliente_id ?? '',
    cliente_nombre: h.cliente_id ? (clienteNombreMap.get(h.cliente_id) || 'Cliente') : 'Interno',
    servicio_id: h.servicio_id ?? null,
    servicio_nombre: h.servicio_id ? (servicioNombreMap.get(h.servicio_id) || 'Servicio') : 'Sin servicio',
    horas: Number(h.horas),
    descripcion: h.descripcion || '',
  }));

  return {
    config,
    clientes,
    servicios,
    herramientas,
    otrosGastos,
    ventas,
    horas,
    respaldos: [],
    pagosEgresos,
  };
}

/** Como `overwriteTable`, pero sólo sobre los egresos escritos a mano: los que
 *  generan las deudas y las cuentas por pagar tienen su propio dueño y no se
 *  tocan desde la pantalla de Pagos & Egresos. */
async function overwriteManualPagosEgresos(userId: string, rows: Record<string, any>[]) {
  const client = supabase as any;
  const delRes = await client.from('finance_pagos_egresos').delete().eq('user_id', userId).eq('origen', 'manual');
  if (delRes.error) {
    // Base sin la columna todavía: se cae al comportamiento anterior antes que
    // dejar la pantalla sin poder guardar.
    if (!/origen/i.test(delRes.error.message || '')) {
      throw new Error(`[financeService] overwrite pagos_egresos (delete): ${delRes.error.message}`);
    }
    return overwriteTable('finance_pagos_egresos', userId, rows);
  }
  if (rows.length === 0) return;
  const insRes = await client.from('finance_pagos_egresos').insert(rows.map((r) => ({ ...r, user_id: userId, origen: 'manual' })));
  if (insRes.error) throw new Error(`[financeService] overwrite pagos_egresos (insert): ${insRes.error.message}`);
}

async function overwriteTable(table: string, userId: string, rows: Record<string, any>[]) {
  const client = supabase as any;
  const delRes = await client.from(table).delete().eq('user_id', userId);
  if (delRes.error) throw new Error(`[financeService] overwrite ${table} (delete): ${delRes.error.message}`);
  if (rows.length === 0) return;
  const insRes = await client.from(table).insert(rows.map((r) => ({ ...r, user_id: userId })));
  if (insRes.error) throw new Error(`[financeService] overwrite ${table} (insert): ${insRes.error.message}`);
}

export async function saveImportedFinanceData(userId: string, data: AppData) {
  await saveConfig(userId, data.config);
  await saveClientes(userId, data.clientes);
  await saveServicios(userId, data.servicios);
  await saveHerramientas(userId, data.herramientas);
  await saveOtrosGastos(userId, data.otrosGastos);
  await savePagosEgresos(userId, data.pagosEgresos || []);
  await saveVentas(userId, data.ventas);
  await saveHoras(userId, data.horas);
}

const inicioDeMes = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };

export async function saveClientes(userId: string, list: Cliente[]) {
  // Plan Gratis: 1 proyecto (cliente) activo. Se cuenta sobre la lista que se
  // va a guardar, no sobre la base: es lo que quedará después de escribir.
  await assertWithinLimit('proyectos_activos', 0, list.filter((c) => c.activo).length);
  await overwriteTable('finance_clientes', userId, list.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    declarante: c.declarante,
    activo: c.activo,
    fecha_creacion: c.fecha_creacion,
    notas: c.notas || null,
    marca_info: c.marca_info || null,
    objetivos: c.objetivos || null,
    kpis: c.kpis || null,
    entregables: c.entregables || null,
    progreso: c.progreso ?? null,
    responsable: c.responsable || null,
  })));
}

export async function saveServicios(userId: string, list: Servicio[]) {
  await overwriteTable('finance_servicios', userId, list.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    tipo: s.tipo === 'producto' ? 'producto' : 'servicio',
    costo_unitario: s.costo_unitario,
    descripcion: s.descripcion || null,
    // Preservamos precios históricos y ofrecidos: solo se sobrescriben si el
    // usuario los editó explícitamente en el formulario.
    costo_entrega_estimado: s.costo_entrega_estimado ?? null,
    margen_objetivo: s.margen_objetivo ?? null,
    precio_habitual: s.precio_habitual ?? null,
    precio_habitual_moneda: s.precio_habitual_moneda || 'COP',
    precio_ofrecido: s.precio_ofrecido ?? null,
    aplica_iva: Boolean(s.aplica_iva),
  })));
}

export async function saveHerramientas(userId: string, list: Herramienta[]) {
  await overwriteTable('finance_herramientas', userId, list.map((h) => ({
    id: h.id,
    nombre: h.nombre,
    monto: h.monto,
    moneda: h.moneda,
    tipo_cobro: h.tipo_cobro,
    notas: h.notas || null,
  })));

  const junctionRows = list.flatMap((h) =>
    (h.servicios_ids ? h.servicios_ids.split(',').map((s) => s.trim()).filter(Boolean) : []).map((servicioId) => ({
      herramienta_id: h.id,
      servicio_id: servicioId,
    }))
  );
  await overwriteTable('finance_herramienta_servicios', userId, junctionRows);
}

export async function saveOtrosGastos(userId: string, list: OtroGasto[]) {
  await overwriteTable('finance_otros_gastos', userId, list.map((g) => ({
    id: g.id,
    nombre: g.nombre,
    monto: g.monto,
    moneda: g.moneda,
    categoria: g.categoria,
    comprobante_url: g.comprobante_url || null,
    comprobante_nombre: g.comprobante_nombre || null,
  })));
}

export async function savePagosEgresos(userId: string, list: PagoEgreso[]) {
  // Plan Gratis: 20 movimientos al mes entre ventas y egresos.
  {
    const mes = inicioDeMes();
    const egresosMes = list.filter((p) => (p.fecha || '') >= mes).length;
    const { count: ventasMes } = await (supabase as any).from('finance_ventas').select('id', { count: 'exact', head: true }).gte('fecha', mes);
    await assertWithinLimit('movimientos_mes', 0, egresosMes + (ventasMes || 0));
  }
  // Sólo se reescribe lo escrito a mano en esta pantalla. Los egresos que
  // genera pagar una deuda o una cuenta por pagar (`origen` distinto de
  // `manual`) se quedan: esta pantalla los muestra pero no los gobierna, y el
  // borrar-todo-e-insertar de abajo los habría hecho desaparecer en cuanto
  // alguien editara cualquier otro gasto.
  const manuales = list.filter((p) => (p.origen ?? 'manual') === 'manual');
  await overwriteManualPagosEgresos(userId, manuales.map((p) => ({
    id: p.id,
    fecha: p.fecha,
    concepto: p.concepto,
    categoria: p.categoria,
    monto: p.monto,
    moneda: p.moneda,
    metodo_pago: p.metodo_pago || null,
    notas: p.notas || null,
    iva: p.iva ?? 0,
    retencion: p.retencion ?? 0,
    account_id: p.account_id || null,
    comprobante_url: p.comprobante_url || null,
    comprobante_nombre: p.comprobante_nombre || null,
  })));
}

export async function saveVentas(userId: string, list: Venta[]) {
  // Plan Gratis: 20 movimientos al mes entre ventas y egresos.
  {
    const mes = inicioDeMes();
    const ventasMes = list.filter((v) => (v.fecha || '') >= mes).length;
    const { count: egresosMes } = await (supabase as any).from('finance_pagos_egresos').select('id', { count: 'exact', head: true }).gte('fecha', mes);
    await assertWithinLimit('movimientos_mes', 0, ventasMes + (egresosMes || 0));
  }
  const rows = list.map((v) => ({
    id: v.id,
    fecha: v.fecha,
    cliente_id: v.cliente_id,
    servicio_id: v.servicio_id,
    cantidad: v.cantidad,
    precio_venta_unitario: v.precio_venta_unitario,
    costo_unitario: v.costo_unitario,
    moneda: v.moneda,
    tipo: v.tipo,
    adelanto: v.adelanto,
    estado_pago: v.estado_pago,
    notas: v.notas || null,
    iva: v.iva ?? 0,
    retencion: v.retencion ?? 0,
    numero_factura: v.numero_factura || null,
    account_id: v.account_id || null,
    pasarela_pago: v.pasarela_pago || null,
    comision_pasarela_porcentaje: v.comision_pasarela_porcentaje ?? 0,
    comision_pasarela_fija: v.comision_pasarela_fija ?? 0,
    comision_retiro: v.comision_retiro ?? 0,
    trm_conversion: v.trm_conversion ?? null,
  }));

  // Upsert primero y elimina lo que sobra después. Así un despliegue donde la
  // migración de pasarelas aún no terminó nunca borra el libro antes de fallar.
  const financeClient = supabase as any;
  if (rows.length > 0) {
    let upsert = await financeClient.from('finance_ventas').upsert(rows.map((row) => ({ ...row, user_id: userId })), { onConflict: 'user_id,id' });
    if (upsert.error && /pasarela_pago|comision_pasarela|comision_retiro|trm_conversion|numero_factura/i.test(upsert.error.message || '')) {
      // Mismo criterio que con las pasarelas: si la base todavía no tiene la
      // columna, se guarda sin ella antes que perder la venta entera.
      const legacyRows = rows.map(({ pasarela_pago: _gateway, comision_pasarela_porcentaje: _percentage, comision_pasarela_fija: _fixed, comision_retiro: _withdrawal, trm_conversion: _fx, numero_factura: _invoice, ...row }) => ({ ...row, user_id: userId }));
      upsert = await financeClient.from('finance_ventas').upsert(legacyRows, { onConflict: 'user_id,id' });
    }
    if (upsert.error) throw new Error(`[financeService] saveVentas: ${upsert.error.message}`);
  }
  const current = await financeClient.from('finance_ventas').select('id').eq('user_id', userId);
  if (current.error) throw new Error(`[financeService] saveVentas list: ${current.error.message}`);
  const desiredIds = new Set(list.map((sale) => sale.id));
  const removedIds = (current.data || []).map((row: { id: string }) => row.id).filter((id: string) => !desiredIds.has(id));
  if (removedIds.length > 0) {
    const deleted = await financeClient.from('finance_ventas').delete().eq('user_id', userId).in('id', removedIds);
    if (deleted.error) throw new Error(`[financeService] saveVentas delete: ${deleted.error.message}`);
  }

  // Los abonos que vienen de cuentas por cobrar NO se reescriben aquí: su
  // fuente única es `finance_receivable_payments`. Copiarlos duplicaría el
  // cobro, y el borrar-todo-e-insertar de abajo los perdería al editar la venta.
  const abonoRows = list.flatMap((v) =>
    (v.abonos || []).filter((a) => a.origen !== 'cxc').map((a) => ({
      venta_id: v.id,
      fecha: a.fecha,
      monto: a.monto,
      tipo_pago: a.tipo_pago || null,
      notas: a.notas || null,
    }))
  );
  await overwriteTable('finance_abonos', userId, abonoRows);
}

export async function saveHoras(userId: string, list: Hora[]) {
  await overwriteTable('finance_horas', userId, list.map((h) => ({
    id: h.id,
    fecha: h.fecha,
    cliente_id: h.cliente_id,
    servicio_id: h.servicio_id || null,
    horas: h.horas,
    descripcion: h.descripcion || null,
  })));
}

export async function saveConfig(userId: string, config: Config) {
  const res = await supabase.from('finance_config').upsert({ user_id: userId, ...config, updated_at: new Date().toISOString() });
  if (res.error) throw new Error(`[financeService] saveConfig: ${res.error.message}`);
}

export interface OfficialTrm {
  trm: number;
  source: string;
  vigente_desde: string | null;
}

// Trae la TRM oficial (datos.gov.co, con fallback a currency-api) para precargar el
// campo del formulario -- el usuario sigue confirmando manualmente con "Actualizar
// Parámetros", nunca se sobreescribe solo.
export async function fetchOfficialTrm(): Promise<OfficialTrm> {
  const { data, error } = await supabase.functions.invoke('trm-fetch', { body: {} });
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.message || 'No se pudo obtener la TRM oficial.');
  return { trm: data.trm, source: data.source, vigente_desde: data.vigente_desde ?? null };
}

// ============================================================
// Puente CRM -> Finanzas: cuando una oportunidad se marca "ganado",
// creamos (o reutilizamos) el cliente y, si hay servicio + valor, la venta.
// Inserta directo en finance_clientes/finance_ventas para no depender de que
// el módulo de Finanzas esté cargado en memoria. Idempotente por nombre.
// ============================================================
export interface OportunidadGanada {
  nombre_contacto: string;
  empresa: string | null;
  servicio_id: string | null;
  valor_estimado: number | null;
  moneda: 'COP' | 'USD' | null;
  telefono?: string | null;
  email?: string | null;
  notas?: string | null;
}

export interface PuenteGanadoResultado {
  clienteId: string;
  clienteNombre: string;
  clienteReutilizado: boolean;
  ventaCreada: boolean;
}

function nuevoId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* noop */ }
  return `id_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e9).toString(36)}`;
}

export async function crearClienteYVentaDesdeOportunidad(userId: string, o: OportunidadGanada): Promise<PuenteGanadoResultado> {
  const finance = supabase as any;
  const nombreCliente = (o.empresa?.trim() || o.nombre_contacto?.trim() || 'Cliente sin nombre');
  const tipo: 'Nacional' | 'Internacional' = o.moneda === 'USD' ? 'Internacional' : 'Nacional';

  // Reutilizar cliente existente (mismo nombre, sin distinguir mayúsculas) para no duplicar.
  const existing = await finance.from('finance_clientes')
    .select('id').eq('user_id', userId).ilike('nombre', nombreCliente).limit(1).maybeSingle();
  if (existing.error) throw new Error(`[financeService] puente ganado (buscar cliente): ${existing.error.message}`);

  let clienteId: string = existing.data?.id;
  const clienteReutilizado = Boolean(clienteId);

  if (!clienteReutilizado) {
    clienteId = nuevoId();
    const contactoNotas = [
      o.telefono ? `Tel: ${o.telefono}` : null,
      o.email ? `Email: ${o.email}` : null,
      o.notas || null,
      'Creado desde el CRM al ganar la oportunidad.',
    ].filter(Boolean).join(' · ');
    const insC = await finance.from('finance_clientes').insert({
      id: clienteId,
      user_id: userId,
      nombre: nombreCliente,
      tipo,
      declarante: false,
      activo: true,
      fecha_creacion: new Date().toISOString().slice(0, 10),
      notas: contactoNotas || null,
    });
    if (insC.error) throw new Error(`[financeService] puente ganado (crear cliente): ${insC.error.message}`);
  }

  let ventaCreada = false;
  if (o.servicio_id && o.valor_estimado != null) {
    const srv = await finance.from('finance_servicios')
      .select('costo_unitario').eq('user_id', userId).eq('id', o.servicio_id).maybeSingle();
    const insV = await finance.from('finance_ventas').insert({
      id: nuevoId(),
      user_id: userId,
      fecha: new Date().toISOString().slice(0, 10),
      cliente_id: clienteId,
      servicio_id: o.servicio_id,
      cantidad: 1,
      precio_venta_unitario: o.valor_estimado,
      costo_unitario: Number(srv.data?.costo_unitario ?? 0),
      moneda: o.moneda || 'COP',
      tipo,
      adelanto: 0,
      estado_pago: 'Pendiente',
      notas: 'Creada automáticamente al ganar la oportunidad en el CRM.',
      comision_pasarela_porcentaje: 0,
      comision_pasarela_fija: 0,
      comision_retiro: 0,
    });
    if (insV.error) throw new Error(`[financeService] puente ganado (crear venta): ${insV.error.message}`);
    ventaCreada = true;
  }

  return { clienteId, clienteNombre: nombreCliente, clienteReutilizado, ventaCreada };
}
