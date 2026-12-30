// El papel de la derecha: el mes, el día que más se junta, qué vence y de dónde sale cada fecha.
import { huecos, organismos, papel as t, sinFechas } from '../../data/herramientas';
import { faltantesDelMes, mesConfirmado, vencimientosDelMes, type Calendario, type Faltante, type Vencimiento } from './calendario';
import { conGuiones, type Cliente } from './cartera';
import { agrupar, baldosa, calendarioDe, clientesDe, esc, etiqueta, icono, rico, type Estado } from './estado';
import { claveMes, diaLargo, diaSemana, dmy, mayuscula, MESES, nombreDia, nombreMes, numeroDia, sumaDias } from './fechas';
import type { Lectura } from './lectura';
import { GRUPOS, grupoDe, letrasDeNormas, nombreFaltante, rotulo } from './rotulos';

const ISO = '<svg viewBox="0 0 344 344" aria-hidden="true"><use href="#hv-iso"/></svg>';

const sello = (vale: boolean, titulo: string, linea: string): string => `<div class="sello ${vale ? '' : 'no'}"><b>${esc(titulo)}</b><span>${esc(linea)}</span></div>`;
const cabecera = (titulo: string, bajada: string, marca: string): string =>
  `<div class="p-cab"><div class="kicker">${ISO}<span><span class="solo-grande">${esc(t.tipo)} · </span>${esc(t.nombre)}</span></div>${marca}<h2>${esc(titulo)}</h2>${bajada ? `<p>${esc(bajada)}</p>` : ''}</div>`;
const afuera = (url: string, texto: string, clase = 'sub'): string => `<a class="${clase}" target="_blank" rel="noopener" href="${esc(url)}">${esc(texto)}</a>`;

// --- Sin fechas: nunca una vieja en su lugar ---
export const salidas = `${afuera(organismos.arca.url, sinFechas.agendaArca, 'boton chico')}${afuera(organismos.comision.url, sinFechas.comisionArbitral, 'boton chico linea')}`;
export const vacio = (titulo: string, parrafos: readonly string[], botones = ''): string =>
  `<div class="vacio-p"><h3>${esc(titulo)}</h3>${parrafos.map((p) => `<p>${esc(p)}</p>`).join('')}${botones ? `<div class="acciones">${botones}</div>` : ''}</div>`;

/** Qué decir cuando no hay calendario, sin la cabecera del papel: también lo usa la extensión de Chrome. */
export function motivoSinCalendario(l: Lectura): string {
  switch (l.tipo) {
    case 'vencido':
      return vacio(sinFechas.vencido.titulo, sinFechas.vencido.parrafos(diaLargo(l.hasta)), salidas);
    case 'sin-calendario':
      return vacio(sinFechas.sinCalendario.titulo(l.anio), sinFechas.sinCalendario.parrafos, salidas);
    case 'sin-conexion':
      return vacio(
        sinFechas.sinConexion.titulo,
        sinFechas.sinConexion.parrafos,
        `<button type="button" class="boton chico" data-accion="reintentar">${esc(sinFechas.sinConexion.reintentar)}</button>${afuera(organismos.arca.url, sinFechas.agendaArca, 'boton chico linea')}`,
      );
    default:
      return vacio(sinFechas.leyendo.titulo, [sinFechas.leyendo.texto]);
  }
}

function sinCalendario(e: Estado): string {
  const l = e.lectura;
  switch (l.tipo) {
    case 'vencido':
      return cabecera(t.nombre, '', sello(false, t.sello.vencido, t.sello.llegaba(dmy(l.hasta)))) + motivoSinCalendario(l);
    case 'sin-calendario':
      return cabecera(String(l.anio), '', sello(false, t.sello.sinDatos, t.sello.sinCalendario(l.anio))) + motivoSinCalendario(l);
    case 'sin-conexion':
      return cabecera(t.nombre, '', sello(false, t.sello.sinDatos, t.sello.sinConexion)) + motivoSinCalendario(l);
    default:
      return cabecera(t.nombre, '', '') + motivoSinCalendario(l);
  }
}

// --- Las partes del mes ---
function tiraDeMeses(e: Estado, cal: Calendario): string {
  const anios = e.lectura.tipo === 'ok' ? e.lectura.calendarios.map((c) => c.anio) : [];
  const selector =
    anios.length > 1
      ? `<div class="seg anios" role="group" aria-label="${esc(t.meses.anios)}">${anios.map((a) => `<button type="button" data-anio="${a}" aria-pressed="${a === cal.anio}">${a}</button>`).join('')}</div>`
      : '';
  return `${selector}<div class="m12" role="group" aria-label="${esc(t.meses.etiqueta(cal.anio))}">${MESES.map((m, i) => {
    const clave = claveMes(cal.anio, i + 1);
    return `<button type="button" data-mes="${clave}" aria-pressed="${clave === e.mes}" aria-label="${m} de ${cal.anio}"><span class="largo">${mayuscula(m.slice(0, 3))}</span><span class="corto">${m.charAt(0).toUpperCase()}</span></button>`;
  }).join('')}</div>`;
}

function cargaPorDia(porDia: Map<string, Vencimiento[]>): string {
  const dias = [...porDia.keys()];
  const [primero, ultimo] = [dias[0], dias.at(-1)];
  if (!primero || !ultimo) return '';
  const max = Math.max(...[...porDia.values()].map((v) => v.length));
  const pico = dias.find((d) => porDia.get(d)?.length === max) ?? primero;
  const grupos = GRUPOS.filter((g) => [...porDia.values()].some((v) => v.some((x) => grupoDe(x) === g)));
  const columnas: string[] = [];
  for (let d = primero; d <= ultimo; d = sumaDias(d, 1)) {
    const v = porDia.get(d);
    const finde = [0, 6].includes(diaSemana(d));
    if (!v) {
      if (!finde) columnas.push(`<span><i class="vacio"></i><span class="d">${numeroDia(d)}</span></span>`);
      continue;
    }
    const pila = grupos
      .map((g) => [g, v.filter((x) => grupoDe(x) === g).length] as const)
      .filter(([, n]) => n)
      .map(([g, n]) => `<i class="t-${g}" style="flex:${n}"></i>`)
      .join('');
    columnas.push(
      `<a href="#hv-d-${d}" data-ir="hv-d-${d}" class="${d === pico ? 'top' : ''}" aria-label="${nombreDia(d)} ${numeroDia(d)}: ${esc(t.vencimientos(v.length))}"><span class="n">${v.length}</span><span class="pila" style="height:${Math.round((v.length / max) * 78)}%">${pila}</span><span class="d">${numeroDia(d)}</span></a>`,
    );
  }
  return `<div class="carga"><h3>${rico(t.pico(`${nombreDia(pico)} ${numeroDia(pico)}`, max))}</h3><div class="barras">${columnas.join('')}</div><div class="leyenda">${grupos.map((g) => `<span><i class="t-${g}"></i>${esc(t.grupos[g])}</span>`).join('')}</div></div>`;
}

function listaPorDia(porDia: Map<string, Vencimiento[]>, cal: Calendario, letras: Map<string, string>, uno: boolean): string {
  return [...porDia]
    .map(([d, vs]) => {
      const porRotulo = agrupar(vs, rotulo);
      const obligaciones = [...porRotulo]
        .map(([r, xs]) => {
          const primero = xs[0];
          if (!primero) return '';
          const norma = primero.fila.norma;
          const fuente = t.fuentes.referencia(letras.get(norma) ?? '', cal.normas[norma]?.titulo ?? '');
          return `<div class="ob"><i class="t-${grupoDe(primero)}"></i><div><b>${esc(r)}</b>${uno ? '' : `<p>${esc(xs.map((x) => etiqueta(x.cliente)).join(', '))}</p>`}</div><a class="ref" href="#hv-r-${letras.get(norma)}" data-ir="hv-r-${letras.get(norma)}" title="${esc(cal.normas[norma]?.titulo ?? '')}" aria-label="${esc(fuente)}">${letras.get(norma)}</a></div>`;
        })
        .join('');
      const dia = nombreDia(d);
      return `<div class="dia" id="hv-d-${d}"><div class="f"><span class="largo">${dia}</span><span class="corto">${dia.slice(0, 3)}</span><b>${numeroDia(d)}</b></div><div>${obligaciones}</div></div>`;
    })
    .join('');
}

const listaPorCliente = (clientes: readonly Cliente[], v: readonly Vencimiento[]): string =>
  clientes
    .map((c, i) => {
      const suyos = v.filter((x) => x.cliente === c);
      const renglones = suyos.map((x) => `<li><b>${nombreDia(x.fila.vence).slice(0, 3)} ${dmy(x.fila.vence).slice(0, 5)}</b><span>${esc(rotulo(x))}</span></li>`).join('');
      return `<div class="ccli"><div class="ccli-h"><div><span class="dig">${c.digito}</span><b>${esc(etiqueta(c))}</b></div>${suyos.length ? `<button type="button" class="mbtn no-imp" data-aviso="${i}">${icono('copiar')}${esc(t.copiarAviso)}</button>` : ''}</div><ul>${renglones || `<li class="nada">${esc(t.nadaDelCliente)}</li>`}</ul></div>`;
    })
    .join('');

export function hueco(f: Faltante, e: Pick<Estado, 'mes' | 'modo'>, cal: Calendario): string {
  const mes = Number(e.mes.slice(5));
  const donde = f.impuesto === 'iibb' || f.impuesto === 'iibbdj' ? organismos.provincias[f.jurisdiccion ?? ''] : f.impuesto === 'cm03' || f.impuesto === 'cm05' ? organismos.comision : organismos.arca;
  const porque = f.otrosMeses ? huecos.hayOtrosMeses(cal.anio, nombreMes(mes), f.impuesto === 'iibb' && mes <= 2) : huecos.noCargado(cal.anio);
  const quienes = e.modo === 'uno' ? '' : `: ${huecos.aQuienes(f.clientes.map(etiqueta))}`;
  return `<div class="hueco">${baldosa('t-rosa', 'alerta')}<div><b>${esc(huecos.sinFecha(nombreFaltante(f)))}</b> ${esc(`${porque} ${huecos.aOjo}${quienes}.`)} ${donde ? `${afuera(donde.url, huecos.consultala(donde.nombre))}.` : esc(huecos.enRentas)}</div></div>`;
}

export function posibleCambio(mes: string, revisado: string): string {
  const c = huecos.cambios[mes] ?? huecos.cambios[mes.slice(0, 4)];
  return c ? `<div class="hueco">${baldosa('t-peri', 'mueve')}<div><b>${esc(c.titulo)}</b> ${rico(c.texto(revisado))}</div></div>` : '';
}

const exportar = `<div class="p-sec no-imp"><div class="acciones"><button type="button" class="boton chico" data-accion="calendario">${icono('calendario')}${esc(t.exportar.calendario)}</button><button type="button" class="boton chico linea" data-accion="excel">${icono('copiar')}${esc(t.exportar.excel)}</button><button type="button" class="boton chico linea" data-accion="imprimir">${icono('imprimir')}${esc(t.exportar.imprimir)}</button></div></div>`;

const fuentes = (letras: Map<string, string>, cal: Calendario, revisado: string): string =>
  `<div class="p-sec"><h3>${esc(t.fuentes.titulo)}</h3><ul class="refs">${[...letras]
    .map(([clave, letra]) => {
      const n = cal.normas[clave];
      return n ? `<li id="hv-r-${letra}"><span class="ref">${letra}</span><div><b>${esc(n.titulo)}.</b> ${esc(n.detalle)} ${afuera(n.url, t.fuentes.ver)}</div></li>` : '';
    })
    .join('')}</ul><p class="nota">${rico(t.fuentes.nota(revisado))}</p></div>`;

function vista(e: Estado): string {
  const opcion = (v: Estado['vista'], texto: string): string => `<button type="button" data-vista="${v}" aria-pressed="${e.vista === v}">${esc(texto)}</button>`;
  const titulo = e.vista === 'dia' ? t.porDia.titulo : t.porCliente.titulo;
  return `<div class="vista"><h3>${esc(titulo)}</h3><div class="seg" role="group" aria-label="${esc(titulo)}">${opcion('dia', t.porDia.boton)}${opcion('cliente', t.porCliente.boton)}</div></div>`;
}

export function htmlPapel(e: Estado): string {
  const cal = calendarioDe(e);
  if (!cal) return sinCalendario(e);
  const uno = e.modo === 'uno';
  const clientes = clientesDe(e);
  const mes = nombreMes(Number(e.mes.slice(5)));
  const titulo = `${mayuscula(mes)} ${cal.anio}`;
  const revisado = dmy(cal.revisadoEl);
  const tira = tiraDeMeses(e, cal);

  if (!mesConfirmado(cal, e.mes)) {
    const x = sinFechas.mesSinConfirmar;
    return `${cabecera(titulo, '', sello(false, t.sello.sinDatos, t.sello.llegaba(dmy(cal.vigenteHasta))))}<div class="p-c">${tira}</div>${vacio(x.titulo(titulo), x.parrafos(diaLargo(cal.vigenteHasta)), salidas)}`;
  }
  const vigente = sello(true, t.sello.vigente, t.sello.revisado(revisado));
  const [primero] = clientes;
  if (!primero) {
    const x = uno ? t.sinNumero : t.sinClientes;
    const ejemplo = uno ? '' : `<button type="button" class="boton chico linea" data-accion="ejemplo">${esc(t.sinClientes.boton)}</button>`;
    return `${cabecera(titulo, '', vigente)}<div class="p-c">${tira}</div>${vacio(x.titulo, [x.texto], ejemplo)}`;
  }

  const v = vencimientosDelMes(clientes, e.mes, cal);
  const porDia = agrupar(v, (x) => x.fila.vence);
  const letras = letrasDeNormas(v);
  const bajada = uno ? t.resumenUno(primero.cuit ? conGuiones(primero.cuit) : t.terminadoEn(primero.digito), v.length) : t.resumenCartera(clientes.length, v.length, porDia.size);
  const cuerpo = !v.length ? `<p class="txt">${esc(t.nadaEnElMes(mes))}</p>` : uno || e.vista === 'dia' ? listaPorDia(porDia, cal, letras, uno) : listaPorCliente(clientes, v);
  const avisos = faltantesDelMes(clientes, e.mes, cal).map((f) => hueco(f, e, cal)).join('') + posibleCambio(e.mes, revisado);
  return `${cabecera(titulo, bajada, vigente)}<div class="p-c">${tira}${!uno && clientes.length > 1 ? cargaPorDia(porDia) : ''}</div>
    <div class="p-sec p-lista">${uno || !v.length ? '' : vista(e)}${cuerpo}</div>
    ${avisos ? `<div class="p-sec">${avisos}</div>` : ''}${v.length ? exportar + fuentes(letras, cal, revisado) : ''}`;
}
