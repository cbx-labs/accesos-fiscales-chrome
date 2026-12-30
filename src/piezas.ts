// Las piezas de HTML que se repiten en el panel. Todo texto ajeno pasa por `esc`.
import { esc } from '../compartido/lib/vencimientos/estado';
import { dmy, hoyEnArgentina } from '../compartido/lib/vencimientos/fechas';
import { leerCartera } from '../compartido/lib/vencimientos/cartera';
import type { EstadoPanel } from './estado-panel';
import { ic } from './iconos';
import { sync as t } from './textos';
import { lista as tl } from './textos-accesos';

export const boton = (accion: string, texto: string, clase = '', datos = ''): string =>
  `<button type="button" class="boton ${clase}" data-accion="${accion}" ${datos}>${esc(texto)}</button>`;

export const enlace = (accion: string, texto: string, datos = '', clase = ''): string =>
  `<button type="button" class="enlace ${clase}" data-accion="${accion}" ${datos}>${esc(texto)}</button>`;

/** La cabecera de una pantalla que tapa las pestañas. Todas llevan el degradado del canon; la que borra algo, el de peligro. */
export const cabecera = (titulo: string, volver: string, extra = '', peligro = false): string =>
  `<header class="cab${peligro ? ' peligro' : ''}"><button type="button" class="red" id="volver" data-accion="${volver}" aria-label="${esc(tl.volver)}">${ic('atras')}</button><span class="n" title="${esc(titulo)}">${esc(titulo)}</span>${extra}</header>`;

export const interruptor = (accion: string, prendido: boolean, titulo: string, texto: string): string =>
  `<div class="sw"><div><b id="sw-${accion}">${esc(titulo)}</b><span id="sw-${accion}-t">${esc(texto)}</span></div><button type="button" role="switch" id="b-${accion}" data-accion="${accion}" aria-checked="${prendido}" aria-labelledby="sw-${accion}" aria-describedby="sw-${accion}-t"></button></div>`;

export const cartel = (titulo: string, texto: string, botones = ''): string =>
  `<div class="cartel" role="status"><p>${titulo ? `<b>${esc(titulo)}</b> ` : ''}${esc(texto)}</p>${botones ? `<div class="acciones">${botones}</div>` : ''}</div>`;

export const interruptorSync = (e: EstadoPanel): string =>
  interruptor('sync', e.sincroniza, t.titulo, !e.sincroniza ? t.apagada : e.lista ? t.prendida : t.esperando);

/** 27/12/2026 */
export const diaDe = (instante: number): string => dmy(hoyEnArgentina(new Date(instante)));
export const horaDe = (instante: number): string =>
  new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instante);

export const cartelesSync = (e: EstadoPanel): string =>
  (e.avisoSync ? cartel('', t.avisos[e.avisoSync], boton('cerrar-sync', t.cerrar, 'chico linea')) : '') +
  e.otras
    .map((o) =>
      cartel(
        t.choque,
        t.choqueTexto(leerCartera(o.texto).clientes.length, diaDe(o.modificadaEl)),
        boton('usar-otra', t.usarOtra, 'chico linea', `data-sello="${esc(o.sello)}"`) + boton('descartar-otra', t.descartar, 'chico linea', `data-sello="${esc(o.sello)}"`),
      ),
    )
    .join('');
