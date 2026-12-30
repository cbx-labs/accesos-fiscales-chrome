// La caja de la izquierda: pegar la lista, corregirla o mirar un solo CUIT.
import { caja as t } from '../../data/herramientas';
import { conGuiones, nombreProvincia, PROVINCIAS, type Aviso, type Cliente, type Obligacion } from './cartera';
import { baldosa, calendarioDe, esc, icono, rico, type Estado, type TipoUno } from './estado';
import { mayuscula, MESES, nombreMes } from './fechas';

const boton = (clase: string, datos: string, texto: string): string => `<button type="button" class="${clase}" ${datos}>${texto}</button>`;
const opcion = (datos: string, activa: boolean, texto: string): string => `<button type="button" ${datos} aria-pressed="${activa}">${esc(texto)}</button>`;

/** «IVA · Ganancias (cierre junio) · Convenio»: qué paga el cliente. */
export function resumen(c: Cliente): string {
  const i = t.editor.impuestos;
  const partes = [
    c.ob.mono && i.mono,
    c.ob.iva && i.iva,
    c.ob.auto && i.auto,
    c.ob.gan && (c.sociedad ? t.resumen.ganancias(nombreMes(c.cierre)) : i.gan),
    c.ib === 'cm' ? t.resumen.convenio : c.ib && t.resumen.iibb(nombreProvincia(c.ib)),
    c.ob.f931 && i.f931,
    c.ob.casas && i.casas,
  ].filter(Boolean);
  return partes.join(' · ') || t.sinImpuestos;
}

function editor(e: Estado, c: Cliente, i: number): string {
  const cal = calendarioDe(e);
  const conFechas = new Set(cal?.filas.filter((f) => f.impuesto === 'iibb' && f.periodo.startsWith(String(cal.anio))).map((f) => f.jurisdiccion));
  const obligaciones: Obligacion[] = c.sociedad ? ['iva', 'gan', 'f931', 'casas'] : ['mono', 'iva', 'auto', 'gan', 'f931', 'casas'];
  const provincias = PROVINCIAS.map(
    (p) => `<option value="${p.codigo}" ${c.ib === p.codigo ? 'selected' : ''}>${esc(p.nombre + (cal && !conFechas.has(p.codigo) ? t.editor.sinCalendario(cal.anio) : ''))}</option>`,
  ).join('');
  const cierre = c.sociedad && c.ob.gan;
  return `<div class="edit"><div class="chips">${obligaciones
    .map((ob) => `<button type="button" class="chip" data-ob="${ob}" data-i="${i}" aria-pressed="${c.ob[ob]}">${esc(t.editor.impuestos[ob])}</button>`)
    .join('')}</div><div class="${cierre ? 'dos' : ''}"><div><label class="lab" for="hv-ib${i}">${esc(t.editor.ingresosBrutos)}</label><select id="hv-ib${i}" data-ib="${i}"><option value="">${esc(t.editor.noPaga)}</option><option value="cm" ${c.ib === 'cm' ? 'selected' : ''}>${esc(t.editor.convenio)}</option>${provincias}</select></div>${
    cierre
      ? `<div><label class="lab" for="hv-ci${i}">${esc(t.editor.cierre)}</label><select id="hv-ci${i}" data-cierre="${i}">${MESES.map((m, k) => `<option value="${k + 1}" ${c.cierre === k + 1 ? 'selected' : ''}>${mayuscula(m)}</option>`).join('')}</select></div>`
      : ''
  }</div></div>`;
}

function aviso(a: Aviso, i: number): string {
  const x = t.avisos;
  const sacar = boton('mbtn', `data-sacar="${i}"`, esc(x.sacarlo));
  const armar = (titulo: string, texto: string, botones = '', pieza = baldosa('t-rosa', 'alerta')): string =>
    `<div class="aviso">${pieza}<div><b>${esc(titulo)}</b> ${esc(texto).replace(/\d{2}-\d{8}-\d/g, '<span class="nb">$&</span>')}${botones ? `<div class="acciones">${botones}</div>` : ''}</div></div>`;
  switch (a.tipo) {
    case 'no-cierra': {
      const usar = a.dv === null ? '' : boton('mbtn', `data-corregir="${i}"`, esc(x.usar(conGuiones(a.cuit.slice(0, 10) + a.dv))));
      return armar(x.noCierra(a.nombre || x.unCliente), x.noCierraTexto(conGuiones(a.cuit), a.dv), usar + sacar);
    }
    case 'prefijo':
      return armar(x.prefijo(conGuiones(a.cuit)), x.prefijoTexto(a.cuit.slice(0, 2)), sacar);
    case 'repetido':
      return armar(x.repetido(a.nombre), x.repetidoTexto, '', baldosa('t-peri', 'repetido'));
    case 'largo':
      return armar(x.largo(a.numeros), x.largoTexto(a.renglon.slice(0, 60)), sacar);
    case 'sin-cuit':
      return '';
  }
}

export const teclado = (digito: number | null): string =>
  Array.from({ length: 10 }, (_, i) => `<button type="button" data-digito="${i}" aria-pressed="${digito === i}" aria-label="${esc(t.uno.terminadoEn(i))}">${i}</button>`).join('');

function unSoloCuit(e: Estado): string {
  const u = e.uno;
  const tipos: TipoUno[] = ['mono', 'ri', 'soc'];
  return `<div class="bloque"><label class="lab" for="hv-cuit">${esc(t.uno.etiqueta)}</label><input type="text" id="hv-cuit" class="ph-no-capture" inputmode="numeric" autocomplete="off" placeholder="${esc(t.uno.muestra)}" value="${esc(u.texto)}" aria-describedby="hv-cuit-error" aria-invalid="${u.error !== ''}"><p class="error" id="hv-cuit-error" role="alert" ${u.error ? '' : 'hidden'}>${esc(u.error)}</p></div>
    <div class="pad">${teclado(u.cliente?.digito ?? null)}</div>
    <div class="bloque"><span class="lab">${esc(t.uno.queEs)}</span><div class="seg" role="group" aria-label="${esc(t.uno.queEs)}">${tipos.map((x) => opcion(`data-tipo="${x}"`, u.tipo === x, t.uno.tipos[x])).join('')}</div></div>
    ${u.cliente ? editor(e, u.cliente, -1) : ''}`;
}

const pegarLista = (e: Estado): string => `<div class="bloque"><label class="lab" for="hv-lista">${esc(t.pegar.etiqueta)}</label><textarea id="hv-lista" class="ph-no-capture" spellcheck="false" autocomplete="off" placeholder="${esc(t.pegar.vacio)}" aria-describedby="hv-lista-error">${esc(e.borrador)}</textarea>
    <p class="nota">${rico(t.pegar.ayuda)}</p><p class="error" id="hv-lista-error" role="alert" hidden></p>
    <div class="acciones">${boton('boton chico', 'data-accion="leer"', esc(t.pegar.leer))}${boton('boton chico linea', 'data-accion="ejemplo"', esc(t.pegar.volver))}</div></div>`;

function cartera(e: Estado): string {
  const sinCuit = e.avisos.filter((a) => a.tipo === 'sin-cuit').length;
  const supuestos = e.clientes.filter((c) => c.supuesto).length;
  const avisos = [
    ...e.avisos.map(aviso),
    supuestos ? `<div class="aviso">${baldosa('t-peri', 'lapiz')}<div><b>${esc(t.avisos.sinTipo(supuestos))}</b> ${esc(t.avisos.sinTipoTexto)}</div></div>` : '',
    sinCuit ? `<p class="nota">${esc(t.avisos.sinCuit(sinCuit))}</p>` : '',
  ].join('');
  const clientes = e.clientes
    .map((c, i) => {
      const abierto = e.abierto === i;
      const cuit = conGuiones(c.cuit ?? '');
      return `<div class="cli"><div class="cli-f"><span class="dig" title="${esc(t.ultimoNumero)}">${c.digito}</span><div><b>${esc(c.nombre || cuit)}</b><small>${c.nombre ? `${cuit}<br>` : ''}${esc(resumen(c))}${c.supuesto ? ` <em>${esc(t.supuesto)}</em>` : ''}</small></div><button type="button" class="mbtn" data-editar="${i}" aria-expanded="${abierto}">${esc(abierto ? t.listo : t.cambiar)}</button></div>${
        abierto ? `${editor(e, c, i)}<div class="quitar">${boton('mbtn', `data-quitar="${i}"`, icono('sacar') + esc(t.sacarDeLaLista))}</div>` : ''
      }</div>`;
    })
    .join('');
  return `<div class="ejemplo"><div><b>${esc(e.ejemplo ? t.ejemploTitulo : t.leidos(e.clientes.length))}</b><span>${esc(e.ejemplo ? t.ejemploBajada : t.leidosBajada)}</span></div>${boton('boton chico', 'data-accion="pegar"', esc(e.ejemplo ? t.pegarMiLista : t.cambiarla))}</div>
    ${avisos ? `<div class="avisos">${avisos}</div>` : ''}
    ${e.clientes.length ? `<details class="clientes" ${e.listaAbierta ? 'open' : ''}><summary>${esc(t.revisar(e.clientes.length))} ${icono('abajo')}</summary><div>${clientes}</div></details>` : ''}`;
}

export function htmlCaja(e: Estado): string {
  const modos = `<div class="seg" role="group" aria-label="${esc(t.modos.etiqueta)}">${opcion('data-modo="cartera"', e.modo === 'cartera', t.modos.cartera)}${opcion('data-modo="uno"', e.modo === 'uno', t.modos.uno)}</div>`;
  const cuerpo = e.modo === 'uno' ? unSoloCuit(e) : e.pegando ? pegarLista(e) : cartera(e);
  return `${modos}${cuerpo}<p class="priv">${icono('candado')}<span>${esc(t.privacidad)}</span></p>`;
}
