// El panel entero: las pestañas y la sección abierta.
import { esc } from '../compartido/lib/vencimientos/estado';
import type { EstadoPanel, Seccion } from './estado-panel';
import { estado, ic } from './iconos';
import { cabecera, cartelesSync } from './piezas';
import { pestanas, portal } from './textos';
import { conectar, lista as t, nombreExtension } from './textos-accesos';
import { htmlAccesos, htmlPantalla } from './vista-accesos';
import { htmlClientes } from './vista-clientes';
import { htmlAjustes, htmlInicio, htmlLista } from './vista-lista';
import { htmlMes } from './vista-mes';

const htmlPortal = (): string => `${cabecera(portal.cabecera, 'abrir-ajustes')}<div class="cu"><h1>${esc(portal.titulo)}</h1><p class="nota">${esc(portal.texto)}</p>
  <img class="pv" src="portal.webp" width="760" height="522" alt="${esc(portal.imagen)}">
  <ul>${portal.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><a class="boton" href="${portal.url}" target="_blank" rel="noopener">${esc(portal.boton)}</a></div>`;

/** Las dos partes de la extensión, el candado y los ajustes. La primera vez, sólo el nombre. */
function barra(e: EstadoPanel): string {
  const { a } = e;
  if (a.modo === null && !e.clientes.length && e.seccion === 'accesos')
    return `<header class="cab"><i class="bal mini menta">${ic('llave')}</i><span class="n">${esc(nombreExtension)}</span></header>`;
  const una = (s: Seccion, texto: string): string => `<button type="button" id="ir-${s}" data-seccion="${s}" aria-pressed="${e.seccion === s}">${esc(texto)}</button>`;
  const icono = (accion: string, n: 'candado' | 'rueda', texto: string): string =>
    `<button type="button" class="red" id="b-${accion}" data-accion="${accion}" aria-label="${esc(texto)}" title="${esc(texto)}">${ic(n)}</button>`;
  return `<header class="cab"><nav class="tabs" aria-label="${esc(pestanas.etiqueta)}">${una('accesos', t.accesos)}${una('mes', t.vencimientos)}</nav>${
    a.modo === 'pacioli' ? estado('menta', 'gente', esc(conectar.chip)) : a.modo === 'a-mano' && a.abierta ? icono('bloquear', 'candado', t.bloquear) : ''
  }${icono('abrir-ajustes', 'rueda', t.ajustes)}</header>`;
}

export function htmlPanel(e: EstadoPanel): string {
  const carteles = cartelesSync(e);
  const avisos = carteles ? `<div class="carteles">${carteles}</div>` : '';
  if (e.seccion === 'accesos') return htmlPantalla(e) ?? `${barra(e)}${avisos}${htmlAccesos(e)}`;
  if (e.seccion === 'ajustes') return htmlAjustes(e);
  if (e.seccion === 'portal') return htmlPortal();
  if (e.seccion === 'lista') return htmlLista(e);
  if (e.seccion === 'clientes') return htmlClientes(e);
  return `${barra(e)}${avisos}${e.clientes.length ? htmlMes(e) : htmlInicio(e)}`;
}
