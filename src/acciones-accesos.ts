// Lo que pasa al tocar cada cosa de los accesos. Qué se guarda y cómo se cifra: `boveda.ts`. Completar: `ingreso.ts`.
import { conGuiones, leerCartera, prefijoValido, verificador } from '../compartido/lib/vencimientos/cartera';
import { copiar } from '../compartido/lib/vencimientos/exportar';
import {
  activar, bloquear, borrarAcceso, borrarTodo, cambiarMinutos, claveParaIr, contarUso, desbloquear, estaAbierta, guardarClave, leerAccesos, leerHuella, leerMinutos, leerUso, MINUTOS,
  reconocer, seguirAbierta, verClave,
} from './boveda';
import { renglones, type Formulario, type Modo, type Renglon } from './estado-accesos';
import type { EstadoPanel, Seccion } from './estado-panel';
import { fiscoDe, sitiosDe } from './fiscos';
import { ErrorHuella } from './huella';
import { leerIda, olvidarIda, pedirIr, type Ida } from './ingreso';
import { guardarLista } from './lista';
import { ErrorPacioli, fiscosDe, leerCartera as leerPacioli, olvidarCartera, pedirClave, urlClaves, urlEntrar, urlPlanes, type DePacioli } from './pacioli';
import { ajustes as ta, alta as tl, conectar as tc, edicion as te, huella as th, lista as t } from './textos-accesos';

export interface Manos {
  pintar: () => void;
  /** Redibuja sólo el cartelito del logo. */
  pintarCartelito: () => void;
  avisar: (texto: string) => void;
  ir: (seccion: Seccion) => void;
  releer: () => Promise<void>;
}
type Accion = (d: DOMStringMap, boton: HTMLElement) => unknown;
/** Lo que se estaba por hacer cuando hubo que pasar a una ventana aparte. */
interface Pendiente {
  que: 'activar' | 'desbloquear' | 'ver';
  quien: string;
  fisco: string;
  /** De quién era la lista de Pacioli en la que se tocó; vacío si no es de Pacioli. */
  duenio: string;
}
const esPendiente = (v: unknown): v is Pendiente => typeof v === 'object' && v !== null && 'que' in v && 'quien' in v && 'fisco' in v && 'duenio' in v;
const esVentana = new URLSearchParams(location.search).has('ventana');
const abrir = (url: string): Promise<unknown> => chrome.tabs.create({ url });

export function armarAccesos(e: EstadoPanel, m: Manos): { acciones: Record<string, Accion>; empezar: () => Promise<void>; releerAccesos: () => Promise<void>; tocarLogo: (quien: string, fisco: string) => void; cerrarCartelito: () => void; escribir: (campo: string, valor: string) => void; guardarAlta: () => Promise<void> } {
  const { a } = e;
  const deQuien = (quien: string | undefined): Renglon | undefined => renglones(a, e.clientes).find((r) => r.quien === quien);
  /** El cliente desplegado arranca bajo la cabecera: así entran sus 20 fiscos y lo que le vence. */
  const alDesplegado = (): void => document.querySelector('.cl.ab')?.scrollIntoView({ block: 'start' });
  const aLaLista = (): void => {
    Object.assign(a, { pantalla: 'lista', form: null, cartelito: null, error: '', confirmando: false, editado: null });
    m.pintar();
    alDesplegado();
  };
  const cerrarCartelito = (): void => {
    if (!a.cartelito) return;
    a.cartelito = null;
    m.pintarCartelito();
  };

  async function releerAccesos(): Promise<void> {
    const [accesos, uso, huella, minutos, abierta, { modo }] = await Promise.all([leerAccesos(), leerUso(), leerHuella(), leerMinutos(), estaAbierta(), chrome.storage.local.get('modo')]);
    // Al bloquearse no queda nada a la vista: ni la clave mostrada ni la que se estaba escribiendo.
    if (a.abierta && !abierta) Object.assign(a, { cartelito: a.modo === 'pacioli' ? a.cartelito : null, form: null, editado: null, confirmando: false });
    Object.assign(a, { accesos, uso, minutos, abierta, activada: huella?.daLlave === true, modo: modo === 'a-mano' || modo === 'pacioli' ? modo : null });
  }
  async function elegirModo(modo: Modo): Promise<void> {
    await chrome.storage.local.set({ modo });
    a.modo = modo;
  }

  // --- La huella ---
  const motivoHuella = (x: unknown): string => (x instanceof ErrorHuella ? (x.motivo === 'sin-llave' && a.activada ? th.noAbre : th.fallos[x.motivo]) : th.fallos.cancelada);
  /**
   * En algunos sistemas el cartel de la huella le saca el foco a la ventanita y Chrome la cierra. Si pasó una vez, desde
   * ahí la huella se pide en una ventana aparte, que no se cierra. `false`: siguió en la otra ventana.
   */
  async function conHuella(p: Pendiente, tarea: () => Promise<void>): Promise<boolean> {
    if (!esVentana && (await chrome.storage.local.get('enVentana')).enVentana === true) {
      await chrome.storage.session.set({ pendiente: p });
      await chrome.windows.create({ url: chrome.runtime.getURL('panel.html?ventana=1'), type: 'popup', width: 408, height: 420 });
      return false;
    }
    await chrome.storage.session.set({ pidiendo: true });
    try {
      await tarea();
      return true;
    } finally {
      await chrome.storage.session.remove('pidiendo');
    }
  }
  async function abrirConHuella(que: 'activar' | 'desbloquear'): Promise<void> {
    a.error = '';
    try {
      const aca = await conHuella({ que, quien: '', fisco: '', duenio: '' }, que === 'activar' ? activar : desbloquear);
      if (!aca) return m.avisar(t.seguiEnVentana);
      await elegirModo('a-mano');
      await releerAccesos();
      a.pantalla = 'lista';
    } catch (x) {
      a.error = motivoHuella(x);
    }
    m.pintar();
  }

  // --- Pacioli ---
  const dePacioli = (r: Renglon): DePacioli | null => (r.pacioli === null ? null : { cliente: r.pacioli, duenio: a.duenio });
  const soltarPacioli = (): void => void Object.assign(a, { estudio: '', duenio: '', dePacioli: null, fiscosPacioli: {}, desplegado: null, cartelito: null });
  async function cargarPacioli(forzar = false): Promise<void> {
    a.error = '';
    try {
      const { duenio, estudio, clientes } = await leerPacioli(forzar);
      if (duenio !== a.duenio) soltarPacioli();
      Object.assign(a, { duenio, estudio, dePacioli: clientes });
      if (a.pantalla === 'conectar') a.pantalla = 'lista';
    } catch (x) {
      const motivo = x instanceof ErrorPacioli ? x.motivo : 'sin-conexion';
      a.error = tc.fallos[motivo];
      // Sin saber de quién es la sesión, no queda a la vista ningún cliente.
      soltarPacioli();
      if (motivo === 'sin-sesion') a.pantalla = 'conectar';
    }
    m.pintar();
  }
  /** La sesión ya no es la de la lista: se olvida todo lo de antes y se carga lo de ahora. Lo pedido no se hace. */
  async function otraSesion(): Promise<void> {
    soltarPacioli();
    m.pintar();
    await cargarPacioli(true);
    if (a.dePacioli && a.pantalla !== 'ida') m.avisar(tc.fallos['otra-sesion']);
  }
  const esOtraSesion = (x: unknown): boolean => x instanceof ErrorPacioli && x.motivo === 'otra-sesion';
  /** El «Ir» que está a la vista, si es de la lista que está cargada. */
  async function idaVigente(): Promise<Ida | null> {
    const { ida } = a;
    if (!ida?.pacioli || ida.pacioli.duenio === a.duenio) return ida;
    a.pantalla = 'lista';
    await otraSesion();
    return null;
  }
  async function traerFiscos(id: number): Promise<void> {
    const { duenio } = a;
    try {
      const fiscos = await fiscosDe({ cliente: id, duenio });
      if (a.duenio !== duenio) return;
      // La lista dice si tiene la de ARCA; con un representante, sus claves propias no la incluyen.
      const arca = a.dePacioli?.find((c) => c.id === id)?.arca === true && !fiscos.includes('arca');
      a.fiscosPacioli[id] = arca ? ['arca', ...fiscos] : fiscos;
    } catch (x) {
      if (esOtraSesion(x)) return otraSesion();
      a.error = tc.fallos[x instanceof ErrorPacioli ? x.motivo : 'sin-conexion'];
    }
    m.pintar();
  }

  // --- Ver y Ir ---
  async function ver(quien: string, fisco: string): Promise<void> {
    const r = deQuien(quien);
    if (!r) return;
    const mio = (a.cartelito = { quien, fisco, paso: 'huella', clave: null, error: '' });
    m.pintarCartelito();
    const mostrar = (cambio: Partial<NonNullable<typeof a.cartelito>>): void => {
      // Si mientras tanto se cerró o se tocó otro logo, la clave no se muestra.
      if (a.cartelito !== mio) return;
      Object.assign(mio, cambio);
      m.pintarCartelito();
    };
    try {
      const pacioli = dePacioli(r);
      const aca = await conHuella({ que: 'ver', quien, fisco, duenio: pacioli?.duenio ?? '' }, async () => {
        const clave = pacioli === null ? await verClave(quien, fisco) : (await reconocer(), await pedirClave(pacioli, fisco));
        if (!clave) return mostrar({ paso: 'error', error: tc.fallos['sin-clave'] });
        await contarUso(quien);
        mostrar({ paso: 'clave', clave });
      });
      if (!aca) mostrar({ paso: 'error', error: t.seguiEnVentana });
    } catch (x) {
      if (esOtraSesion(x)) return otraSesion();
      mostrar({ paso: 'error', error: x instanceof ErrorPacioli ? tc.fallos[x.motivo] : motivoHuella(x) });
    }
  }
  async function irAlFisco(quien: string, nombre: string, fisco: string, pacioli: DePacioli | null): Promise<void> {
    const f = fiscoDe(fisco);
    if (!f) return;
    await pedirIr({ quien, nombre, fisco, pacioli });
    if (f.ingreso) await chrome.permissions.request({ origins: sitiosDe(f) }).catch(() => false);
    a.pantalla = 'ida';
    await chrome.runtime.sendMessage('ir').catch(() => undefined);
  }

  // --- Cargar y editar ---
  function abrirForm(tipo: Formulario['tipo'], r: Renglon | undefined, fisco = 'arca', usuario = ''): void {
    Object.assign(a, { pantalla: 'alta', cartelito: null, form: { tipo, nombre: r?.nombre ?? '', cuit: r ? conGuiones(r.cuit) : '', fisco, usuario, clave: '', aLaVista: false, error: '' } });
    m.pintar();
    document.getElementById(tipo === 'nuevo' ? 'f-nombre' : 'f-clave')?.focus();
  }
  async function cambiarLaDe(quien: string, fisco: string): Promise<void> {
    const r = deQuien(quien);
    if (!r) return;
    if (r.pacioli !== null) return void abrir(urlClaves(a.estudio, r.pacioli));
    const antes = await claveParaIr(quien, fisco);
    const usuario = antes && antes !== 'bloqueada' ? antes.usuario : '';
    a.editado = quien;
    abrirForm('cambiar', r, fisco, /^\d{11}$/.test(usuario) ? conGuiones(usuario) : usuario);
  }
  const cuitValido = (x: string): boolean => x.length === 11 && prefijoValido(x) && verificador(x) === Number(x[10]);
  async function guardarAlta(): Promise<void> {
    const f = a.form;
    const fisco = f && fiscoDe(f.fisco);
    if (!f || !fisco) return;
    const cuit = f.cuit.replace(/\D/g, '');
    const nombre = f.nombre.replace(/\s+/g, ' ').trim();
    const escrito = f.usuario.trim() || cuit;
    const numeros = escrito.replace(/[\s.-]/g, '');
    // Un CUIT se guarda sin guiones: así lo piden los campos. Un usuario con letras va como está.
    const usuario = /^\d+$/.test(numeros) ? numeros : escrito;
    f.error = !nombre ? tl.errores.nombre : !cuitValido(cuit) ? tl.errores.cuit : fisco.cuit && !cuitValido(usuario) ? tl.errores.usuario : !f.clave ? tl.errores.clave : '';
    if (f.error) return m.pintar();
    if (!(await guardarClave(cuit, nombre, fisco.id, { usuario, clave: f.clave }))) {
      await releerAccesos();
      return aLaLista();
    }
    f.clave = '';
    if (!e.clientes.some((c) => c.cuit === cuit)) await guardarLista([e.lista?.texto.trimEnd(), `${nombre}\t${conGuiones(cuit)}`].filter(Boolean).join('\n'));
    Object.assign(a, { desplegado: cuit, buscado: '' });
    await releerAccesos();
    await m.releer();
    aLaLista();
    m.avisar(tl.guardada(fisco.nombre));
    // Con la clave ya guardada: si Chrome cierra la ventanita al preguntar, no se pierde nada.
    if (fisco.ingreso) await chrome.permissions.request({ origins: sitiosDe(fisco) }).catch(() => false);
  }
  async function eliminar(): Promise<void> {
    const r = deQuien(a.editado ?? undefined);
    if (!r) return;
    await borrarAcceso(r.cuit);
    if (e.lista) await guardarLista(e.lista.texto.split(/\r?\n/).filter((x) => leerCartera(x).clientes[0]?.cuit !== r.cuit).join('\n'));
    a.desplegado = null;
    await releerAccesos();
    await m.releer();
    aLaLista();
    m.avisar(te.eliminado(r.nombre));
  }

  const confirmar = (confirmando: boolean) => (): void => {
    a.confirmando = confirmando;
    m.pintar();
  };
  const acciones: Record<string, Accion> = {
    conectar() {
      Object.assign(a, { pantalla: 'conectar', error: '' });
      m.pintar();
    },
    async 'a-mano'() {
      a.error = '';
      if (a.activada) await elegirModo('a-mano');
      a.pantalla = a.activada ? 'lista' : 'huella';
      m.pintar();
    },
    'solo-vencimientos': () => m.ir('mes'),
    'ir-vencimientos': () => m.ir('mes'),
    async 'volver-accesos'() {
      if (a.modo === 'pacioli' && !a.dePacioli) await elegirModo(null);
      aLaLista();
    },
    async 'volver-lista'() {
      if (a.pantalla === 'ida') await olvidarIda();
      aLaLista();
    },
    'volver-alta'() {
      if (a.form?.tipo === 'nuevo' || !a.editado) return aLaLista();
      Object.assign(a, { pantalla: 'editar', form: null });
      m.pintar();
    },
    activar: () => abrirConHuella('activar'),
    desbloquear: () => abrirConHuella('desbloquear'),
    bloquear: () => bloquear(),
    async 'iniciar-pacioli'() {
      await elegirModo('pacioli');
      await olvidarCartera();
      await abrir(urlEntrar);
    },
    async 'listo-pacioli'() {
      await elegirModo('pacioli');
      await cargarPacioli(true);
    },
    planes: () => abrir(urlPlanes),
    async desconectar() {
      await elegirModo(null);
      await olvidarCartera();
      soltarPacioli();
      m.ir('accesos');
    },
    desplegar({ quien }) {
      a.cartelito = null;
      a.desplegado = a.desplegado === quien ? null : (quien ?? null);
      m.pintar();
      alDesplegado();
      const id = a.desplegado && deQuien(a.desplegado)?.pacioli;
      if (typeof id === 'number' && !a.fiscosPacioli[id]) return traerFiscos(id);
    },
    'ver-todo'({ quien }) {
      const r = deQuien(quien);
      if (r) Object.assign(e, { buscado: r.nombre, abierto: r.cuit });
      m.ir('clientes');
    },
    agregar: () => abrirForm('nuevo', undefined),
    cargar({ quien }) {
      const r = deQuien(quien);
      if (r?.pacioli != null) return abrir(urlClaves(a.estudio, r.pacioli));
      abrirForm('otro-fisco', r);
    },
    editar({ quien }) {
      const r = deQuien(quien);
      if (r?.pacioli != null) return abrir(urlClaves(a.estudio, r.pacioli));
      Object.assign(a, { pantalla: 'editar', editado: quien, cartelito: null, confirmando: false });
      m.pintar();
    },
    'otro-fisco'() {
      const r = deQuien(a.editado ?? undefined);
      abrirForm('otro-fisco', r, r?.fiscos.includes('arca') ? 'agip' : 'arca');
    },
    'cambiar-clave': ({ de }) => a.editado && de && cambiarLaDe(a.editado, de),
    'ver-tipeada'() {
      if (a.form) a.form.aLaVista = !a.form.aLaVista;
      m.pintar();
    },
    confirmar: confirmar(true),
    'no-confirmar': confirmar(false),
    eliminar,
    async 'borrar-todo'() {
      await borrarTodo();
      Object.assign(a, { confirmando: false, desplegado: null });
      if (a.modo === 'a-mano') await elegirModo(null);
      await releerAccesos();
      m.ir('accesos');
      m.avisar(ta.borradas);
    },
    async minutos({ min }) {
      const elegido = MINUTOS.find((x) => String(x) === min);
      if (elegido) await cambiarMinutos(elegido);
      await releerAccesos();
      m.pintar();
    },
    ir() {
      const c = a.cartelito;
      const r = deQuien(c?.quien);
      cerrarCartelito();
      if (c && r) return irAlFisco(r.quien, r.nombre, c.fisco, dePacioli(r));
    },
    ver: () => a.cartelito && ver(a.cartelito.quien, a.cartelito.fisco),
    async copiar({ que }, boton) {
      const c = a.cartelito?.clave;
      if (!c) return;
      if (!(await copiar(que === 'usuario' ? c.usuario : c.clave))) return;
      boton.textContent = t.copiado;
      setTimeout(() => (boton.textContent = t.copiar), 1600);
    },
    async 'ver-ida'() {
      const ida = await idaVigente();
      if (!ida) return;
      Object.assign(a, { pantalla: 'lista', desplegado: ida.quien, buscado: '' });
      if (ida.pacioli !== null) await traerFiscos(ida.pacioli.cliente);
      else m.pintar();
      await ver(ida.quien, ida.fisco);
    },
    async 'corregir-ida'() {
      const ida = await idaVigente();
      if (ida) await cambiarLaDe(ida.quien, ida.fisco);
    },
    'permiso-ida': () => a.ida && irAlFisco(a.ida.quien, a.ida.nombre, a.ida.fisco, a.ida.pacioli),
  };

  chrome.storage.onChanged.addListener((cambios, zona) => {
    if (zona === 'local' && ['accesos', 'uso', 'huella', 'minutos', 'modo'].some((c) => c in cambios)) void releerAccesos().then(m.pintar);
    if (zona !== 'session') return;
    if ('abierta' in cambios && a.abierta !== !!cambios.abierta?.newValue) void releerAccesos().then(m.pintar);
    if ('ida' in cambios)
      void leerIda().then((ida) => {
        a.ida = ida;
        // Lo descubrió el proceso de fondo: la lista de esta ventanita también es de la sesión de antes.
        if (ida?.estado === 'otra-sesion' && ida.pacioli?.duenio === a.duenio) void otraSesion();
        if (a.pantalla !== 'ida') return;
        if (!ida) a.pantalla = 'lista';
        m.pintar();
      });
  });
  // La alarma de Chrome puede atrasarse medio minuto; con el panel a la vista, se bloquea a la hora justa.
  setInterval(() => void (a.abierta && estaAbierta()), 2_000);
  addEventListener('click', () => void (a.abierta && seguirAbierta()));

  async function empezar(): Promise<void> {
    const [{ pidiendo, pendiente }, ida, [pestana]] = await Promise.all([chrome.storage.session.get(['pidiendo', 'pendiente']), leerIda(), chrome.tabs.query({ active: true, lastFocusedWindow: true })]);
    if (pidiendo && !esVentana) {
      await chrome.storage.session.remove('pidiendo');
      await chrome.storage.local.set({ enVentana: true });
    }
    // Se abrió sobre la pestaña del fisco: se cuenta cómo salió.
    if (ida && pestana?.id === ida.tab) Object.assign(a, { ida, pantalla: 'ida' });
    m.pintar();
    if (a.modo === 'pacioli') await cargarPacioli();
    if (!esVentana || !esPendiente(pendiente)) return;
    await chrome.storage.session.remove('pendiente');
    if (pendiente.que !== 'ver') return abrirConHuella(pendiente.que);
    if (pendiente.duenio && pendiente.duenio !== a.duenio) return a.dePacioli ? otraSesion() : undefined;
    a.desplegado = pendiente.quien;
    const id = deQuien(pendiente.quien)?.pacioli;
    if (typeof id === 'number') await traerFiscos(id);
    m.pintar();
    await ver(pendiente.quien, pendiente.fisco);
  }

  return {
    acciones, empezar, releerAccesos, cerrarCartelito, guardarAlta,
    tocarLogo(quien, fisco) {
      const otra = a.cartelito?.quien !== quien || a.cartelito.fisco !== fisco;
      a.cartelito = otra ? { quien, fisco, paso: 'ops', clave: null, error: '' } : null;
      m.pintarCartelito();
    },
    escribir(campo, valor) {
      const f = a.form;
      if (!f || !(campo === 'nombre' || campo === 'cuit' || campo === 'usuario' || campo === 'clave' || campo === 'fisco')) return;
      f[campo] = valor;
      if (campo === 'fisco') m.pintar();
    },
  };
}
