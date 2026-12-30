// El mes: lo próximo arriba, lo que ya pasó abajo.
import { mesConfirmado, vencimientosDelMes, type Vencimiento } from '../compartido/lib/vencimientos/calendario';
import { papel, sinFechas } from '../compartido/data/herramientas';
import { agrupar, calendarioDe, esc, etiqueta } from '../compartido/lib/vencimientos/estado';
import { diaLargo, dmy, mayuscula, nombreDia, nombreMes, numeroDia } from '../compartido/lib/vencimientos/fechas';
import { hueco, motivoSinCalendario, posibleCambio, salidas, vacio } from '../compartido/lib/vencimientos/papel';
import { rotulo } from '../compartido/lib/vencimientos/rotulos';
import { faltantesDe, mesesDe, type EstadoPanel } from './estado-panel';
import { boton, cartel, diaDe, enlace, horaDe, interruptor } from './piezas';
import { aviso as ta, mes as t } from './textos';
import { colorDe } from './vista-comun';
import { avisoDeLista } from './vista-lista';

/** Un renglón de la maqueta: el día, el color del impuesto, qué vence y debajo el detalle (ya escapado). */
export const renglon = (v: Vencimiento, detalle: string, hoy: string): string =>
  `<div class="v${v.fila.vence === hoy ? ' hoy' : ''}"><div class="dia"><small>${v.fila.vence === hoy ? esc(t.hoy) : nombreDia(v.fila.vence).slice(0, 3)}</small>${numeroDia(v.fila.vence)}</div><div class="vt"><b><i class="t-${colorDe(v)}"></i>${esc(rotulo(v))}</b>${detalle}</div></div>`;

/** Una línea por vencimiento; los clientes se ven al tocarla. */
function porDia(vs: readonly Vencimiento[], hoy: string): string {
  return [...agrupar(vs, (v) => `${v.fila.vence}|${rotulo(v)}`).values()]
    .map((xs) => {
      const [v] = xs;
      if (!v) return '';
      const dia = v.fila.vence === hoy ? `<b class="es-hoy">${esc(t.hoy)}</b>` : dmy(v.fila.vence).slice(0, 5);
      return `<details class="vf"><summary class="f"><span class="dia-c">${dia}</span><i class="t-${colorDe(v)}"></i><span class="n" title="${esc(rotulo(v))}">${esc(rotulo(v))}</span><span class="d">${esc(t.cuantos(xs.length))}</span></summary><p class="nota">${xs.map((x) => esc(etiqueta(x.cliente))).join(', ')}</p></details>`;
    })
    .join('');
}

export const cartelCopia = (e: EstadoPanel): string =>
  e.copiaDel === null ? '' : cartel('', t.copiaDel(diaDe(e.copiaDel), horaDe(e.copiaDel)), boton('reintentar', t.reintentar, 'chico linea'));

export function htmlMes(e: EstadoPanel): string {
  const cal = calendarioDe(e);
  if (!cal) return `<div class="cu">${cartelCopia(e)}${motivoSinCalendario(e.lectura)}</div>`;
  const meses = mesesDe(e);
  const lugar = meses.indexOf(e.mes);
  const flecha = (a: number, texto: string, trazo: string): string =>
    `<button type="button" id="ir${a}" class="flecha" data-mes="${meses[lugar + a] ?? ''}" aria-label="${esc(texto)}" ${meses[lugar + a] ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trazo}"/></svg></button>`;
  const titulo = `${mayuscula(nombreMes(Number(e.mes.slice(5))))} ${cal.anio}`;
  const cabeza = (bajada: string): string =>
    `<div class="mes"><h1>${esc(titulo)}</h1>${flecha(-1, t.anterior, 'm14 6-6 6 6 6')}${flecha(1, t.siguiente, 'm10 6 6 6-6 6')}</div>${bajada ? `<div class="sub"><span>${esc(bajada)}</span>${enlace('por-cliente', t.porCliente)}</div>` : ''}`;
  if (!mesConfirmado(cal, e.mes)) {
    const x = sinFechas.mesSinConfirmar;
    return `<div class="cu">${cartelCopia(e)}${cabeza('')}${vacio(x.titulo(titulo), x.parrafos(diaLargo(cal.vigenteHasta)), salidas)}</div>`;
  }

  const v = vencimientosDelMes(e.clientes, e.mes, cal);
  const vienen = v.filter((x) => x.fila.vence >= e.hoy);
  const pasaron = v.filter((x) => x.fila.vence < e.hoy);
  const nada = v.length ? t.nadaPorDelante : papel.nadaEnElMes(nombreMes(Number(e.mes.slice(5))));
  const faltan = faltantesDe(e.clientes, e.mes, cal).map((f) => hueco(f, { mes: e.mes, modo: 'cartera' }, cal)).join('');
  return `<div class="cu">${cartelCopia(e)}${cabeza(t.resumen(e.clientes.length, v.length))}${avisoDeLista(e)}
    ${porDia(vienen, e.hoy) || `<p class="nada">${esc(nada)}</p>`}
    ${faltan}
    ${interruptor('avisar', e.avisar, ta.interruptor, ta.interruptorTexto)}
    ${pasaron.length ? `<section class="pasaron"><h2>${esc(t.yaPasaron)}</h2>${porDia(pasaron, e.hoy)}</section>` : ''}
    ${posibleCambio(e.mes, dmy(cal.revisadoEl))}</div>`;
}
