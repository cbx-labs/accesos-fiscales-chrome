// La lista del contador: vive en este Chrome y, si lo pide, también en su cuenta de Google. Nunca en Pacioli.
//
// Cada guardado tiene un sello y recuerda los anteriores. Así se distingue «la otra computadora siguió desde acá» (se
// toma sin preguntar) de «las dos cambiaron por separado» (gana la última y la otra queda guardada, con aviso).

export interface Lista {
  texto: string;
  modificadaEl: number;
  sello: string;
  /** Los sellos de las versiones de las que sale ésta, de la más nueva a la más vieja. */
  anteriores: string[];
}
export type AvisoSync = 'no-entra' | 'apagada-afuera' | 'fallo';
export interface Guardado {
  lista: Lista | null;
  sincroniza: boolean;
  avisoSync: AvisoSync | null;
  /** Las listas que perdieron contra una más nueva de otra computadora. */
  otras: Lista[];
}

/** Topes de chrome.storage.sync: 8.192 bytes por dato y 102.400 en total. */
const TOPE_TROZO = 7_000;
const TOPE_TOTAL = 102_400;
const MAX_ANTERIORES = 20;
const CABEZA = 'lista';
const claveTrozo = (i: number): string => `lista:${i}`;
const esDeLaLista = (clave: string): boolean => clave === CABEZA || clave.startsWith('lista:');

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const esTextos = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const esLista = (v: unknown): v is Lista =>
  esObjeto(v) && typeof v.texto === 'string' && typeof v.modificadaEl === 'number' && typeof v.sello === 'string' && esTextos(v.anteriores);

export async function leerGuardado(): Promise<Guardado> {
  const x = await chrome.storage.local.get(['lista', 'sincroniza', 'avisoSync', 'otras']);
  const aviso = x.avisoSync;
  return {
    lista: esLista(x.lista) ? x.lista : null,
    sincroniza: x.sincroniza === true,
    avisoSync: aviso === 'no-entra' || aviso === 'apagada-afuera' || aviso === 'fallo' ? aviso : null,
    otras: Array.isArray(x.otras) ? x.otras.filter(esLista) : [],
  };
}

/** El panel y el proceso de fondo pueden escribir a la vez: de a uno. */
const deAUno = <T>(tarea: () => Promise<T>): Promise<T> => navigator.locks.request('lista', tarea) as Promise<T>;

// --- Partir y juntar ---
const bytes = new TextEncoder();
/** Lo que ocupa una letra como la cuenta Chrome: en JSON, con «<» escrito \u003C. */
const peso = (letra: string): number => (letra === '<' ? 6 : bytes.encode(JSON.stringify(letra)).length - 2);

function partir(texto: string): string[] | null {
  const trozos: string[] = [];
  let [trozo, lleva, total] = ['', 0, 0];
  for (const letra of texto) {
    const p = peso(letra);
    total += p;
    if (total > TOPE_TOTAL) return null;
    if (lleva + p > TOPE_TROZO) {
      trozos.push(trozo);
      [trozo, lleva] = ['', 0];
    }
    trozo += letra;
    lleva += p;
  }
  return [...trozos, trozo];
}

/** Lo que se escribe en la cuenta de Google; `null` si no entra. */
export function paraSincronizar(l: Lista): Record<string, unknown> | null {
  const trozos = partir(l.texto);
  if (!trozos) return null;
  const datos: Record<string, unknown> = { [CABEZA]: { version: 1, sello: l.sello, modificadaEl: l.modificadaEl, anteriores: l.anteriores, trozos: trozos.length } };
  trozos.forEach((t, i) => (datos[claveTrozo(i)] = { sello: l.sello, t }));
  const total = Object.entries(datos).reduce((s, [clave, valor]) => s + clave.length + bytes.encode(JSON.stringify(valor).replace(/</g, '\\u003C')).length, 0);
  return total > TOPE_TOTAL ? null : datos;
}

/** `a-medias`: Chrome todavía está trayendo los trozos, o son de dos versiones distintas. */
function juntar(datos: Record<string, unknown>): Lista | 'nada' | 'a-medias' {
  const c = datos[CABEZA];
  if (c === undefined) return 'nada';
  if (!esObjeto(c) || typeof c.trozos !== 'number') return 'a-medias';
  let texto = '';
  for (let i = 0; i < c.trozos; i++) {
    const t = datos[claveTrozo(i)];
    if (!esObjeto(t) || t.sello !== c.sello || typeof t.t !== 'string') return 'a-medias';
    texto += t.t;
  }
  const lista = { texto, modificadaEl: c.modificadaEl, sello: c.sello, anteriores: c.anteriores };
  return esLista(lista) ? lista : 'a-medias';
}

// --- Sincronizar ---
async function borrarSincronizada(): Promise<void> {
  const claves = Object.keys(await chrome.storage.sync.get(null)).filter(esDeLaLista);
  if (claves.length) await chrome.storage.sync.remove(claves);
}
const dejarSoloLocal = (avisoSync: AvisoSync | null): Promise<void> => chrome.storage.local.set({ sincroniza: false, yaSincronizo: false, avisoSync });

async function subir(l: Lista, remota: Lista | null): Promise<void> {
  const datos = paraSincronizar(l);
  if (!datos) {
    // Lo que quedó en la cuenta es una versión vieja de esta misma lista: no tiene que seguir apareciendo en otro lado.
    if (remota && l.anteriores.includes(remota.sello)) await borrarSincronizada();
    await dejarSoloLocal('no-entra');
    return;
  }
  const sobran = Object.keys(await chrome.storage.sync.get(null)).filter((c) => esDeLaLista(c) && !(c in datos));
  await chrome.storage.sync.set(datos);
  if (sobran.length) await chrome.storage.sync.remove(sobran);
  await chrome.storage.local.set({ yaSincronizo: true, avisoSync: null });
}
const tomar = (lista: Lista): Promise<void> => chrome.storage.local.set({ lista, yaSincronizo: true, avisoSync: null });

async function conciliarSinTurno(recienGuardada = false): Promise<void> {
  const { lista, sincroniza, otras } = await leerGuardado();
  if (!sincroniza) return;
  const remota = juntar(await chrome.storage.sync.get(null));
  if (remota === 'a-medias') {
    // Se espera al resto. Pero si acá se acaba de guardar, se sube: la otra computadora ve el choque y avisa.
    if (recienGuardada && lista) await subir(lista, null);
    return;
  }
  if (remota === 'nada') {
    // Ya había estado sincronizada y no está más: se apagó en otra computadora. No se vuelve a subir por las nuestras.
    if ((await chrome.storage.local.get('yaSincronizo')).yaSincronizo === true) await dejarSoloLocal('apagada-afuera');
    else if (lista) await subir(lista, null);
    return;
  }
  if (!lista || remota.anteriores.includes(lista.sello)) return tomar(remota);
  if (remota.sello === lista.sello) return chrome.storage.local.set({ yaSincronizo: true });
  if (lista.anteriores.includes(remota.sello)) return subir(lista, remota);

  // Las dos cambiaron por separado. Las dos computadoras hacen esta misma cuenta y llegan a la misma ganadora.
  const ganaRemota = remota.modificadaEl === lista.modificadaEl ? remota.sello > lista.sello : remota.modificadaEl > lista.modificadaEl;
  const pierde = ganaRemota ? lista : remota;
  if (remota.texto !== lista.texto) await chrome.storage.local.set({ otras: [...otras.filter((o) => o.sello !== pierde.sello), pierde] });
  await (ganaRemota ? tomar(remota) : subir(lista, remota));
}

async function conciliarOAvisar(recienGuardada = false): Promise<void> {
  try {
    await conciliarSinTurno(recienGuardada);
  } catch {
    await chrome.storage.local.set({ avisoSync: 'fallo' });
  }
}

/** Pone de acuerdo lo de este Chrome con lo de la cuenta. No hace nada si la sincronización está apagada. */
export const conciliar = (): Promise<void> => deAUno(() => conciliarOAvisar());

export const guardarLista = (texto: string): Promise<void> =>
  deAUno(async () => {
    const antes = (await leerGuardado()).lista;
    if (antes?.texto === texto) return;
    const lista: Lista = {
      texto,
      modificadaEl: Math.max(Date.now(), (antes?.modificadaEl ?? 0) + 1),
      sello: crypto.randomUUID().slice(0, 8),
      anteriores: antes ? [antes.sello, ...antes.anteriores].slice(0, MAX_ANTERIORES) : [],
    };
    await chrome.storage.local.set({ lista });
    await conciliarOAvisar(true);
  });

export const prenderSync = (): Promise<void> =>
  deAUno(async () => {
    await chrome.storage.local.set({ sincroniza: true, yaSincronizo: false, avisoSync: null });
    await conciliarOAvisar();
  });

/** Borra lo que hay en la cuenta de Google; lo de este Chrome queda igual. Si Google no deja borrar, sigue prendida. */
export const apagarSync = (): Promise<void> =>
  deAUno(async () => {
    try {
      await borrarSincronizada();
      await dejarSoloLocal(null);
    } catch {
      await chrome.storage.local.set({ avisoSync: 'fallo' });
    }
  });

export const cerrarAvisoSync = (): Promise<void> => chrome.storage.local.set({ avisoSync: null });

export const descartarOtra = (sello: string): Promise<void> =>
  deAUno(async () => {
    const { otras } = await leerGuardado();
    await chrome.storage.local.set({ otras: otras.filter((o) => o.sello !== sello) });
  });
