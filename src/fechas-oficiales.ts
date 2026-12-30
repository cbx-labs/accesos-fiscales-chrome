// El calendario que manda Pacioli, con copia en este Chrome. Es el único pedido que hace la extensión: lleva el año y
// nada más. La copia se renueva una vez por día; sin conexión se usa la última y se dice de cuándo es.
import { hoyEnArgentina, sumaDias } from '../compartido/lib/vencimientos/fechas';
import { leerDelServidor, lecturaDe, type Lectura } from '../compartido/lib/vencimientos/lectura';

const UN_DIA = 24 * 60 * 60 * 1000;
interface Copia {
  leidaEl: number;
  lectura: Lectura;
}
export interface Fechas {
  lectura: Lectura;
  /** Cuándo se leyeron, si lo que se muestra es la copia porque el servidor no contestó. */
  copiaDel: number | null;
}

const esCopia = (v: unknown): v is Copia => typeof v === 'object' && v !== null && 'leidaEl' in v && typeof v.leidaEl === 'number' && 'lectura' in v;

/** La copia vista hoy: un calendario que alcanzaba cuando se guardó puede haber vencido. */
const alDia = ({ lectura }: Copia): Lectura => (lectura.tipo === 'ok' ? lecturaDe(lectura.calendarios, hoyEnArgentina()) : lectura);

/** Si le falta el año de mañana, la copia no alcanza aunque sea de hoy: el calendario nuevo pudo salir después. */
const tieneManana = ({ lectura }: Copia): boolean => {
  const anio = Number(sumaDias(hoyEnArgentina(), 1).slice(0, 4));
  return lectura.tipo === 'ok' && lectura.calendarios.some((c) => c.anio === anio);
};
async function leerCopia(): Promise<Copia | null> {
  const { fechas } = await chrome.storage.local.get('fechas');
  return esCopia(fechas) ? fechas : null;
}

export async function fechasGuardadas(): Promise<Fechas | null> {
  const copia = await leerCopia();
  return copia && { lectura: alDia(copia), copiaDel: null };
}

export async function fechasAlDia(forzar = false): Promise<Fechas> {
  const copia = await leerCopia();
  const edad = copia ? Date.now() - copia.leidaEl : Infinity;
  if (copia && !forzar && edad >= 0 && edad < UN_DIA && tieneManana(copia)) return { lectura: alDia(copia), copiaDel: null };
  const lectura = await leerDelServidor(hoyEnArgentina());
  if (lectura.tipo === 'sin-conexion') return copia ? { lectura: alDia(copia), copiaDel: copia.leidaEl } : { lectura, copiaDel: null };
  await chrome.storage.local.set({ fechas: { leidaEl: Date.now(), lectura } satisfies Copia });
  return { lectura, copiaDel: null };
}
