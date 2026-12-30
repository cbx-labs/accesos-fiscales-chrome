// Las claves cargadas a mano. En disco (chrome.storage.local) sólo hay texto cifrado; la llave sale de la huella y,
// mientras está abierta, vive en chrome.storage.session, que es memoria: se va al cerrar Chrome. Nada de esto va a la
// sincronización de Google, a la copia de la lista ni a la red.
import { aBytes, aTexto, crearHuella, ErrorHuella, pedirHuella, type Huella } from './huella';

export interface Clave {
  usuario: string;
  clave: string;
}
interface Cifrado {
  iv: string;
  dato: string;
}
export interface Acceso {
  nombre: string;
  /** Por fisco. */
  claves: Record<string, Cifrado>;
}
export type Accesos = Record<string, Acceso>;
export const MINUTOS = [5, 15, 60] as const;
export type Minutos = (typeof MINUTOS)[number];

const TESTIGO = 'testigo';
const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const esCifrado = (v: unknown): v is Cifrado => esObjeto(v) && typeof v.iv === 'string' && typeof v.dato === 'string';
const esHuella = (v: unknown): v is Huella => esObjeto(v) && typeof v.id === 'string' && typeof v.sal === 'string' && typeof v.daLlave === 'boolean';
const esAcceso = (v: unknown): v is Acceso => esObjeto(v) && typeof v.nombre === 'string' && esObjeto(v.claves) && Object.values(v.claves).every(esCifrado);

/** Dos ventanas pueden guardar a la vez: de a una. */
const deAUno = <T>(tarea: () => Promise<T>): Promise<T> => navigator.locks.request('accesos', tarea) as Promise<T>;

export async function leerAccesos(): Promise<Accesos> {
  const { accesos } = await chrome.storage.local.get('accesos');
  return esObjeto(accesos) ? Object.fromEntries(Object.entries(accesos).filter((x): x is [string, Acceso] => esAcceso(x[1]))) : {};
}
export async function leerHuella(): Promise<Huella | null> {
  const { huella } = await chrome.storage.local.get('huella');
  return esHuella(huella) ? huella : null;
}
export async function leerMinutos(): Promise<Minutos> {
  const { minutos } = await chrome.storage.local.get('minutos');
  return MINUTOS.find((m) => m === minutos) ?? 15;
}

// --- Cifrar ---
/** El secreto de la huella no se usa directo: de él se deriva la llave de esta tarea. */
async function llaveDe(secreto: ArrayBuffer): Promise<string> {
  const base = await crypto.subtle.importKey('raw', secreto, 'HKDF', false, ['deriveBits']);
  const info = new TextEncoder().encode('pacioli/accesos-fiscales/v1');
  return aTexto(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info }, base, 256));
}
const importar = (llave: string): Promise<CryptoKey> => crypto.subtle.importKey('raw', aBytes(llave), 'AES-GCM', false, ['encrypt', 'decrypt']);
/** Cada cifrado queda atado a su cliente y su fisco: movido a otro lugar, no abre. */
const lugar = (cuit: string, fisco: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(`${cuit}|${fisco}`);

async function cifrar(llave: string, donde: Uint8Array<ArrayBuffer>, valor: unknown): Promise<Cifrado> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const dato = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: donde }, await importar(llave), new TextEncoder().encode(JSON.stringify(valor)));
  return { iv: aTexto(iv), dato: aTexto(dato) };
}
async function descifrar(llave: string, donde: Uint8Array<ArrayBuffer>, c: Cifrado): Promise<unknown> {
  const dato = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: aBytes(c.iv), additionalData: donde }, await importar(llave), aBytes(c.dato));
  return JSON.parse(new TextDecoder().decode(dato)) as unknown;
}
async function abrirClave(llave: string, cuit: string, fisco: string): Promise<Clave | null> {
  const c = (await leerAccesos())[cuit]?.claves[fisco];
  if (!c) return null;
  const v = await descifrar(llave, lugar(cuit, fisco), c);
  return esObjeto(v) && typeof v.usuario === 'string' && typeof v.clave === 'string' ? { usuario: v.usuario, clave: v.clave } : null;
}

// --- Abrir y bloquear ---
async function dejarAbierta(llave: string): Promise<void> {
  const hasta = Date.now() + (await leerMinutos()) * 60_000;
  await chrome.storage.session.set({ abierta: { llave, hasta } });
  await chrome.alarms.create('bloqueo', { when: hasta });
}
/** De a uno: si no, un toque que la mantiene abierta podría volver a dejarla abierta justo después de bloquearla. */
const conLaLlave = <T>(tarea: () => Promise<T>): Promise<T> => navigator.locks.request('abierta', tarea) as Promise<T>;
const cerrar = (): Promise<void> => chrome.storage.session.remove('abierta');
export const bloquear = (): Promise<void> => conLaLlave(cerrar);
async function llaveAbierta(): Promise<string | null> {
  const { abierta } = await chrome.storage.session.get('abierta');
  if (!esObjeto(abierta) || typeof abierta.llave !== 'string' || typeof abierta.hasta !== 'number') return null;
  if (Date.now() < abierta.hasta) return abierta.llave;
  await cerrar();
  return null;
}
export const estaAbierta = async (): Promise<boolean> => (await llaveAbierta()) !== null;
/** Cada uso corre el bloqueo para más adelante. */
export const seguirAbierta = (): Promise<void> =>
  conLaLlave(async () => {
    const llave = await llaveAbierta();
    if (llave) await dejarAbierta(llave);
  });
export async function cambiarMinutos(minutos: Minutos): Promise<void> {
  await chrome.storage.local.set({ minutos });
  await seguirAbierta();
}

/** La primera vez. Si ya hay una huella con claves, no la pisa: se quedarían sin abrir. */
export async function activar(): Promise<void> {
  const antes = await leerHuella();
  if (antes?.daLlave) return desbloquear();
  const { huella, secreto } = await crearHuella(true);
  if (!secreto) throw new ErrorHuella('sin-llave');
  const llave = await llaveDe(secreto);
  await chrome.storage.local.set({ huella, testigo: await cifrar(llave, lugar('', TESTIGO), TESTIGO) });
  await dejarAbierta(llave);
}
/** Pide la huella y devuelve la llave, comprobada contra el testigo. */
async function llaveConHuella(): Promise<string> {
  const huella = await leerHuella();
  const { testigo } = await chrome.storage.local.get('testigo');
  const secreto = huella?.daLlave ? await pedirHuella(huella) : null;
  if (!secreto || !esCifrado(testigo)) throw new ErrorHuella('sin-llave');
  const llave = await llaveDe(secreto);
  try {
    await descifrar(llave, lugar('', TESTIGO), testigo);
  } catch {
    throw new ErrorHuella('sin-llave');
  }
  return llave;
}
export const desbloquear = async (): Promise<void> => dejarAbierta(await llaveConHuella());

/** Para «Ver»: pide la huella siempre, aunque esté abierta, y descifra con lo que devolvió. */
export async function verClave(cuit: string, fisco: string): Promise<Clave | null> {
  const llave = await llaveConHuella();
  await dejarAbierta(llave);
  return abrirClave(llave, cuit, fisco);
}
/** Para «Ir»: sólo si está abierta. */
export async function claveParaIr(cuit: string, fisco: string): Promise<Clave | 'bloqueada' | null> {
  const llave = await llaveAbierta();
  return llave ? abrirClave(llave, cuit, fisco) : 'bloqueada';
}
/** Para «Ver» con Pacioli: reconoce a la persona. La clave no sale de acá. */
export async function reconocer(): Promise<void> {
  const huella = await leerHuella();
  if (huella) return void (await pedirHuella(huella));
  await chrome.storage.local.set({ huella: (await crearHuella(false)).huella });
}

// --- Guardar y borrar ---
export const guardarClave = (cuit: string, nombre: string, fisco: string, clave: Clave): Promise<boolean> =>
  deAUno(async () => {
    const llave = await llaveAbierta();
    if (!llave) return false;
    const accesos = await leerAccesos();
    const cifrada = await cifrar(llave, lugar(cuit, fisco), clave);
    await chrome.storage.local.set({ accesos: { ...accesos, [cuit]: { nombre, claves: { ...accesos[cuit]?.claves, [fisco]: cifrada } } } });
    await seguirAbierta();
    return true;
  });
export const borrarAcceso = (cuit: string): Promise<void> =>
  deAUno(async () => {
    const { [cuit]: _fuera, ...quedan } = await leerAccesos();
    const { uso } = await chrome.storage.local.get('uso');
    const { [cuit]: _uso, ...usos } = esObjeto(uso) ? uso : {};
    await chrome.storage.local.set({ accesos: quedan, uso: usos });
  });
export const borrarTodo = (): Promise<void> =>
  deAUno(async () => {
    await bloquear();
    await chrome.storage.local.remove(['accesos', 'huella', 'testigo', 'uso']);
  });

// --- Los que más usás: un número por cliente. Ni cuándo, ni a dónde. ---
export async function leerUso(): Promise<Record<string, number>> {
  const { uso } = await chrome.storage.local.get('uso');
  return esObjeto(uso) ? Object.fromEntries(Object.entries(uso).filter((x): x is [string, number] => typeof x[1] === 'number')) : {};
}
export const contarUso = (cuit: string): Promise<void> =>
  deAUno(async () => {
    const uso = await leerUso();
    await chrome.storage.local.set({ uso: { ...uso, [cuit]: (uso[cuit] ?? 0) + 1 } });
  });
