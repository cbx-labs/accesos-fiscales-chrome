// Buscar un cliente: qué le vence, de qué norma sale la fecha y el aviso listo para mandarle.
import { conGuiones, type Cliente } from '../compartido/lib/vencimientos/cartera';
import { resumen } from '../compartido/lib/vencimientos/caja';
import { esc, etiqueta } from '../compartido/lib/vencimientos/estado';
import { dmy } from '../compartido/lib/vencimientos/fechas';
import { hueco } from '../compartido/lib/vencimientos/papel';
import { rotulo } from '../compartido/lib/vencimientos/rotulos';
import { calendarios, faltantesDe, loQueViene, type EstadoPanel, type LoQueViene } from './estado-panel';
import { boton, cabecera } from './piezas';
import { cliente as t } from './textos';
import { coincide } from './vista-comun';
import { cartelCopia, renglon } from './vista-mes';

const TOPE = 50;
export const buscar = (clientes: readonly Cliente[], texto: string): Cliente[] => clientes.filter((c) => coincide(c, texto));

function ficha(c: Cliente, viene: LoQueViene | undefined, e: EstadoPanel): string {
  const cuit = conGuiones(c.cuit ?? '');
  const suyos = viene?.vencimientos.map((v) => {
    const n = viene.cal.normas[v.fila.norma];
    return renglon(v, n ? `<span><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.titulo)}</a></span>` : '', e.hoy);
  });
  const mes = viene?.mes ?? e.mes;
  const cal = viene?.cal ?? calendarios(e).find((x) => mes.startsWith(String(x.anio)));
  const faltan = cal ? faltantesDe([c], mes, cal).map((f) => hueco(f, { mes, modo: 'uno' }, cal)).join('') : '';
  return `<div class="ficha"><div class="quien"><b>${esc(etiqueta(c))}</b><span>${c.nombre ? `${cuit} · ` : ''}${esc(resumen(c))}</span></div>${
    suyos ? suyos.join('') : `<p class="nada">${esc(t.sinFechas)}</p>`
  }${faltan}${suyos ? boton('copiar-aviso', t.copiar, 'linea', `data-cuit="${c.cuit}"`) : ''}</div>`;
}

function fila(c: Cliente, viene: LoQueViene | undefined): string {
  const [v] = viene?.vencimientos ?? [];
  const proximo = v ? `${dmy(v.fila.vence).slice(0, 5)} · ${rotulo(v)}` : t.sinFechas;
  return `<button type="button" class="fila" id="c${c.cuit}" data-abrir="${c.cuit}" title="${esc(etiqueta(c))}: ${esc(proximo)}"><b>${esc(etiqueta(c))}</b><span>${esc(proximo)}</span></button>`;
}

export function htmlResultados(e: EstadoPanel): string {
  const hallados = buscar(e.clientes, e.buscado);
  if (!hallados.length) return `<p class="nada">${esc(t.ninguno)}</p>`;
  const visibles = hallados.slice(0, TOPE);
  const viene = loQueViene(visibles, e);
  const lista = visibles.map((c) => (visibles.length === 1 || c.cuit === e.abierto ? ficha(c, viene.get(c), e) : fila(c, viene.get(c)))).join('');
  return lista + (hallados.length > TOPE ? `<p class="nota">${esc(t.hayMas(hallados.length - TOPE))}</p>` : '');
}

export const htmlClientes = (e: EstadoPanel): string =>
  `${cabecera(t.titulo, 'volver-mes')}<div class="cu">${cartelCopia(e)}<input type="search" id="buscar" class="in" autocomplete="off" spellcheck="false" placeholder="${esc(t.buscar)}" aria-label="${esc(t.buscar)}" value="${esc(e.buscado)}"><div id="resultados">${htmlResultados(e)}</div></div>`;
