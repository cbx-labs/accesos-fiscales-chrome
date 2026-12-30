// Los eventos del panel. La lista pasa por `lista.ts`; las fechas, por `fechas-oficiales.ts`; los accesos, por `acciones-accesos.ts`.
import { caja as tc, exportacion as tx } from '../compartido/data/herramientas';
import { mesInicial } from '../compartido/lib/vencimientos/calendario';
import { leerCartera } from '../compartido/lib/vencimientos/cartera';
import { calendarioDe } from '../compartido/lib/vencimientos/estado';
import { avisoParaCliente, bajar, copiar } from '../compartido/lib/vencimientos/exportar';
import { hoyEnArgentina } from '../compartido/lib/vencimientos/fechas';
import { armarAccesos } from './acciones-accesos';
import { cambiarAviso, quiereAviso } from './avisos';
import { armarCopia, leerCopia } from './copia';
import { accesosVacios } from './estado-accesos';
import { loQueViene, type EstadoPanel, type Seccion } from './estado-panel';
import { fechasAlDia, fechasGuardadas, type Fechas } from './fechas-oficiales';
import { apagarSync, cerrarAvisoSync, conciliar, descartarOtra, guardarLista, leerGuardado, prenderSync } from './lista';
import { ajustes as ta } from './textos';
import { htmlCartelito, htmlClientesAcceso } from './vista-accesos';
import { htmlResultados } from './vista-clientes';
import { htmlPanel } from './vistas';

const pieza = <T extends HTMLElement>(id: string): T => {
  const x = document.getElementById(id);
  if (!x) throw new Error(`Falta #${id}`);
  return x as T;
};
const [marco, panel, cartelito, mensaje, archivo] = [pieza('marco'), pieza('panel'), pieza('cartelito'), pieza('mensaje'), pieza<HTMLInputElement>('archivo')];

const e: EstadoPanel = {
  a: accesosVacios(),
  lista: null, sincroniza: false, avisoSync: null, otras: [], clientes: [], avisos: [], lectura: { tipo: 'leyendo' }, copiaDel: null, avisar: true,
  seccion: 'accesos', mes: '', hoy: hoyEnArgentina(), buscado: '', abierto: null, borrador: '', error: '', errorCopia: '', porReemplazar: null,
};

/** Redibuja sin perder el foco ni el lugar del cursor. */
function pintar(): void {
  const foco = document.activeElement;
  const campo = foco instanceof HTMLTextAreaElement || foco instanceof HTMLInputElement ? foco : null;
  const cursor = campo && [campo.selectionStart, campo.selectionEnd, campo.scrollTop] as const;
  const id = foco?.id;
  panel.innerHTML = htmlPanel(e);
  // La clave que se está escribiendo va como valor del campo, nunca en el HTML.
  const clave = document.getElementById('f-clave');
  if (clave instanceof HTMLInputElement) clave.value = e.a.form?.clave ?? '';
  pintarCartelito();
  if (!id) return;
  const nuevo = document.getElementById(id);
  nuevo?.focus({ preventScroll: true });
  if (cursor && (nuevo instanceof HTMLTextAreaElement || nuevo instanceof HTMLInputElement)) {
    nuevo.setSelectionRange(cursor[0], cursor[1]);
    nuevo.scrollTop = cursor[2];
  }
}

/** El cartelito va pegado al logo que lo abrió: debajo, o arriba si no entra. */
function pintarCartelito(): void {
  const c = e.a.cartelito;
  for (const x of panel.querySelectorAll('.elegido')) x.classList.remove('elegido');
  const logo = c && [...panel.querySelectorAll<HTMLElement>('[data-fisco]')].find((x) => x.dataset.quien === c.quien && x.dataset.fisco === c.fisco);
  const nombre = logo?.closest('.cl')?.querySelector('.n')?.textContent ?? '';
  cartelito.innerHTML = logo ? htmlCartelito(e.a, nombre) : '';
  cartelito.hidden = !cartelito.innerHTML;
  if (!logo || cartelito.hidden) return;
  logo.classList.add('elegido');
  cartelito.setAttribute('aria-label', logo.getAttribute('aria-label') ?? '');
  const [m, l] = [marco.getBoundingClientRect(), logo.getBoundingClientRect()];
  const [ancho, alto] = [cartelito.offsetWidth, cartelito.offsetHeight];
  const techo = m.top + (panel.querySelector<HTMLElement>('.cab')?.offsetHeight ?? 0);
  let y = l.bottom + 6;
  if (y + alto > m.bottom - 8 && l.top - 6 - alto >= techo) y = l.top - 6 - alto;
  cartelito.style.left = `${Math.max(8, Math.min(l.left - m.left + l.width / 2 - ancho / 2, marco.clientWidth - ancho - 8))}px`;
  cartelito.style.top = `${y - m.top + marco.scrollTop}px`;
  const sobra = y + alto - (m.bottom - 8);
  if (sobra > 0) marco.scrollTop += sobra;
  cartelito.querySelector('button')?.focus({ preventScroll: true });
}

let reloj: ReturnType<typeof setTimeout> | undefined;
function avisar(texto: string): void {
  mensaje.textContent = texto;
  mensaje.hidden = false;
  clearTimeout(reloj);
  reloj = setTimeout(() => (mensaje.hidden = true), 3200);
}

async function releer(): Promise<void> {
  const antes = e.lista?.sello;
  Object.assign(e, await leerGuardado(), { avisar: await quiereAviso() });
  if (e.lista?.sello !== antes) Object.assign(e, leerCartera(e.lista?.texto ?? ''));
  pintar();
}

function ponerFechas(f: Fechas): void {
  e.hoy = hoyEnArgentina();
  Object.assign(e, f);
  if (f.lectura.tipo === 'ok' && !calendarioDe(e)) e.mes = mesInicial(f.lectura.calendarios, e.hoy);
  pintar();
}
async function leerFechas(forzar = false): Promise<void> {
  ponerFechas(await fechasAlDia(forzar));
}

function ir(seccion: Seccion): void {
  Object.assign(e, { seccion, error: '', errorCopia: '', porReemplazar: null });
  pintar();
  marco.scrollTop = 0;
}

async function guardar(texto: string, listo: string): Promise<void> {
  await guardarLista(texto);
  await releer();
  Object.assign(e, { borrador: '', buscado: '', abierto: null });
  ir('mes');
  avisar(listo);
}

const accesos = armarAccesos(e, { pintar, pintarCartelito, avisar, ir, releer });
const acciones: Record<string, (d: DOMStringMap, boton: HTMLElement) => unknown> = {
  ...accesos.acciones,
  'abrir-ajustes': () => ir('ajustes'),
  'cerrar-ajustes'() {
    e.a.confirmando = false;
    ir(e.a.modo ? 'accesos' : 'mes');
  },
  'volver-mes': () => ir('mes'),
  'por-cliente': () => ir('clientes'),
  'ver-portal': () => ir('portal'),
  conectar(d, b) {
    ir('accesos');
    return accesos.acciones.conectar?.(d, b);
  },
  leer() {
    const { clientes, avisos } = leerCartera(e.borrador);
    if (clientes.length) return guardar(e.borrador, tc.leidos(clientes.length));
    const x = tc.pegar.errores;
    e.error = !e.borrador.trim() ? x.vacia : avisos.some((a) => a.tipo === 'no-cierra') ? x.ningunoCierra : x.ninguno;
    pintar();
    document.getElementById('lista')?.focus();
  },
  cambiar() {
    e.borrador = e.lista?.texto ?? '';
    ir('lista');
  },
  volver() {
    e.borrador = '';
    ir('ajustes');
  },
  reintentar: () => leerFechas(true),
  avisar: () => cambiarAviso(!e.avisar),
  sync: () => (e.sincroniza ? apagarSync() : prenderSync()),
  'cerrar-sync': () => cerrarAvisoSync(),
  async 'usar-otra'({ sello }) {
    const otra = e.otras.find((o) => o.sello === sello);
    if (!otra) return;
    await guardarLista(otra.texto);
    await descartarOtra(otra.sello);
  },
  'descartar-otra': ({ sello }) => sello && descartarOtra(sello),
  'guardar-copia'() {
    if (!e.lista) return;
    bajar(ta.archivo(hoyEnArgentina()), armarCopia(e.lista.texto), 'application/json');
    avisar(ta.copiaBajada);
  },
  recuperar: () => archivo.click(),
  'si-reemplazar': () => e.porReemplazar && guardar(e.porReemplazar.texto, ta.recuperada(e.porReemplazar.clientes)),
  'no-reemplazar'() {
    e.porReemplazar = null;
    pintar();
  },
  async 'copiar-aviso'({ cuit }) {
    const c = e.clientes.find((x) => x.cuit === cuit);
    const viene = c && loQueViene([c], e).get(c);
    if (!c || !viene) return;
    const copiado = await copiar(avisoParaCliente(viene.vencimientos, viene.mes));
    avisar(copiado ? tx.avisoCopiado(c.nombre) : tx.noSeCopio);
  },
};

archivo.addEventListener('change', async () => {
  const [elegido] = archivo.files ?? [];
  if (!elegido) return;
  const copia = leerCopia(await elegido.text());
  archivo.value = '';
  Object.assign(e, { errorCopia: copia.ok ? '' : ta.errores[copia.error], porReemplazar: null });
  if (!copia.ok) return pintar();
  if (!e.lista) return guardar(copia.texto, ta.recuperada(copia.clientes));
  e.porReemplazar = copia;
  pintar();
});

panel.addEventListener('click', (ev) => {
  mensaje.hidden = true; // En una ventanita tan baja, tapa el botón que sigue.
  const b = ev.target instanceof Element ? ev.target.closest<HTMLElement>('button') : null;
  if (!b || !b.dataset.fisco) accesos.cerrarCartelito();
  if (!b) return;
  const d = b.dataset;
  if (d.fisco && d.quien) return accesos.tocarLogo(d.quien, d.fisco);
  if (d.seccion) ir(d.seccion as Seccion);
  else if (d.mes) {
    e.mes = d.mes;
    pintar();
  } else if (d.abrir) {
    e.abierto = d.abrir;
    pintar();
  } else if (d.accion) void acciones[d.accion]?.(d, b);
});
cartelito.addEventListener('click', (ev) => {
  const b = ev.target instanceof Element ? ev.target.closest<HTMLElement>('button') : null;
  if (b?.dataset.accion) void acciones[b.dataset.accion]?.(b.dataset, b);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || cartelito.hidden) return;
  // Si no, Escape además cierra la ventanita entera.
  ev.preventDefault();
  const logo = panel.querySelector<HTMLElement>('.elegido');
  accesos.cerrarCartelito();
  logo?.focus();
});
panel.addEventListener('submit', (ev) => {
  ev.preventDefault();
  void accesos.guardarAlta();
});

panel.addEventListener('input', (ev) => {
  if (ev.target instanceof HTMLTextAreaElement) e.borrador = ev.target.value;
  if ((ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) && ev.target.dataset.campo) return accesos.escribir(ev.target.dataset.campo, ev.target.value);
  if (ev.target instanceof HTMLInputElement && ev.target.id === 'buscar-acceso') {
    Object.assign(e.a, { buscado: ev.target.value, cartelito: null });
    pieza('accesos-lista').innerHTML = htmlClientesAcceso(e);
    return pintarCartelito();
  }
  if (!(ev.target instanceof HTMLInputElement) || ev.target.id !== 'buscar') return;
  Object.assign(e, { buscado: ev.target.value, abierto: null });
  pieza('resultados').innerHTML = htmlResultados(e);
});

chrome.storage.onChanged.addListener((cambios, zona) => {
  if (zona !== 'local') return;
  if ('fechas' in cambios) void fechasGuardadas().then((f) => f && ponerFechas(f));
  if (['lista', 'sincroniza', 'avisoSync', 'otras', 'avisar'].some((c) => c in cambios)) void releer();
});
// El panel puede quedar abierto de un día para el otro.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && hoyEnArgentina() !== e.hoy) void leerFechas();
});
addEventListener('online', () => {
  if (e.copiaDel !== null || e.lectura.tipo === 'sin-conexion') void leerFechas();
});

if (new URLSearchParams(location.search).has('ventana')) document.body.classList.add('ventana');
const guardadas = await fechasGuardadas();
await accesos.releerAccesos();
await releer();
// Quien ya la usaba sólo para vencimientos los sigue encontrando al abrir.
if (e.a.modo === null && e.clientes.length) e.seccion = 'mes';
if (guardadas) ponerFechas(guardadas);
await Promise.all([leerFechas(), conciliar(), accesos.empezar()]);
