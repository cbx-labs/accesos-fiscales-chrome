// «Ir»: abre el sitio del fisco y pone usuario y clave. Corre en el proceso de fondo, porque la ventanita se cierra
// apenas cambia la pestaña. La clave no se guarda ni viaja en mensajes: se descifra (o se pide) al momento de ponerla.
import { claveParaIr, contarUso, seguirAbierta, type Clave } from './boveda';
import { esLaPagina, fiscoDe, sitiosDe, type Ingreso } from './fiscos';
import { comprobarDuenio, ErrorPacioli, pedirClave, type DePacioli, type FalloPacioli } from './pacioli';

export type EstadoIda = 'abriendo' | 'completo' | 'no-completa' | 'no-encontrado' | 'sin-permiso' | 'rechazada' | 'bloqueada' | 'sin-permiso-pacioli' | Exclude<FalloPacioli, 'sin-permiso'>;
export interface PedidoIr {
  /** El cliente, como lo cuenta la lista: su CUIT, o su número en Pacioli. */
  quien: string;
  nombre: string;
  fisco: string;
  pacioli: DePacioli | null;
}
export interface Ida extends PedidoIr {
  tab: number;
  estado: EstadoIda;
  hasta: number;
  /** Ya se puso el usuario y se pasó a la pantalla de la clave: no se repite. */
  conUsuario: boolean;
}
const UN_MINUTO = 60_000;
const CINCO_MINUTOS = 5 * UN_MINUTO;

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const esDePacioli = (v: unknown): v is DePacioli => esObjeto(v) && typeof v.cliente === 'number' && typeof v.duenio === 'string';
const esPedido = (v: unknown): v is PedidoIr =>
  esObjeto(v) && typeof v.quien === 'string' && typeof v.nombre === 'string' && typeof v.fisco === 'string' && (v.pacioli === null || esDePacioli(v.pacioli));
const esIda = (v: unknown): v is Ida => esPedido(v) && 'tab' in v && typeof v.tab === 'number' && 'hasta' in v && typeof v.hasta === 'number' && 'estado' in v;

export async function leerIda(): Promise<Ida | null> {
  const { ida } = await chrome.storage.session.get('ida');
  return esIda(ida) && Date.now() < ida.hasta ? ida : null;
}
export const olvidarIda = (): Promise<void> => chrome.storage.session.remove('ida');
const anotar = (ida: Ida, cambio: Partial<Ida>): Promise<void> => chrome.storage.session.set({ ida: Object.assign(ida, cambio) });
const enTurno = <T>(tarea: () => Promise<T>): Promise<T> => navigator.locks.request('ida', tarea) as Promise<T>;

/** Lo deja anotado antes de pedir el permiso: si Chrome cierra la ventanita al preguntarlo, sigue el proceso de fondo. */
export const pedirIr = (p: PedidoIr): Promise<void> => chrome.storage.session.set({ porIr: { ...p, hasta: Date.now() + UN_MINUTO } });

export const ir = (): Promise<void> =>
  enTurno(async () => {
    const { porIr } = await chrome.storage.session.get('porIr');
    await chrome.storage.session.remove('porIr');
    const f = esPedido(porIr) ? fiscoDe(porIr.fisco) : undefined;
    if (!f || !esPedido(porIr) || !('hasta' in porIr) || Number(porIr.hasta) < Date.now()) return;
    const { quien, nombre, fisco, pacioli } = porIr;
    const puede = !f.ingreso || (await chrome.permissions.contains({ origins: sitiosDe(f) }));
    await contarUso(quien);
    await seguirAbierta();
    // Se abre vacía y recién después va al fisco, para tener anotada la pestaña antes de que termine de cargar.
    const { id: tab } = await chrome.tabs.create({ url: 'about:blank' });
    if (tab === undefined) return;
    await anotar({ quien, nombre, fisco, pacioli, tab, conUsuario: false, hasta: Date.now() + CINCO_MINUTOS, estado: 'abriendo' }, f.ingreso ? { estado: puede ? 'abriendo' : 'sin-permiso' } : { estado: 'no-completa' });
    await chrome.tabs.update(tab, { url: f.url });
    if (!f.ingreso || !puede) await mostrar();
  });

/** Vuelve a abrir la ventanita para decir cómo salió. Si Chrome no la deja, se ve al tocar el ícono. */
const mostrar = async (): Promise<void> => {
  try {
    await chrome.action.openPopup();
  } catch {
    /* Se ve al tocar el ícono. */
  }
};

/**
 * Corre DENTRO de la página del fisco, aislada de su código. Sin datos sólo mira qué campos hay. Con datos los pone y,
 * si hace falta, pasa a la pantalla de la clave: toca un botón sólo si dice «Siguiente». La página puede cambiar de
 * dirección sin recargarse, así que se comprueba pegado a cada escritura y al toque; si cambió, `null`.
 */
export async function enLaPagina(i: Ingreso, datos: { usuario?: string; clave?: string } | null): Promise<{ usuario: boolean; clave: boolean; error: string } | null> {
  const enSuLugar = (): boolean => window.top === window && i.paginas.includes(location.origin + location.pathname.replace(/;jsessionid=[\w.!-]+$/i, ''));
  if (!enSuLugar()) return null;
  const campo = (selector: string): HTMLInputElement | null => {
    const x = document.querySelector(selector);
    return x instanceof HTMLInputElement && !x.disabled && !x.readOnly && x.type !== 'hidden' ? x : null;
  };
  if (i.mostrar) {
    document.querySelector(i.mostrar.muestra)?.classList.remove(i.mostrar.clase);
    document.querySelector(i.mostrar.tapa)?.classList.add(i.mostrar.clase);
  }
  const visible = (selector: string): HTMLInputElement | null => {
    const x = campo(selector);
    return x?.checkVisibility() ? x : null;
  };
  // Hay páginas que dibujan el formulario después de cargar.
  for (let n = 0; n < 20 && !visible(i.usuario) && !visible(i.clave); n++) await new Promise((r) => setTimeout(r, 150));
  if (!enSuLugar()) return null;
  const [usuario, clave] = [visible(i.usuario), visible(i.clave)];
  const poner = (x: HTMLInputElement, valor: string): boolean => {
    x.focus(); // La página se entera, y puede cambiar: se comprueba después.
    if (!enSuLugar()) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(x, valor);
    for (const e of ['input', 'change']) x.dispatchEvent(new Event(e, { bubbles: true }));
    x.blur();
    return true;
  };
  if (datos?.usuario !== undefined && usuario && !poner(usuario, datos.usuario)) return null;
  if (datos?.clave !== undefined && clave && !poner(clave, datos.clave)) return null;
  if (datos && usuario && !clave && i.siguiente) {
    const boton = document.querySelector(i.siguiente);
    const dice = boton instanceof HTMLInputElement ? boton.value : (boton?.textContent ?? '');
    if (!enSuLugar()) return null;
    if (boton instanceof HTMLElement && dice.trim().toLowerCase() === 'siguiente') boton.click();
  }
  return { usuario: !!usuario, clave: !!clave, error: (i.error && document.querySelector(i.error)?.textContent?.trim()) || '' };
}

type Vista = Awaited<ReturnType<typeof enLaPagina>>;
async function correr(tab: number, i: Ingreso, datos: { usuario?: string; clave?: string } | null): Promise<Vista> {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab, frameIds: [0] }, func: enLaPagina, args: [i, datos] });
    return r?.result ?? null;
  } catch {
    return null; // La página cambió mientras tanto: cuando termine de cargar se vuelve a mirar.
  }
}

/** Entre las dos pantallas de ARCA, para no pedirle dos veces la misma clave a Pacioli. Sólo en memoria. */
let enMano: { tab: number; clave: Clave } | null = null;
export const soltarClave = (): void => void (enMano = null);
async function buscar(ida: Ida): Promise<Clave | EstadoIda> {
  try {
    if (enMano?.tab === ida.tab) {
      const { clave } = enMano;
      // La de Pacioli, sólo si la sesión sigue siendo la misma que cuando se pidió.
      if (ida.pacioli) await comprobarDuenio(ida.pacioli.duenio);
      return clave;
    }
    const c = ida.pacioli === null ? await claveParaIr(ida.quien, ida.fisco) : await pedirClave(ida.pacioli, ida.fisco);
    if (c === null) return 'sin-clave';
    if (c !== 'bloqueada') enMano = { tab: ida.tab, clave: c };
    return c;
  } catch (x) {
    if (!(x instanceof ErrorPacioli)) return 'sin-clave';
    return x.motivo === 'sin-permiso' ? 'sin-permiso-pacioli' : x.motivo;
  }
}

async function terminar(ida: Ida, estado: EstadoIda): Promise<void> {
  enMano = null;
  await anotar(ida, { estado });
  await mostrar();
}

export const alCargar = (tab: number, url: string | undefined): Promise<void> =>
  enTurno(async () => {
    const ida = await leerIda();
    const ingreso = ida?.tab === tab ? fiscoDe(ida.fisco)?.ingreso : undefined;
    if (!ida || !ingreso || url === 'about:blank') return;
    const esta = esLaPagina(url, ingreso);
    if (ida.estado === 'completo') {
      // Ya ingresó, o el fisco volvió a la misma página con un error. No se prueba de nuevo: podría bloquear la clave.
      const v = esta && ingreso.error ? await correr(tab, ingreso, null) : null;
      if (v && /clave|usuario|incorrect/i.test(v.error)) return terminar(ida, 'rechazada');
      return esta ? undefined : olvidarIda();
    }
    if (ida.estado !== 'abriendo' && ida.estado !== 'no-encontrado') return;
    if (!esta) return anotar(ida, { estado: 'no-encontrado' });

    let hay = await correr(tab, ingreso, null);
    if (hay?.usuario && !hay.clave && ingreso.siguiente && !ida.conUsuario) {
      // Primera pantalla: va sólo el usuario; la clave ni se le pasa.
      const c = await buscar(ida);
      if (typeof c === 'string') return terminar(ida, c);
      await anotar(ida, { conUsuario: true });
      hay = await correr(tab, ingreso, { usuario: c.usuario });
      for (let n = 0; n < 25 && hay && !hay.clave; n++) {
        await new Promise((r) => setTimeout(r, 200));
        hay = await correr(tab, ingreso, null);
      }
    }
    // Sin respuesta, la página está cambiando: se sigue cuando termine de cargar.
    if (!hay) return;
    if (!hay.clave || (!hay.usuario && !ida.conUsuario)) return terminar(ida, 'no-encontrado');
    const c = await buscar(ida);
    if (typeof c === 'string') return terminar(ida, c);
    if (await correr(tab, ingreso, { ...(hay.usuario && { usuario: c.usuario }), clave: c.clave })) await terminar(ida, 'completo');
  });

export async function alCerrar(tab: number): Promise<void> {
  if ((await leerIda())?.tab !== tab) return;
  enMano = null;
  await olvidarIda();
}
