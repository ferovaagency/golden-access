/**
 * Parámetros legales de Colombia que cambian cada 1 de enero: UVT, salario
 * mínimo (SMMLV) y auxilio de transporte.
 *
 * La fuente de verdad es la tabla `tax_rules`. En la base, la función
 * `aplicar_parametros_legales` y el job de pg_cron `parametros-legales-anuales`
 * pasan los valores nuevos a la configuración de cada negocio a las 00:01 hora
 * de Colombia del 1 de enero (migración 20261219150000).
 * Esta tabla es el respaldo del navegador: la usa la app para sembrar la
 * configuración de un negocio nuevo y para mostrar el valor oficial del año.
 * Si un valor cambia en la base, también hay que cambiarlo aquí.
 */
export interface ParametrosLegalesAnio {
  anio: number;
  uvt: number;
  smmlv: number;
  auxilioTransporte: number;
  /** true mientras falte el acto oficial (resolución DIAN o decreto del salario). */
  provisional: boolean;
  fuente: string;
}

const PARAMETROS: Record<number, ParametrosLegalesAnio> = {
  2026: {
    anio: 2026,
    uvt: 52374,
    smmlv: 1750905,
    auxilioTransporte: 249095,
    provisional: false,
    fuente: 'UVT: resolución DIAN para el año gravable 2026 · SMMLV y auxilio: decreto del Gobierno para 2026',
  },
  2027: {
    anio: 2027,
    uvt: 55673,
    smmlv: 1927746,
    auxilioTransporte: 294254,
    provisional: true,
    fuente: 'UVT: proyecto de resolución DIAN del 25-nov-2026 · SMMLV y auxilio: acuerdo de concertación del 15-dic-2026 (decreto pendiente)',
  },
};

/** Colombia no tiene horario de verano: siempre UTC-5. */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;
/** Los valores nuevos entran a las 00:01, no a las 00:00. */
const MINUTO_DE_GRACIA_MS = 60 * 1000;

/** Año cuyos parámetros legales rigen en este momento (hora de Colombia, desde las 00:01 del 1 de enero). */
export function anioParametrosVigente(ahora: Date = new Date()): number {
  return new Date(ahora.getTime() - BOGOTA_OFFSET_MS - MINUTO_DE_GRACIA_MS).getUTCFullYear();
}

/** Parámetros del año vigente; si aún no hay valores cargados para ese año, los del último año conocido. */
export function parametrosLegalesVigentes(ahora: Date = new Date()): ParametrosLegalesAnio {
  const anio = anioParametrosVigente(ahora);
  if (PARAMETROS[anio]) return PARAMETROS[anio];
  const conocidos = Object.keys(PARAMETROS).map(Number).filter((a) => a <= anio).sort((a, b) => b - a);
  return PARAMETROS[conocidos[0] ?? Math.min(...Object.keys(PARAMETROS).map(Number))];
}

export function parametrosLegalesDe(anio: number): ParametrosLegalesAnio | null {
  return PARAMETROS[anio] ?? null;
}
