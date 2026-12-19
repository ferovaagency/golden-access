/**
 * Parámetros legales por país (jurisdicción nacional / federal).
 *
 * La configuración del negocio (finance_config) tiene campos pensados para
 * Colombia: UVT, SMMLV, topes en UVT, retenciones, salud, pensión, IBC e IVA.
 * Cuando el negocio elige otro país, esos campos se llenan con el equivalente
 * de ese país, nunca con los de Colombia. Lo que no tenemos va en 0 y la app
 * pide verificarlo.
 *
 * Valores consultados el 19-dic-2026 en fuentes públicas secundarias. Todos los
 * países distintos de Colombia se muestran como "por verificar". Las jurisdicciones
 * internas (estados de EE. UU., comunidades de España, provincias) pueden tener
 * valores distintos: aquí está el nivel nacional o federal.
 *
 * Los valores de 2027 que ya se conocen también están en la tabla tax_rules de
 * la base; el job `parametros-legales-anuales` los aplica a las 00:01 hora de
 * Colombia del 1 de enero (ver migración 20261219150000).
 */
import type { Config } from '../types';
import { anioParametrosVigente, parametrosLegalesVigentes } from './parametrosLegales';

/** Campos de Config que dependen de la ley del país (los demás son metas del negocio). */
export const CAMPOS_LEGALES = [
  'uvt',
  'smmlv',
  'tope_no_declarante_uvt',
  'tope_no_paga_renta_uvt',
  'tope_responsable_iva_uvt',
  'retencion_servicio_min_uvt',
  'tarifa_ret_declarante',
  'tarifa_ret_no_declarante',
  'tarifa_salud',
  'tarifa_pension',
  'ibc_porcentaje',
  'tarifa_iva',
] as const;
export type CampoLegal = (typeof CAMPOS_LEGALES)[number];
export type ValoresLegales = Record<CampoLegal, number>;

export interface EtiquetasPais {
  /** Unidad de referencia tributaria (UVT en Colombia). */
  unidad: [es: string, en: string];
  salarioMinimo: [es: string, en: string];
  impuestoConsumo: [es: string, en: string];
  retencion: [es: string, en: string];
}

export interface PaisFiscal {
  codigo: string;
  nombre: [es: string, en: string];
  moneda: string;
  jurisdiccion: [es: string, en: string];
  etiquetas: EtiquetasPais;
  /** Valores por año. Un año sin entrada usa el último año conocido. */
  anios: Record<number, { valores: Partial<ValoresLegales>; fuente: string; provisional?: boolean }>;
}

const CERO: ValoresLegales = {
  uvt: 0,
  smmlv: 0,
  tope_no_declarante_uvt: 0,
  tope_no_paga_renta_uvt: 0,
  tope_responsable_iva_uvt: 0,
  retencion_servicio_min_uvt: 0,
  tarifa_ret_declarante: 0,
  tarifa_ret_no_declarante: 0,
  tarifa_salud: 0,
  tarifa_pension: 0,
  ibc_porcentaje: 0,
  tarifa_iva: 0,
};

/** Tarifas y topes colombianos que no cambian con el año (los años los da parametrosLegales). */
const COLOMBIA_FIJOS: Omit<ValoresLegales, 'uvt' | 'smmlv'> = {
  tope_no_declarante_uvt: 1400,
  tope_no_paga_renta_uvt: 1090,
  tope_responsable_iva_uvt: 3500,
  retencion_servicio_min_uvt: 4,
  tarifa_ret_declarante: 0.04,
  tarifa_ret_no_declarante: 0.06,
  tarifa_salud: 0.125,
  tarifa_pension: 0.16,
  ibc_porcentaje: 0.4,
  tarifa_iva: 0.19,
};

const ETIQUETA_SALARIO: [string, string] = ['Salario mínimo mensual', 'Monthly minimum wage'];
const ETIQUETA_IVA: [string, string] = ['IVA', 'VAT'];

export const PAISES_FISCALES: PaisFiscal[] = [
  {
    codigo: 'CO',
    nombre: ['Colombia', 'Colombia'],
    moneda: 'COP',
    jurisdiccion: ['Nacional (DIAN)', 'National (DIAN)'],
    etiquetas: {
      unidad: ['Unidad de Valor Tributario (UVT)', 'Tax value unit (UVT)'],
      salarioMinimo: ['Salario mínimo (SMMLV)', 'Minimum monthly wage (SMMLV)'],
      impuestoConsumo: ['IVA', 'VAT (IVA)'],
      retencion: ['Retención en la fuente por servicios', 'Withholding tax on services (retención en la fuente)'],
    },
    anios: {}, // Colombia sale de parametrosLegales.ts + COLOMBIA_FIJOS.
  },
  {
    codigo: 'MX',
    nombre: ['México', 'Mexico'],
    moneda: 'MXN',
    jurisdiccion: ['Federal (SAT) · zona general', 'Federal (SAT) · general zone'],
    etiquetas: {
      unidad: ['Unidad de Medida y Actualización (UMA) diaria', 'Daily UMA (Unidad de Medida y Actualización)'],
      salarioMinimo: ETIQUETA_SALARIO,
      impuestoConsumo: ETIQUETA_IVA,
      retencion: ['Retención de ISR por honorarios', 'Income tax (ISR) withholding on fees'],
    },
    anios: {
      // UMA 117.31 vigente del 1-feb-2026 al 31-ene-2027. Salario mínimo general
      // 315.04 diarios en 2026 y 348.12 en 2027 (CONASAMI, 7-dic-2026); mensual = diario × 365 / 12.
      2026: { valores: { uvt: 117.31, smmlv: 9582.47, tarifa_iva: 0.16 }, fuente: 'INEGI (UMA) · CONASAMI (salario mínimo) · LIVA (IVA 16 %)' },
      2027: { valores: { uvt: 117.31, smmlv: 10588.65, tarifa_iva: 0.16 }, fuente: 'CONASAMI 7-dic-2026 (salario mínimo 2027). UMA 2027 sin publicar: el INEGI la publica en enero y rige desde el 1-feb', provisional: true },
    },
  },
  {
    codigo: 'AR',
    nombre: ['Argentina', 'Argentina'],
    moneda: 'ARS',
    jurisdiccion: ['Nacional (ARCA)', 'National (ARCA)'],
    etiquetas: {
      unidad: ['Unidad de referencia tributaria (no aplica)', 'Tax reference unit (not applicable)'],
      salarioMinimo: ['Salario mínimo, vital y móvil', 'Minimum living wage (SMVM)'],
      impuestoConsumo: ETIQUETA_IVA,
      retencion: ['Retención de ganancias por servicios', 'Income tax withholding on services'],
    },
    anios: {
      // SMVM por tramos mensuales (Resolución 4/2026): dic-2026 $406.400, ene-2027 $414.200,
      // feb $422.000, mar $429.600, abr $437.000. Aquí va el primer valor de cada año.
      2026: { valores: { smmlv: 406400, tarifa_iva: 0.21 }, fuente: 'Consejo del Salario, Resolución 4/2026 (valor de diciembre) · IVA general 21 %' },
      2027: { valores: { smmlv: 414200, tarifa_iva: 0.21 }, fuente: 'Resolución 4/2026: $414.200 en enero de 2027; sube cada mes hasta abril', provisional: true },
    },
  },
  {
    codigo: 'ES',
    nombre: ['España', 'Spain'],
    moneda: 'EUR',
    jurisdiccion: ['Estatal (AEAT) · península y Baleares', 'National (AEAT) · mainland and Balearic Islands'],
    etiquetas: {
      unidad: ['IPREM mensual', 'Monthly IPREM'],
      salarioMinimo: ['SMI mensual (14 pagas prorrateadas en 12)', 'Monthly minimum wage (SMI, 14 payments spread over 12)'],
      impuestoConsumo: ETIQUETA_IVA,
      retencion: ['Retención de IRPF en facturas profesionales', 'Personal income tax (IRPF) withholding on professional invoices'],
    },
    anios: {
      // SMI 2026: 1.221 € × 14 pagas (RD 126/2026) = 1.424,50 € al mes en 12. IPREM 2026: 600 €/mes.
      // Retención general de profesionales: 15 % (7 % los primeros años de actividad).
      2026: { valores: { uvt: 600, smmlv: 1424.5, tarifa_iva: 0.21, tarifa_ret_declarante: 0.15, tarifa_ret_no_declarante: 0.15 }, fuente: 'RD 126/2026 (SMI) · IPREM 2026 · LIVA (21 %) · IRPF (15 %)' },
    },
  },
  {
    codigo: 'US',
    nombre: ['Estados Unidos', 'United States'],
    moneda: 'USD',
    jurisdiccion: ['Federal (IRS) · sin impuesto estatal', 'Federal (IRS) · no state tax'],
    etiquetas: {
      unidad: ['Unidad de referencia tributaria (no aplica)', 'Tax reference unit (not applicable)'],
      salarioMinimo: ['Salario mínimo federal mensual', 'Federal monthly minimum wage'],
      impuestoConsumo: ['Impuesto a las ventas (lo fija cada estado)', 'Sales tax (set by each state)'],
      retencion: ['Retención', 'Withholding'],
    },
    anios: {
      // Salario mínimo federal USD 7,25/h × 2.080 h / 12. Self-employment tax: 12,4 % Social
      // Security (pensión) + 2,9 % Medicare (salud) sobre el 92,35 % de la ganancia neta.
      2026: { valores: { smmlv: 1256.67, tarifa_salud: 0.029, tarifa_pension: 0.124, ibc_porcentaje: 0.9235 }, fuente: 'FLSA (USD 7,25/h) · IRS Schedule SE (15,3 % sobre el 92,35 %)' },
    },
  },
  {
    codigo: 'PE',
    nombre: ['Perú', 'Peru'],
    moneda: 'PEN',
    jurisdiccion: ['Nacional (SUNAT)', 'National (SUNAT)'],
    etiquetas: {
      unidad: ['Unidad Impositiva Tributaria (UIT)', 'Tax unit (UIT)'],
      salarioMinimo: ['Remuneración mínima vital', 'Minimum living wage (RMV)'],
      impuestoConsumo: ['IGV (incluye IPM)', 'General sales tax (IGV, incl. IPM)'],
      retencion: ['Retención de 4.ª categoría', 'Fourth-category income tax withholding'],
    },
    anios: {
      // UIT 2026: S/ 5.500 (DS 301-2025-EF). RMV S/ 1.230 desde oct-2026 (DS 015-2026-TR);
      // un segundo tramo a S/ 1.300 está previsto para el primer semestre de 2027.
      2026: { valores: { uvt: 5500, smmlv: 1230, tarifa_iva: 0.18, tarifa_ret_declarante: 0.08, tarifa_ret_no_declarante: 0.08 }, fuente: 'DS 301-2025-EF (UIT) · DS 015-2026-TR (RMV) · IGV 18 % · retención 4.ª categoría 8 %' },
    },
  },
  {
    codigo: 'CL',
    nombre: ['Chile', 'Chile'],
    moneda: 'CLP',
    jurisdiccion: ['Nacional (SII)', 'National (SII)'],
    etiquetas: {
      unidad: ['Unidad Tributaria Mensual (UTM), cambia cada mes', 'Monthly tax unit (UTM), changes every month'],
      salarioMinimo: ['Ingreso mínimo mensual', 'Monthly minimum income'],
      impuestoConsumo: ETIQUETA_IVA,
      retencion: ['Retención de boletas de honorarios', 'Withholding on fee receipts (boletas de honorarios)'],
    },
    anios: {
      // UTM de diciembre de 2026: $72.802. Ingreso mínimo: $553.553 (Ley 21.830). La
      // retención de boletas de honorarios sube por ley: 15,25 % en 2026 y 16 % en 2027.
      2026: { valores: { uvt: 72802, smmlv: 553553, tarifa_iva: 0.19, tarifa_ret_declarante: 0.1525, tarifa_ret_no_declarante: 0.1525 }, fuente: 'SII (UTM dic-2026) · Ley 21.830 (ingreso mínimo) · IVA 19 % · retención honorarios 15,25 %' },
      2027: { valores: { uvt: 72802, smmlv: 553553, tarifa_iva: 0.19, tarifa_ret_declarante: 0.16, tarifa_ret_no_declarante: 0.16 }, fuente: 'Retención de honorarios 16 % en 2027. UTM e ingreso mínimo de 2027 aún sin fijar: valores de dic-2026', provisional: true },
    },
  },
  {
    codigo: 'EC',
    nombre: ['Ecuador', 'Ecuador'],
    moneda: 'USD',
    jurisdiccion: ['Nacional (SRI)', 'National (SRI)'],
    etiquetas: {
      unidad: ['Unidad de referencia tributaria (no aplica)', 'Tax reference unit (not applicable)'],
      salarioMinimo: ['Salario básico unificado', 'Unified basic wage (SBU)'],
      impuestoConsumo: ETIQUETA_IVA,
      retencion: ['Retención en la fuente por honorarios', 'Withholding tax on professional fees'],
    },
    anios: {
      2026: { valores: { smmlv: 482, tarifa_iva: 0.15, tarifa_ret_declarante: 0.1, tarifa_ret_no_declarante: 0.1 }, fuente: 'SBU 2026 USD 482 · IVA 15 % · retención honorarios 10 %' },
      2027: { valores: { smmlv: 500, tarifa_iva: 0.15, tarifa_ret_declarante: 0.1, tarifa_ret_no_declarante: 0.1 }, fuente: 'Decreto Ejecutivo 538 del 23-nov-2026: SBU USD 500 desde el 1-ene-2027', provisional: true },
    },
  },
  {
    codigo: 'OTRO',
    nombre: ['Otro país', 'Other country'],
    moneda: '',
    jurisdiccion: ['Sin datos cargados', 'No data loaded'],
    etiquetas: {
      unidad: ['Unidad de referencia tributaria', 'Tax reference unit'],
      salarioMinimo: ETIQUETA_SALARIO,
      impuestoConsumo: ['Impuesto al consumo (IVA o equivalente)', 'Consumption tax (VAT or equivalent)'],
      retencion: ['Retención', 'Withholding'],
    },
    anios: {},
  },
];

export function paisFiscal(codigo: string | null | undefined): PaisFiscal {
  const c = (codigo || 'CO').toUpperCase();
  return PAISES_FISCALES.find((p) => p.codigo === c) ?? PAISES_FISCALES[PAISES_FISCALES.length - 1];
}

export interface ParametrosPais {
  pais: PaisFiscal;
  anio: number;
  valores: ValoresLegales;
  /** Campos que no tenemos para el país: quedan en 0. */
  faltantes: CampoLegal[];
  fuente: string;
  provisional: boolean;
  /** Fuera de Colombia siempre true: la app pide verificar los datos. */
  verificar: boolean;
}

/** Valores legales del país para el año vigente (00:01 hora de Colombia del 1 de enero). Nunca usa datos de Colombia para otro país. */
export function parametrosDelPais(codigo: string | null | undefined, ahora: Date = new Date()): ParametrosPais {
  const pais = paisFiscal(codigo);
  if (pais.codigo === 'CO') {
    const co = parametrosLegalesVigentes(ahora);
    return {
      pais,
      anio: co.anio,
      valores: { ...COLOMBIA_FIJOS, uvt: co.uvt, smmlv: co.smmlv },
      faltantes: [],
      fuente: co.fuente,
      provisional: co.provisional,
      verificar: co.provisional,
    };
  }
  const anioVigente = anioParametrosVigente(ahora);
  const conocidos = Object.keys(pais.anios).map(Number).filter((a) => a <= anioVigente).sort((a, b) => b - a);
  const anio = conocidos[0];
  const entrada = anio != null ? pais.anios[anio] : undefined;
  const valores: ValoresLegales = { ...CERO, ...(entrada?.valores ?? {}) };
  return {
    pais,
    anio: anioVigente,
    valores,
    faltantes: CAMPOS_LEGALES.filter((campo) => !valores[campo]),
    fuente: entrada
      ? anio === anioVigente ? entrada.fuente : `${entrada.fuente} (valores de ${anio}; los de ${anioVigente} aún no están cargados)`
      : 'Sin datos cargados para este país',
    provisional: !entrada || anio !== anioVigente || !!entrada.provisional,
    verificar: true,
  };
}

/** Parte de Config que hay que guardar al cambiar de país. La TRM pasa a 0 fuera de Colombia: es COP por USD. */
export function configLegalDelPais(codigo: string | null | undefined, ahora: Date = new Date()): Partial<Config> {
  const { pais, valores } = parametrosDelPais(codigo, ahora);
  return pais.codigo === 'CO' ? { ...valores } : { ...valores, trm: 0 };
}
