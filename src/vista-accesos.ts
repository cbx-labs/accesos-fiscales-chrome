// Las pantallas de los accesos. Todo texto ajeno pasa por `esc`.
import { conGuiones } from '../compartido/lib/vencimientos/cartera';
import { esc } from '../compartido/lib/vencimientos/estado';
import { dmy } from '../compartido/lib/vencimientos/fechas';
import { rotulo } from '../compartido/lib/vencimientos/rotulos';
import { renglones, type EstadoAccesos, type Renglon } from './estado-accesos';
import { loQueViene, type EstadoPanel } from './estado-panel';
import { enOrden, fiscoDe, FISCOS, type Fisco } from './fiscos';
import { estado, ic, type Icono } from './iconos';
import { boton, cabecera, enlace } from './piezas';
import { coincide, colorDe, cortoDe } from './vista-comun';
import { alta as tl, bloqueada as tb, conectar as tc, edicion as te, huella as th, ida as ti, inicio as tn, lista as t } from './textos-accesos';

const TOPE = 50;
const USADOS = 3;
export const logo = (f: Fisco): string => `<img class="lg" src="fiscos/${f.logo}.svg" alt="">`;
const bal = (color: string, n: Icono): string => `<i class="bal ${color}">${ic(n)}</i>`;
const titulo = (color: string, n: Icono, h: string, p: string): string => `<div class="tit">${bal(color, n)}<h1>${esc(h)}</h1></div><p class="nota">${esc(p)}</p>`;
const error = (x: string): string => (x ? `<p class="error" role="alert">${esc(x)}</p>` : '');
/** Un usuario que es un CUIT se muestra con guiones; se copia y se completa sin ellos. */
const comoSeLee = (usuario: string): string => (/^\d{11}$/.test(usuario) ? conGuiones(usuario) : usuario);

// --- La lista ---
const deQuien = (r: Renglon, f: Fisco): string => `data-fisco="${f.id}" data-quien="${esc(r.quien)}" aria-haspopup="dialog" aria-label="${esc(t.irOVer(f.nombre, r.nombre))}"`;

function desplegado(r: Renglon, principal: Fisco | undefined, e: EstadoPanel): string {
  const otros = enOrden(r.fiscos).filter((f) => f !== principal);
  const cliente = e.clientes.find((c) => c.cuit === r.cuit);
  const vienen = cliente ? (loQueViene([cliente], e).get(cliente)?.vencimientos ?? []) : [];
  const proximos = [...vienen].sort((x, y) => x.fila.vence.localeCompare(y.fila.vence)).slice(0, 3);
  const cargando = r.pacioli !== null && e.a.fiscosPacioli[r.pacioli] === undefined;
  return `<div class="det">${otros.length ? `<div class="mat">${otros.map((f) => `<button type="button" ${deQuien(r, f)}>${logo(f)}${esc(f.nombre)}</button>`).join('')}</div>` : ''}${
    cargando ? `<p class="nota">${esc(t.buscandoFiscos)}</p>` : ''
  }<div class="sub"><span>${esc(t.proximo)}</span>${cliente ? enlace('ver-todo', t.verTodo, `data-quien="${esc(r.quien)}"`) : ''}${enlace('editar', t.editar, `data-quien="${esc(r.quien)}"`)}</div>${
    proximos.length
      ? `<div class="tira">${proximos.map((v) => `<div title="${esc(rotulo(v))}"><span><i class="t-${colorDe(v)}"></i>${dmy(v.fila.vence).slice(0, 5)}</span>${esc(cortoDe(v))}</div>`).join('')}</div>`
      : `<p class="nota">${esc(cliente ? t.sinFechas : t.fueraDeLista)}</p>`
  }</div>`;
}

function cliente(r: Renglon, e: EstadoPanel): string {
  const abierto = e.a.desplegado === r.quien;
  const [principal] = enOrden(r.fiscos);
  const quien = `data-quien="${esc(r.quien)}"`;
  return `<div class="cl${abierto ? ' ab' : ''}"><div class="f"><button type="button" class="n" data-accion="desplegar" ${quien} title="${esc(r.nombre)}">${esc(r.nombre)}</button>${
    principal
      ? `<button type="button" class="ent" title="${esc(principal.nombre)}" ${deQuien(r, principal)}>${logo(principal)}</button>`
      : `${estado('oro', 'llave', esc(t.sinClave))}${boton('cargar', t.cargar, 'linea ch', quien)}`
  }<button type="button" class="chev" id="d-${esc(r.quien)}" data-accion="desplegar" ${quien} aria-expanded="${abierto}" aria-label="${esc(t.desplegar(r.nombre))}">${ic('baja')}</button></div>${abierto ? desplegado(r, principal, e) : ''}</div>`;
}

export function htmlClientesAcceso(e: EstadoPanel): string {
  const { a } = e;
  const todos = renglones(a, e.clientes);
  const hallados = todos.filter((r) => coincide(r, a.buscado));
  if (!todos.length) return a.modo === 'pacioli' ? '' : `<div class="vacio"><b>${esc(t.vacia)}</b><p>${esc(t.vaciaTexto)}</p>${boton('agregar', t.agregar)}</div>`;
  if (!hallados.length) return `<p class="nada">${esc(t.ninguno)}</p>`;
  const usados = a.buscado ? [] : hallados.filter((r) => a.uso[r.quien]).sort((x, y) => (a.uso[y.quien] ?? 0) - (a.uso[x.quien] ?? 0)).slice(0, USADOS);
  const demas = hallados.filter((r) => !usados.includes(r));
  const visibles = demas.slice(0, TOPE);
  const filas = (rs: readonly Renglon[]): string => rs.map((r) => cliente(r, e)).join('');
  return `${usados.length ? `<h2>${esc(t.masUsados)}</h2>${filas(usados)}${demas.length ? `<h2>${esc(t.demas)}</h2>` : ''}` : ''}${filas(visibles)}${
    demas.length > TOPE ? `<p class="nota">${esc(t.hayMas(demas.length - TOPE))}</p>` : ''
  }`;
}

const htmlLista = (e: EstadoPanel): string => {
  const { a } = e;
  const conPacioli = a.modo === 'pacioli';
  return `<div class="cu">${error(a.error)}<div class="busca"><input type="search" id="buscar-acceso" class="in" autocomplete="off" spellcheck="false" placeholder="${esc(t.buscar)}" aria-label="${esc(t.buscar)}" value="${esc(a.buscado)}">${
    conPacioli ? '' : `<button type="button" class="red" data-accion="agregar" aria-label="${esc(t.agregar)}" title="${esc(t.agregar)}">${ic('mas')}</button>`
  }</div><div id="accesos-lista">${htmlClientesAcceso(e)}</div>${conPacioli ? `<p class="nota">${esc(tc.nota)}</p>` : ''}</div>`;
};

// --- El cartelito del logo: Ir o Ver ---
export function htmlCartelito(a: EstadoAccesos, nombre: string): string {
  const c = a.cartelito;
  const f = c && fiscoDe(c.fisco);
  if (!c || !f) return '';
  if (c.paso === 'ops')
    return `<div class="ops"><button type="button" data-accion="ir" ${f.ingreso ? '' : `title="${esc(t.sinCompletar)}"`}>${ic('ir')}${esc(t.ir)}</button><button type="button" data-accion="ver">${ic('ojo')}${esc(t.ver)}</button></div>`;
  if (c.paso === 'huella') return `<div class="ped" role="status">${bal('peri', 'dedo')}<span>${esc(t.pedido(f.nombre))}</span></div>`;
  if (c.paso === 'error' || !c.clave) return `<div class="ped" role="alert">${bal('oro', 'alerta')}<span>${esc(c.error)}</span></div>`;
  const dato = (que: string, id: 'usuario' | 'clave', valor: string): string =>
    `<dt>${esc(que)}</dt><dd title="${esc(valor)}">${esc(valor)}</dd>${boton('copiar', t.copiar, 'linea ch', `data-que="${id}" aria-label="${esc(t.copiarQue(que))}"`)}`;
  return `<div class="cred"><b>${logo(f)}<span>${esc(f.nombre)} · ${esc(nombre)}</span></b><dl>${dato(t.usuario, 'usuario', comoSeLee(c.clave.usuario))}${dato(t.clave, 'clave', c.clave.clave)}</dl></div>`;
}

// --- Las demás pantallas ---
export const htmlInicioAccesos = (e: EstadoPanel): string => {
  const op = (accion: string, color: string, n: Icono, h: string, p: string): string =>
    `<button type="button" class="op" data-accion="${accion}">${bal(color, n)}<span><b>${esc(h)}</b><span>${esc(p)}</span></span></button>`;
  return `<div class="cu"><h1>${esc(tn.titulo)}</h1>${op('conectar', 'menta', 'gente', tn.pacioli, tn.pacioliTexto)}${op('a-mano', 'peri', 'compu', tn.mano, tn.manoTexto)}${
    e.lista ? '' : enlace('solo-vencimientos', tn.soloVencimientos)
  }<p class="nota">${esc(tn.nota)}</p></div>`;
};

const htmlHuella = (a: EstadoAccesos): string => `${cabecera(tn.mano, 'volver-accesos')}<div class="cu">${titulo('peri', 'dedo', th.titulo, th.texto)}
  <div class="cartel"><p><b>${esc(th.sinClave)}</b> ${esc(th.sinClaveTexto)} ${esc(th.activando)}</p></div>${error(a.error)}${boton('activar', th.activar)}</div>`;

const htmlBloqueada = (a: EstadoAccesos): string => `<div class="cu">${titulo('gris', 'dedo', tb.titulo, tb.texto(a.minutos))}${error(a.error)}
  <div class="pila">${boton('desbloquear', tb.desbloquear)}${boton('ir-vencimientos', tb.vencimientos, 'linea')}</div></div>`;

const htmlConectar = (a: EstadoAccesos): string => `${cabecera(tn.pacioli, 'volver-accesos')}<div class="cu">${titulo('menta', 'gente', tc.titulo, tc.texto)}${error(a.error)}
  <div class="pila">${boton('iniciar-pacioli', tc.iniciar)}</div>${enlace('listo-pacioli', tc.listo, '', 'medio')}
  <div class="cartel lado"><p><b>${esc(tc.noLoUsas)}</b><br>${esc(tc.noLoUsasTexto)}</p>${boton('planes', tc.planes, 'linea ch')}</div></div>`;

function htmlAlta(a: EstadoAccesos): string {
  const f = a.form;
  if (!f) return '';
  const nuevo = f.tipo === 'nuevo';
  const campo = (id: string, etiqueta: string, valor: string, fijo: boolean, extra = ''): string =>
    `<div><label for="f-${id}">${esc(etiqueta)}</label><input class="in" id="f-${id}" data-campo="${id}" value="${esc(valor)}" autocomplete="off" spellcheck="false" ${fijo ? 'readonly' : ''} ${extra}></div>`;
  const elegido = fiscoDe(f.fisco);
  return `${cabecera(nuevo ? tl.nuevo : f.tipo === 'cambiar' ? tl.cambiar : tl.otroFisco, 'volver-alta')}<form class="cu" id="alta" novalidate><div class="par">${campo('nombre', tl.nombre, f.nombre, !nuevo)}${campo('cuit', tl.cuit, f.cuit, !nuevo, 'inputmode="numeric"')}
    <div><label for="f-fisco">${esc(tl.fisco)}</label><select class="in" id="f-fisco" data-campo="fisco" ${f.tipo === 'cambiar' ? 'disabled' : ''}>${enOrden(FISCOS.map((y) => y.id)).map((x) => `<option value="${x.id}" ${x.id === f.fisco ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
    ${campo('usuario', elegido?.cuit ? tl.usuario : tl.usuarioLibre, f.usuario, false, `placeholder="${esc(f.cuit)}"`)}</div>
    <label for="f-clave">${esc(tl.clave)}</label><div class="con"><input class="in" id="f-clave" data-campo="clave" type="${f.aLaVista ? 'text' : 'password'}" autocomplete="new-password" spellcheck="false"><button type="button" data-accion="ver-tipeada" aria-label="${esc(tl.verClave)}" aria-pressed="${f.aLaVista}">${ic('ojo')}</button></div>
    ${error(f.error)}<button type="submit" class="boton">${esc(tl.guardar)}</button></form>`;
}

function htmlEditar(e: EstadoPanel): string {
  const { a } = e;
  const r = renglones(a, e.clientes).find((x) => x.quien === a.editado);
  if (!r) return '';
  const mas = `<button type="button" class="red" data-accion="otro-fisco" aria-label="${esc(te.agregar)}" title="${esc(te.agregar)}">${ic('mas')}</button>`;
  const filas = enOrden(r.fiscos).map((f) => `<div class="f">${logo(f)}<span class="n">${esc(f.nombre)}</span><span class="d" aria-hidden="true">••••••••</span>${boton('cambiar-clave', te.cambiar, 'linea ch', `data-de="${f.id}" aria-label="${esc(`${te.cambiar} ${f.nombre}`)}"`)}</div>`);
  return `${cabecera(r.nombre, 'volver-lista', mas, a.confirmando)}<div class="cu">${
    a.confirmando
      ? `<p>${esc(te.confirmar(r.nombre))}</p><div class="pila">${boton('eliminar', te.siEliminar, 'peligro')}${boton('no-confirmar', te.no, 'linea')}</div>`
      : `${filas.join('') || `<p class="nada">${esc(te.sinClaves)}</p>`}${enlace('confirmar', te.eliminar, '', 'baja')}`
  }</div>`;
}

function htmlIda(a: EstadoAccesos): string {
  const f = a.ida && fiscoDe(a.ida.fisco);
  if (!a.ida || !f) return '';
  const x = ti.estados[a.ida.estado];
  const accion: Partial<Record<typeof a.ida.estado, string>> = {
    'no-completa': boton('ver-ida', ti.ver), 'no-encontrado': boton('ver-ida', ti.ver, 'linea'), 'sin-permiso': boton('permiso-ida', ti.permiso),
    rechazada: boton('corregir-ida', ti.corregir), 'sin-clave': boton('corregir-ida', ti.corregir), bloqueada: boton('volver-lista', tb.desbloquear),
    'sin-sesion': boton('iniciar-pacioli', tc.iniciar),
  };
  const icono: Record<typeof x.color, Icono> = { menta: 'llave', peri: 'ir', oro: 'alerta', rosa: 'alerta' };
  return `${cabecera(ti.entrar(f.nombre), 'volver-lista')}<div class="cu" role="status">${titulo(x.color, icono[x.color], x.titulo, x.texto(f.nombre, a.ida.nombre))}<div class="pila">${accion[a.ida.estado] ?? ''}</div></div>`;
}

/** Con cabecera propia: tapan las pestañas. `null`: va la lista (o lo que corresponda) debajo de las pestañas. */
export function htmlPantalla(e: EstadoPanel): string | null {
  const { a } = e;
  if (a.pantalla === 'conectar') return htmlConectar(a);
  if (a.pantalla === 'huella') return htmlHuella(a);
  if (a.pantalla === 'ida' && a.ida) return htmlIda(a);
  // Lo que muestra o cambia claves a mano, sólo con la extensión abierta.
  if (a.modo !== 'a-mano' || !a.abierta) return null;
  if (a.pantalla === 'alta') return htmlAlta(a);
  return a.pantalla === 'editar' ? htmlEditar(e) || null : null;
}
export const htmlAccesos = (e: EstadoPanel): string =>
  e.a.modo === null ? htmlInicioAccesos(e) : e.a.modo === 'a-mano' && !e.a.abierta ? htmlBloqueada(e.a) : htmlLista(e);
