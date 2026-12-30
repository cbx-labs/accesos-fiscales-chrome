// Con Pacioli: los clientes y las claves del estudio, con la sesión que la persona ya tiene abierta en ese Chrome y el
// permiso de ver claves que ya existe en el servidor. Se pide UNA clave, en el momento, y no se guarda en ningún lado.
import type { Clave } from './boveda';
import { fiscoDelCodigo } from './fiscos';

const API = 'https://api.pacioli.ar/api';
const APP = 'https://app.pacioli.ar';
const CINCO_MINUTOS = 5 * 60_000;

export type FalloPacioli = 'sin-sesion' | 'otra-sesion' | 'sin-permiso' | 'sin-clave' | 'sin-conexion';
export class ErrorPacioli extends Error {
  constructor(readonly motivo: FalloPacioli) {
    super(motivo);
  }
}
export interface ClientePacioli {
  id: number;
  nombre: string;
  cuit: string;
  arca: boolean;
}
/** Un cliente de Pacioli y de quién es la lista de la que salió: ese número se repite entre estudios. */
export interface DePacioli {
  cliente: number;
  duenio: string;
}
export interface Cartera {
  /** El estudio y la persona de la sesión con la que se leyó. */
  duenio: string;
  /** El nombre del estudio en las direcciones de Pacioli. */
  estudio: string;
  clientes: ClientePacioli[];
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

async function pedir(ruta: string): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch(`${API}${ruta}`, { credentials: 'include', cache: 'no-store' });
  } catch {
    throw new ErrorPacioli('sin-conexion');
  }
  if (r.status === 401) throw new ErrorPacioli('sin-sesion');
  if (r.status === 403) throw new ErrorPacioli('sin-permiso');
  if (r.status === 404) throw new ErrorPacioli('sin-clave');
  if (!r.ok) throw new ErrorPacioli('sin-conexion');
  return r.json();
}

const esCartera = (v: unknown): v is Cartera => esObjeto(v) && typeof v.duenio === 'string' && typeof v.estudio === 'string' && Array.isArray(v.clientes);

export const olvidarCartera = (): Promise<void> => chrome.storage.session.remove('cartera');

/** De quién es la sesión abierta ahora. Si no se puede saber, falla: sin eso no se pide ni se muestra nada. */
async function quienEs(): Promise<{ duenio: string; estudio: string }> {
  const [info, yo] = await Promise.all([pedir('/studios/members/studio-info'), pedir('/auth/me')]);
  if (!esObjeto(info) || typeof info.id !== 'string' || !esObjeto(yo) || typeof yo.id !== 'number') throw new ErrorPacioli('sin-sesion');
  return { duenio: `${info.id}|${yo.id}`, estudio: typeof info.slug === 'string' ? info.slug : '' };
}
/** Falla, y olvida la lista, si la sesión ya no es la del estudio y la persona de `duenio`. */
export async function comprobarDuenio(duenio: string): Promise<void> {
  if ((await quienEs()).duenio === duenio) return;
  await olvidarCartera();
  throw new ErrorPacioli('otra-sesion');
}
/** Todo pedido sobre un cliente pasa por acá. Se comprueba también después, por si la sesión cambió en el medio. */
async function conSuDuenio<T>(duenio: string, tarea: () => Promise<T>): Promise<T> {
  await comprobarDuenio(duenio);
  const r = await tarea();
  await comprobarDuenio(duenio);
  return r;
}

/** Los clientes que esta persona puede ver. Quedan en memoria unos minutos para no pedirlos cada vez que se abre. */
export async function leerCartera(forzar = false): Promise<Cartera> {
  const { duenio, estudio } = await quienEs();
  const { cartera } = await chrome.storage.session.get('cartera');
  const guardada = esObjeto(cartera) && esCartera(cartera.datos) ? cartera.datos : null;
  if (guardada && guardada.duenio !== duenio) await olvidarCartera();
  else if (!forzar && guardada && esObjeto(cartera) && typeof cartera.leidaEl === 'number' && Date.now() - cartera.leidaEl < CINCO_MINUTOS) return guardada;
  const indice = await pedir('/contactos/search-index');
  await comprobarDuenio(duenio);
  const clientes = (Array.isArray(indice) ? indice : []).filter(esObjeto).flatMap((c): ClientePacioli[] =>
    typeof c.id === 'number' && typeof c.nombre === 'string' ? [{ id: c.id, nombre: c.nombre, cuit: c.cuit ? String(c.cuit) : '', arca: c.tieneClaveArca === true }] : [],
  );
  const datos: Cartera = { duenio, estudio, clientes };
  await chrome.storage.session.set({ cartera: { leidaEl: Date.now(), datos } });
  return datos;
}

interface Guardada {
  id: number;
  fisco: string;
  usuario: string;
}
async function guardadas(cliente: number): Promise<Guardada[]> {
  const claves = await pedir(`/clientes/${cliente}/claves`);
  return (Array.isArray(claves) ? claves : []).filter(esObjeto).flatMap((c): Guardada[] => {
    const fisco = typeof c.webCodigo === 'string' ? fiscoDelCodigo(c.webCodigo) : undefined;
    return fisco && typeof c.id === 'number' && c.tieneClave === true && !c.hasta ? [{ id: c.id, fisco: fisco.id, usuario: String(c.cuitAcceso ?? '') }] : [];
  });
}
/** Los fiscos con clave de un cliente. Dice cuáles, no las claves. */
export const fiscosDe = async ({ cliente, duenio }: DePacioli): Promise<string[]> => [...new Set((await conSuDuenio(duenio, () => guardadas(cliente))).map((c) => c.fisco))];

/** Una clave, ahora. El servidor revisa el permiso y deja anotado que se vio. */
export const pedirClave = ({ cliente, duenio }: DePacioli, fisco: string): Promise<Clave> => conSuDuenio(duenio, () => revelar(cliente, fisco));
async function revelar(cliente: number, fisco: string): Promise<Clave> {
  if (fisco === 'arca') {
    // La de ARCA tiene pedido propio: si el cliente entra con un representante, trae la del representante.
    const c = await pedir(`/clientes/${cliente}/claves/arca`);
    if (esObjeto(c) && typeof c.password === 'string') return { usuario: String(c.username ?? c.cuit ?? ''), clave: c.password };
    throw new ErrorPacioli('sin-clave');
  }
  const cual = (await guardadas(cliente)).find((c) => c.fisco === fisco);
  if (!cual) throw new ErrorPacioli('sin-clave');
  const c = await pedir(`/clientes/${cliente}/claves/${cual.id}/reveal`);
  if (!esObjeto(c) || typeof c.password !== 'string') throw new ErrorPacioli('sin-clave');
  return { usuario: cual.usuario, clave: c.password };
}

export const urlEntrar = APP;
export const urlPlanes = 'https://pacioli.ar/';
export const urlClaves = (estudio: string, cliente: number): string => (estudio ? `${APP}/studio/${encodeURIComponent(estudio)}/clientes/${cliente}?tab=claves` : APP);
