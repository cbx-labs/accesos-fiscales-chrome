// Pegar la lista (primer paso), corregirla y los ajustes.
import { caja } from '../compartido/data/herramientas';
import { conGuiones, type Aviso } from '../compartido/lib/vencimientos/cartera';
import { esc, rico } from '../compartido/lib/vencimientos/estado';
import { MINUTOS } from './boveda';
import type { EstadoPanel } from './estado-panel';
import { boton, cabecera, cartel, diaDe, enlace, interruptorSync } from './piezas';
import { ajustes as ta, inicio as ti, lista as tl, sync as ts } from './textos';
import { ajustes as tx } from './textos-accesos';

const privacidad = (e: EstadoPanel): string => (e.sincroniza ? ts.privacidad : caja.privacidad);

const campo = (e: EstadoPanel): string =>
  `<textarea id="lista" aria-label="${esc(ti.etiqueta)}" placeholder="${esc(caja.pegar.vacio)}" spellcheck="false" autocomplete="off" wrap="off" aria-describedby="lista-error" aria-invalid="${e.error !== ''}">\n${esc(e.borrador)}</textarea>
  <p class="error" id="lista-error" role="alert" ${e.error ? '' : 'hidden'}>${esc(e.error)}</p>`;

const reemplazo = (e: EstadoPanel): string =>
  (e.errorCopia ? `<p class="error" role="alert">${esc(e.errorCopia)}</p>` : '') +
  (e.porReemplazar
    ? cartel('', ta.reemplazar(e.clientes.length, e.porReemplazar.clientes), boton('si-reemplazar', ta.siReemplazar, 'chico') + boton('no-reemplazar', ta.noReemplazar, 'chico linea'))
    : '');

export const htmlInicio = (e: EstadoPanel): string => `<div class="cu"><h1>${esc(ti.titulo)}</h1><p>${esc(ti.texto)}</p>${campo(e)}
  ${boton('leer', caja.pegar.leer)}<p class="nota">${esc(privacidad(e))}</p>
  ${interruptorSync(e)}
  <button type="button" class="enlace" data-accion="recuperar">${esc(ti.recuperar)}</button>${reemplazo(e)}</div>`;

/** Un renglón que no se pudo leer bien. Se arregla en la lista misma, por eso no lleva botones. */
function problema(a: Aviso): string {
  const x = caja.avisos;
  switch (a.tipo) {
    case 'no-cierra':
      return cartel(x.noCierra(a.nombre || x.unCliente), x.noCierraTexto(conGuiones(a.cuit), a.dv));
    case 'prefijo':
      return cartel(x.prefijo(conGuiones(a.cuit)), x.prefijoTexto(a.cuit.slice(0, 2)));
    case 'repetido':
      return cartel(x.repetido(a.nombre), x.repetidoTexto);
    case 'largo':
      return cartel(x.largo(a.numeros), x.largoTexto(a.renglon.slice(0, 60)));
    case 'sin-cuit':
      return '';
  }
}

export function htmlLista(e: EstadoPanel): string {
  const sinCuit = e.avisos.filter((a) => a.tipo === 'sin-cuit').length;
  const supuestos = e.clientes.filter((c) => c.supuesto);
  return `${cabecera(tl.titulo, 'volver')}<div class="cu"><p class="nota">${esc(tl.texto)}</p>${campo(e)}
    <div class="acciones">${boton('leer', tl.leer, 'chico')}</div>
    <p class="nota">${rico(caja.pegar.ayuda)}</p>
    ${e.avisos.map(problema).join('')}
    ${supuestos.length ? cartel(tl.supuestos(supuestos.length), `${supuestos.slice(0, 10).map((c) => c.nombre || conGuiones(c.cuit ?? '')).join(', ')}${supuestos.length > 10 ? '…' : ''}. ${tl.supuestosArreglo}`) : ''}
    ${sinCuit ? `<p class="nota">${esc(caja.avisos.sinCuit(sinCuit))}</p>` : ''}</div>`;
}

/** Lo que hay que saber de la lista mientras se miran las fechas. */
export function avisoDeLista(e: EstadoPanel): string {
  const afuera = e.avisos.filter((a) => a.tipo === 'no-cierra' || a.tipo === 'prefijo' || a.tipo === 'largo').length;
  const supuestos = e.clientes.filter((c) => c.supuesto).length;
  if (!afuera && !supuestos) return '';
  // En un renglón: en una ventanita tan baja, un cartel taparía las fechas. El detalle está en la lista.
  const texto = [afuera && tl.afuera(afuera), supuestos && tl.sinCondicion(supuestos)].filter(Boolean).join(' ');
  return `<div class="sub" role="status"><span>${esc(texto)}</span>${enlace('cambiar', tl.revisar)}</div>`;
}

const renglon = (texto: string, botones: string): string => `<div class="lado"><p class="nota">${esc(texto)}</p>${botones}</div>`;

export function htmlAjustes(e: EstadoPanel): string {
  const { a } = e;
  const hay = e.clientes.length > 0;
  if (a.confirmando)
    return `${cabecera(tx.titulo, 'cerrar-ajustes', '', true)}<div class="cu"><p>${esc(tx.confirmar)}</p><div class="pila">${boton('borrar-todo', tx.siBorrar, 'peligro')}${boton('no-confirmar', tx.no, 'linea')}</div></div>`;
  return `${cabecera(tx.titulo, 'cerrar-ajustes')}<div class="cu">
    <h2 id="h-min">${esc(tx.bloquear)}</h2><div class="seg" role="group" aria-labelledby="h-min">${MINUTOS.map((m) => `<button type="button" data-accion="minutos" data-min="${m}" aria-pressed="${a.minutos === m}">${esc(tx.minutos(m))}</button>`).join('')}</div>
    <h2>${esc(tx.copia)}</h2>${renglon(tx.copiaTexto, (hay ? boton('guardar-copia', tx.guardar, 'linea ch') : '') + boton('recuperar', tx.recuperar, 'linea ch'))}${reemplazo(e)}
    <h2>${esc(tx.pacioli)}</h2>${a.modo === 'pacioli' ? renglon(tx.pacioliConectado, boton('desconectar', tx.desconectar, 'linea ch')) : renglon(tx.pacioliTexto, boton('conectar', tx.conectar, 'linea ch'))}
    <h2>${esc(tx.lista)}</h2>${renglon(hay ? ta.guardada(e.clientes.length, diaDe(e.lista?.modificadaEl ?? 0)) : tx.sinLista, boton('cambiar', hay ? tx.cambiar : tx.pegar, 'linea ch'))}
    ${interruptorSync(e)}<p class="nota">${esc(privacidad(e))}</p>
    <h2>${esc(tx.portal)}</h2>${renglon(tx.portalTexto, boton('ver-portal', tx.verPortal, 'linea ch'))}
    ${a.activada || Object.keys(a.accesos).length ? enlace('confirmar', tx.borrar, '', 'baja') : ''}</div>`;
}
