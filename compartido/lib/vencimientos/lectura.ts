// La única fuente de las fechas: GET /publico/vencimientos?anio=AAAA. No hay copia en el sitio ni en el
// navegador: si el servidor no contesta, la página lo dice y no muestra ninguna fecha. La extensión de Chrome lee por acá
// y sí guarda una copia, que muestra con su fecha (src/fechas-oficiales.ts).
import { leerCalendario, type Calendario } from './calendario';

const API_PUBLICA = ((import.meta.env.PUBLIC_PACIOLI_API_URL ?? '').trim() || 'https://api.pacioli.ar/api').replace(/\/+$/, '');
const ESPERA_MS = 10_000;

export type Lectura =
  | { tipo: 'leyendo' }
  | { tipo: 'ok'; calendarios: Calendario[] }
  | { tipo: 'vencido'; hasta: string }
  | { tipo: 'sin-calendario'; anio: number }
  | { tipo: 'sin-conexion' };

async function pedirAnio(anio: number): Promise<Calendario | 'no-hay' | 'sin-conexion'> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MS);
  try {
    // «no-cache»: el navegador pregunta siempre si cambió; una prórroga no puede quedar tapada por una copia guardada.
    const r = await fetch(`${API_PUBLICA}/publico/vencimientos?anio=${anio}`, { credentials: 'omit', cache: 'no-cache', signal: corte.signal, headers: { Accept: 'application/json' } });
    if (r.status === 404) return 'no-hay';
    if (!r.ok) return 'sin-conexion';
    return leerCalendario(await r.json(), anio) ?? 'sin-conexion';
  } catch {
    return 'sin-conexion';
  } finally {
    clearTimeout(reloj);
  }
}

/** Qué se puede mostrar hoy con los calendarios leídos: uno que ya venció no se muestra. */
export function lecturaDe(leidos: readonly Calendario[], hoy: string): Lectura {
  const calendarios = leidos.filter((c) => c.vigenteHasta >= hoy);
  if (calendarios.length) return { tipo: 'ok', calendarios };
  const ultimo = leidos.at(-1);
  return ultimo ? { tipo: 'vencido', hasta: ultimo.vigenteHasta } : { tipo: 'sin-calendario', anio: Number(hoy.slice(0, 4)) };
}

/** El calendario del año de hoy; en diciembre también el siguiente, que es el que ya se está preparando. */
export async function leerDelServidor(hoy: string): Promise<Lectura> {
  const anio = Number(hoy.slice(0, 4));
  const diciembre = hoy.slice(5, 7) === '12';
  const [este, proximo] = await Promise.all([pedirAnio(anio), diciembre ? pedirAnio(anio + 1) : ('no-hay' as const)]);
  if (este === 'sin-conexion') return { tipo: 'sin-conexion' };
  return lecturaDe([este, proximo].filter((c) => typeof c !== 'string'), hoy);
}
