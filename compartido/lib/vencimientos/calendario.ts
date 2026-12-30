// El calendario que manda el servidor y el armado del mes. Cálculo puro: sin pantalla y sin red.
// Regla de la página: lo que no está confirmado no se muestra; se dice que falta. Nunca una fecha supuesta.
import type { Cliente } from './cartera.ts';
import { claveMes, esDia, ultimoDia } from './fechas.ts';

const IMPUESTOS = ['iva', 'auto', 'f931', 'mono', 'recat', 'gsdj', 'gsan', 'gpdj', 'gpan', 'casas', 'cm03', 'cm05', 'iibb', 'iibbdj'] as const;
export type Impuesto = (typeof IMPUESTOS)[number];
export interface Fila {
  impuesto: Impuesto;
  jurisdiccion: string | null;
  /** AAAAMM */
  periodo: string;
  vence: string;
  /** Los últimos números de CUIT que vencen ese día: «01», «0123456789». */
  terminaciones: string;
  norma: string;
}
export interface Norma {
  titulo: string;
  detalle: string;
  url: string;
  consultadaEl: string;
}
export interface Calendario {
  anio: number;
  revisadoEl: string;
  vigenteHasta: string;
  filas: Fila[];
  normas: Record<string, Norma>;
}

// --- Lo que llega de GET /publico/vencimientos ---
const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown): string => (typeof v === 'string' ? v : '');

function leerNorma(v: unknown): Norma | null {
  if (!esObjeto(v) || !texto(v.titulo) || !/^https?:\/\//.test(texto(v.url))) return null;
  return { titulo: texto(v.titulo), detalle: texto(v.detalle), url: texto(v.url), consultadaEl: texto(v.consultadaEl) };
}
function leerFila(v: unknown, anio: number, normas: Record<string, Norma>): Fila | null {
  if (!esObjeto(v)) return null;
  const impuesto = IMPUESTOS.find((i) => i === v.impuesto);
  const jurisdiccion = v.jurisdiccion == null ? null : String(v.jurisdiccion);
  const [periodo, terminaciones, norma] = [String(v.periodo), texto(v.terminaciones), texto(v.norma)];
  if (!impuesto || !esDia(v.vence) || !v.vence.startsWith(`${anio}-`) || !normas[norma]) return null;
  if (!/^\d{4}(0[1-9]|1[0-2])$/.test(periodo) || !/^\d{1,10}$/.test(terminaciones)) return null;
  if ((impuesto === 'iibb' || impuesto === 'iibbdj') !== /^9\d\d$/.test(jurisdiccion ?? '')) return null;
  return { impuesto, jurisdiccion, periodo, vence: v.vence, terminaciones, norma };
}

/**
 * La respuesta, revisada. `null` si no es un calendario del año pedido. Una fila rota o sin su norma se descarta:
 * el papel la muestra como «sin fecha», que es lo mismo que hace con lo que el servidor no confirmó.
 */
export function leerCalendario(cuerpo: unknown, anio: number): Calendario | null {
  if (!esObjeto(cuerpo) || cuerpo.anio !== anio || !esDia(cuerpo.revisadoEl) || !esDia(cuerpo.vigenteHasta)) return null;
  if (!Array.isArray(cuerpo.filas) || !esObjeto(cuerpo.normas)) return null;
  const normas: Record<string, Norma> = {};
  for (const [clave, valor] of Object.entries(cuerpo.normas)) {
    const norma = leerNorma(valor);
    if (norma) normas[clave] = norma;
  }
  const filas = cuerpo.filas.map((f) => leerFila(f, anio, normas)).filter((f) => f !== null);
  if (!filas.length) return null;
  filas.sort((a, b) => comparar(a.vence, b.vence) || comparar(claveDe(a), claveDe(b)) || comparar(a.periodo, b.periodo));
  return { anio, revisadoEl: cuerpo.revisadoEl, vigenteHasta: cuerpo.vigenteHasta, filas, normas };
}
const comparar = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// --- A quién le toca ---
type Clave = Pick<Fila, 'impuesto' | 'jurisdiccion'>;
/** «iva», «iibb913»: un impuesto y, si es provincial, de qué provincia. */
export const claveDe = (f: Clave): string => f.impuesto + (f.jurisdiccion ?? '');
const mesDe = (dia: string): number => Number(dia.slice(5, 7));

/** Sociedades: 9 anticipos mensuales, desde el mes siguiente al de la presentación (RG 5211, arts. 2 y 4). 0 = ese mes no hay. */
export function anticipoSociedad(cierre: number, mes: number): number {
  const k = (((mes - (cierre + 6)) % 12) + 12) % 12;
  return k < 9 ? k + 1 : 0;
}
/** Personas: 5 anticipos, en agosto, octubre, diciembre, febrero y abril (RG 5211, arts. 2 y 5). 0 = ese mes no hay. */
export const anticipoPersona = (mes: number): number => [8, 10, 12, 2, 4].indexOf(mes) + 1;

/** Lo que el cliente tiene que tener en ese mes. Es lo que permite decir «falta la fecha» en vez de callarla. */
function esperados(cl: Cliente, mes: number): Clave[] {
  const nacional = (impuesto: Impuesto, si: boolean): Clave[] => (si ? [{ impuesto, jurisdiccion: null }] : []);
  const sociedad = cl.sociedad && cl.ob.gan;
  const persona = !cl.sociedad && cl.ob.gan;
  return [
    ...nacional('iva', cl.ob.iva),
    ...nacional('auto', cl.ob.auto),
    ...nacional('f931', cl.ob.f931),
    ...nacional('casas', cl.ob.casas),
    ...nacional('mono', cl.ob.mono),
    ...nacional('recat', cl.ob.mono && (mes === 2 || mes === 8)),
    ...nacional('gsdj', sociedad && ((cl.cierre + 4) % 12) + 1 === mes),
    ...nacional('gsan', sociedad && anticipoSociedad(cl.cierre, mes) > 0),
    ...nacional('gpdj', persona && mes === 6),
    ...nacional('gpan', persona && anticipoPersona(mes) > 0),
    ...nacional('cm03', cl.ib === 'cm'),
    ...nacional('cm05', cl.ib === 'cm' && mes === 6),
    ...(cl.ib && cl.ib !== 'cm' ? [{ impuesto: 'iibb', jurisdiccion: cl.ib } as const] : []),
  ];
}

function leToca(cl: Cliente, f: Fila): boolean {
  if (!f.terminaciones.includes(String(cl.digito))) return false;
  switch (f.impuesto) {
    case 'iva':
    case 'auto':
    case 'f931':
    case 'casas':
    case 'mono':
      return cl.ob[f.impuesto];
    case 'recat':
      return cl.ob.mono;
    case 'gsdj':
      return cl.sociedad && cl.ob.gan && Number(f.periodo.slice(4)) === cl.cierre;
    case 'gsan':
      return cl.sociedad && cl.ob.gan && anticipoSociedad(cl.cierre, mesDe(f.vence)) > 0;
    case 'gpdj':
    case 'gpan':
      return !cl.sociedad && cl.ob.gan;
    case 'cm03':
    case 'cm05':
      return cl.ib === 'cm';
    case 'iibb':
    // La DJ anual provincial: sólo en las provincias que la piden; no se espera en las demás.
    case 'iibbdj':
      return cl.ib === f.jurisdiccion;
  }
}

// --- El mes ---
export interface Vencimiento {
  fila: Fila;
  cliente: Cliente;
}
/** Mes con todas las fechas nacionales confirmadas. Si no, no se muestra ninguna: medio mes engaña. */
export const mesConfirmado = (cal: Calendario, mes: string): boolean => ultimoDia(mes) <= cal.vigenteHasta;

/** `mes` es AAAA-MM. Sale en orden de fecha y, en cada fecha, por impuesto. */
export function vencimientosDelMes(clientes: readonly Cliente[], mes: string, cal: Calendario): Vencimiento[] {
  if (!mesConfirmado(cal, mes)) return [];
  const salida: Vencimiento[] = [];
  const anticipos = new Set<string>();
  for (const fila of cal.filas) {
    if (!fila.vence.startsWith(mes)) continue;
    clientes.forEach((cliente, i) => {
      if (!leToca(cliente, fila)) return;
      // El mismo día de anticipo puede venir una vez por mes de cierre: al cliente le vence uno solo.
      if (fila.impuesto === 'gsan') {
        const visto = `${i}|${fila.vence}`;
        if (anticipos.has(visto)) return;
        anticipos.add(visto);
      }
      salida.push({ fila, cliente });
    });
  }
  return salida;
}

export interface Faltante extends Clave {
  clientes: Cliente[];
  /** Hay fechas de ese impuesto en otros meses del año. */
  otrosMeses: boolean;
}
/** Lo que a la cartera le vence ese mes y el servidor no mandó. */
export function faltantesDelMes(clientes: readonly Cliente[], mes: string, cal: Calendario): Faltante[] {
  if (!mesConfirmado(cal, mes)) return [];
  const hay = new Map<Cliente, Set<string>>();
  for (const v of vencimientosDelMes(clientes, mes, cal)) hay.set(v.cliente, (hay.get(v.cliente) ?? new Set()).add(claveDe(v.fila)));
  const delAnio = new Set(cal.filas.map(claveDe));
  const faltan = new Map<string, Faltante>();
  for (const cl of clientes) {
    for (const e of esperados(cl, mesDe(mes))) {
      const clave = claveDe(e);
      if (hay.get(cl)?.has(clave)) continue;
      // El CM05 vence el último día de junio: si cae en feriado pasa a julio, y en junio no falta nada.
      if (e.impuesto === 'cm05' && delAnio.has(clave)) continue;
      const f = faltan.get(clave) ?? { ...e, clientes: [], otrosMeses: delAnio.has(clave) };
      f.clientes.push(cl);
      faltan.set(clave, f);
    }
  }
  return [...faltan.values()];
}

/** El mes con el que abre: el de hoy o, si ya no le queda ninguna fecha por delante, el siguiente. */
export function mesInicial(calendarios: readonly Calendario[], hoy: string): string {
  const meses = calendarios.flatMap((c) => Array.from({ length: 12 }, (_, i) => claveMes(c.anio, i + 1)));
  const actual = hoy.slice(0, 7);
  const quedan = calendarios.some((c) => c.filas.some((f) => f.vence >= hoy && f.vence.startsWith(actual)));
  const desde = meses.filter((m) => (quedan ? m >= actual : m > actual));
  return desde[0] ?? meses.at(-1) ?? actual;
}
