// El número del ícono (cuántos vencimientos hay hoy) y el aviso del día anterior, a las 9 de la Argentina.
import { vencimientosDelMes, type Vencimiento } from '../compartido/lib/vencimientos/calendario';
import { leerCartera } from '../compartido/lib/vencimientos/cartera';
import { agrupar, calendarioDe, etiqueta } from '../compartido/lib/vencimientos/estado';
import { hoyEnArgentina, sumaDias } from '../compartido/lib/vencimientos/fechas';
import type { Lectura } from '../compartido/lib/vencimientos/lectura';
import { rotulo } from '../compartido/lib/vencimientos/rotulos';
import { fechasAlDia, fechasGuardadas } from './fechas-oficiales';
import { leerGuardado } from './lista';
import { aviso as t } from './textos';

const HORA_AVISO = '09:00';
const instante = (dia: string, hora: string): number => Date.parse(`${dia}T${hora}:00-03:00`);
function proxima(hora: string): number {
  const hoy = hoyEnArgentina();
  const cuando = instante(hoy, hora);
  return cuando > Date.now() ? cuando : instante(sumaDias(hoy, 1), hora);
}

export const programarAviso = (): Promise<void> => chrome.alarms.create('aviso', { when: proxima(HORA_AVISO) });
export const programarMedianoche = (): Promise<void> => chrome.alarms.create('medianoche', { when: proxima('00:01') });
/** Desde que se instaló, no a una hora fija: si no, todos los Chrome le pedirían las fechas al servidor a la vez. */
export async function programarFechas(): Promise<void> {
  if (!(await chrome.alarms.get('fechas'))) await chrome.alarms.create('fechas', { delayInMinutes: 24 * 60, periodInMinutes: 24 * 60 });
}

/** Prendido, salvo que lo hayan apagado. */
export const quiereAviso = async (): Promise<boolean> => (await chrome.storage.local.get('avisar')).avisar !== false;
export const cambiarAviso = (avisar: boolean): Promise<void> => chrome.storage.local.set({ avisar });

async function vencenEl(dia: string, lectura: Lectura | undefined): Promise<Vencimiento[]> {
  const { lista } = await leerGuardado();
  const mes = dia.slice(0, 7);
  const cal = lectura && calendarioDe({ lectura, mes });
  return lista && cal ? vencimientosDelMes(leerCartera(lista.texto).clientes, mes, cal).filter((v) => v.fila.vence === dia) : [];
}

export async function pintarIcono(): Promise<void> {
  const n = (await vencenEl(hoyEnArgentina(), (await fechasGuardadas())?.lectura)).length;
  await Promise.all([
    chrome.action.setBadgeText({ text: n ? String(n) : '' }),
    chrome.action.setBadgeBackgroundColor({ color: '#59ddb6' }),
    chrome.action.setBadgeTextColor({ color: '#121211' }),
    chrome.action.setTitle({ title: n ? t.icono(n) : t.iconoSinNada }),
  ]);
}

export async function avisarLoDeManana(): Promise<void> {
  const hoy = hoyEnArgentina();
  const { avisadoEl } = await chrome.storage.local.get('avisadoEl');
  // Una alarma de ayer que Chrome dispara al abrir, antes de las 9, se deja pasar: la de hoy todavía no sonó.
  if (avisadoEl === hoy || Date.now() < instante(hoy, HORA_AVISO) || !(await quiereAviso())) return;
  const v = await vencenEl(sumaDias(hoy, 1), (await fechasAlDia()).lectura);
  if (!v.length) return;
  const renglones = [...agrupar(v, rotulo)].map(([r, xs]) => t.renglon(r, xs.map((x) => etiqueta(x.cliente))));
  await chrome.notifications.create(`vencen-${hoy}`, { type: 'basic', iconUrl: chrome.runtime.getURL('iconos/128.png'), title: t.titulo(v.length), message: t.cuerpo(renglones) });
  await chrome.storage.local.set({ avisadoEl: hoy });
}
