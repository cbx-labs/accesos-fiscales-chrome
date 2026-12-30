// La copia en archivo: lo que baja «Guardar copia» y lo que acepta «Recuperar copia».
import { leerCartera } from '../compartido/lib/vencimientos/cartera';

const FORMATO = 'pacioli-vencimientos-lista';
const VERSION = 1;

export const armarCopia = (texto: string, ahora = new Date()): string => JSON.stringify({ formato: FORMATO, version: VERSION, guardadaEl: ahora.toISOString(), texto }, null, 2);

export type Copia = { ok: true; texto: string; clientes: number } | { ok: false; error: 'no-es' | 'mas-nueva' | 'sin-clientes' };

export function leerCopia(contenido: string): Copia {
  let x: unknown;
  try {
    x = JSON.parse(contenido);
  } catch {
    return { ok: false, error: 'no-es' };
  }
  if (typeof x !== 'object' || x === null || !('formato' in x) || x.formato !== FORMATO || !('version' in x) || typeof x.version !== 'number') return { ok: false, error: 'no-es' };
  if (x.version > VERSION) return { ok: false, error: 'mas-nueva' };
  if (!('texto' in x) || typeof x.texto !== 'string') return { ok: false, error: 'no-es' };
  const clientes = leerCartera(x.texto).clientes.length;
  return clientes ? { ok: true, texto: x.texto, clientes } : { ok: false, error: 'sin-clientes' };
}
