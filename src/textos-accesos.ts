// Los textos de los accesos.
import type { EstadoIda } from './ingreso';
import type { FalloHuella } from './huella';
import type { FalloPacioli } from './pacioli';

export const nombreExtension = 'Accesos fiscales y vencimientos';

export const inicio = {
  titulo: 'Entrá a cada fisco en un clic y mirá qué vence.',
  pacioli: 'Mi estudio usa Pacioli',
  pacioliTexto: 'Aparecen tus clientes, con sus claves ya cargadas.',
  mano: 'Los cargo yo',
  manoTexto: 'Las claves quedan cifradas en esta computadora.',
  soloVencimientos: 'Sólo quiero ver los vencimientos',
  nota: 'Extensión de Pacioli. No pertenece a ningún fisco.',
} as const;

export const huella = {
  titulo: 'Abrila con tu huella.',
  texto: 'En Mac, con Touch ID. En Windows, con Windows Hello: huella, cara o el PIN de la computadora.',
  sinClave: 'Sin otra contraseña para recordar.',
  sinClaveTexto: 'Si cambiás de computadora, cargás las claves de nuevo.',
  activar: 'Activar',
  activando: 'Te la vamos a pedir dos veces.',
  fallos: {
    'sin-lector': 'Esta computadora no tiene huella, cara ni PIN activados. Activalos en los ajustes del sistema y probá de nuevo.',
    'sin-llave': 'Esta computadora no puede cifrar las claves con tu huella, así que no las guardamos acá. Podés usarla con Pacioli o sólo para los vencimientos.',
    cancelada: 'No llegamos a leer tu huella. Probá de nuevo.',
  } satisfies Record<FalloHuella, string>,
  noAbre: 'Esta huella no abre las claves guardadas. Si la borraste del sistema, en Ajustes podés borrar las claves y cargarlas de nuevo.',
} as const;

export const bloqueada = {
  titulo: 'Apoyá el dedo para abrir.',
  texto: (minutos: number) => `Se bloquea sola tras ${minutos === 60 ? 'una hora' : `${minutos} minutos`} sin uso.`,
  desbloquear: 'Desbloquear',
  vencimientos: 'Ver sólo los vencimientos',
} as const;

export const lista = {
  accesos: 'Accesos',
  vencimientos: 'Vencimientos',
  bloquear: 'Bloquear',
  ajustes: 'Ajustes',
  volver: 'Volver',
  buscar: 'Buscá por nombre o CUIT',
  agregar: 'Agregar cliente',
  masUsados: 'Los que más usás',
  demas: 'Los demás',
  ninguno: 'Ningún cliente coincide.',
  vacia: 'Todavía no cargaste ningún cliente.',
  vaciaTexto: 'Agregá el primero, con la clave de un fisco. También podés pegar tu lista entera en Vencimientos.',
  sinClave: 'Sin clave',
  cargar: 'Cargar',
  hayMas: (n: number) => `Hay ${n.toLocaleString('es-AR')} más. Escribí parte del nombre o del CUIT.`,
  desplegar: (n: string) => `Más fiscos y vencimientos de ${n}`,
  irOVer: (fisco: string, n: string) => `${fisco} de ${n}: ir o ver`,
  proximo: 'Lo próximo que vence',
  verTodo: 'Ver todo',
  editar: 'Editar claves',
  sinFechas: 'Sin vencimientos por delante.',
  fueraDeLista: 'No está en tu lista de vencimientos.',
  buscandoFiscos: 'Buscando sus fiscos en Pacioli.',
  ir: 'Ir',
  ver: 'Ver',
  sinCompletar: 'Abre el sitio sin completar',
  pedido: (fisco: string) => `Apoyá el dedo para ver la clave de ${fisco}`,
  usuario: 'Usuario',
  clave: 'Clave',
  copiar: 'Copiar',
  copiado: 'Copiado',
  copiarQue: (que: string) => `Copiar ${que.toLowerCase()}`,
  seguiEnVentana: 'Seguí en la ventana que se abrió.',
} as const;

export const alta = {
  nuevo: 'Cliente nuevo',
  otroFisco: 'Otro fisco',
  cambiar: 'Cambiar la clave',
  nombre: 'Nombre',
  cuit: 'CUIT',
  fisco: 'Fisco',
  usuario: 'CUIT con el que entra',
  usuarioLibre: 'Usuario con el que entra',
  clave: 'Clave fiscal',
  verClave: 'Ver la clave',
  guardar: 'Guardar',
  guardada: (fisco: string) => `Clave de ${fisco} guardada.`,
  errores: {
    nombre: 'Escribí el nombre del cliente.',
    cuit: 'Ese CUIT no es válido. Revisá los números.',
    usuario: 'Ese CUIT para entrar no es válido. Revisá los números.',
    clave: 'Escribí la clave.',
  },
} as const;

export const edicion = {
  cambiar: 'Cambiar',
  agregar: 'Agregar otro fisco',
  sinClaves: 'Todavía no tiene claves.',
  eliminar: 'Eliminar cliente y sus claves',
  confirmar: (n: string) => `Se borran ${n} y sus claves de esta computadora. No se pueden recuperar.`,
  siEliminar: 'Eliminar cliente',
  no: 'Cancelar',
  eliminado: (n: string) => `${n} eliminado.`,
} as const;

export const conectar = {
  titulo: 'Conectá tu usuario.',
  texto: 'Se abre Pacioli en otra pestaña. Ves los mismos clientes; para entrar necesitás el permiso de ver claves.',
  iniciar: 'Iniciar sesión',
  listo: 'Ya inicié sesión',
  noLoUsas: '¿Todavía no lo usás?',
  noLoUsasTexto: 'Las claves de todo el equipo, en un lugar.',
  planes: 'Conocerlo',
  chip: 'Pacioli',
  nota: '«Cargar» abre el cliente en Pacioli.',
  fallos: {
    'sin-sesion': 'No hay una sesión de Pacioli abierta en este Chrome. Iniciá sesión y volvé a abrir la extensión.',
    'otra-sesion': 'Cambió la sesión de Pacioli y volvimos a cargar los clientes. Elegí de nuevo.',
    'sin-permiso': 'Tu usuario no tiene permiso para ver claves. Pedíselo a quien administra Pacioli en tu estudio.',
    'sin-clave': 'Pacioli no tiene esa clave. Cargala en la ficha del cliente.',
    'sin-conexion': 'No pudimos hablar con Pacioli. Probá de nuevo en un rato.',
  } satisfies Record<FalloPacioli, string>,
} as const;

type Salida = { titulo: string; texto: (fisco: string, cliente: string) => string; color: 'menta' | 'peri' | 'oro' | 'rosa' };
const falloPacioli = (motivo: FalloPacioli): Salida => ({ titulo: 'No pudimos completar.', texto: () => conectar.fallos[motivo], color: 'oro' });
export const ida = {
  entrar: (fisco: string) => `Entrar a ${fisco}`,
  ver: 'Ver usuario y clave',
  corregir: 'Corregir la clave',
  permiso: 'Dar permiso y completar',
  estados: {
    abriendo: { titulo: 'Abriendo el sitio.', texto: (f, c) => `Completamos el usuario y la clave de ${c} apenas cargue ${f}.`, color: 'peri' },
    completo: { titulo: 'Listo. Tocá «Ingresar».', texto: (_f, c) => `Completamos el usuario y la clave de ${c}.`, color: 'menta' },
    'no-completa': { titulo: 'Abrimos el sitio, sin completar.', texto: (f) => `En ${f} todavía no completamos. Copiá el usuario y la clave de acá.`, color: 'oro' },
    'no-encontrado': { titulo: 'No encontramos dónde completar.', texto: (f) => `Puede haber quedado abierta la sesión de otro cliente en ${f}. Cerrala y tocá «Ir» de nuevo.`, color: 'oro' },
    'sin-permiso': { titulo: 'Falta tu permiso.', texto: (f) => `Chrome necesita tu permiso para completar en ${f}.`, color: 'oro' },
    rechazada: { titulo: 'El fisco no aceptó la clave.', texto: (_f, c) => `Puede que ${c} la haya cambiado. No probamos de nuevo, para no arriesgar que la bloquee.`, color: 'rosa' },
    bloqueada: { titulo: 'Se bloqueó antes de completar.', texto: () => 'Desbloqueala y tocá «Ir» de nuevo.', color: 'oro' },
    'sin-sesion': falloPacioli('sin-sesion'),
    'otra-sesion': falloPacioli('otra-sesion'),
    'sin-permiso-pacioli': falloPacioli('sin-permiso'),
    'sin-clave': { titulo: 'No hay una clave para completar.', texto: (f, c) => `Cargá la clave de ${f} de ${c}.`, color: 'oro' },
    'sin-conexion': falloPacioli('sin-conexion'),
  } satisfies Record<EstadoIda, Salida> as Record<EstadoIda, Salida>,
} as const;

export const ajustes = {
  titulo: 'Ajustes',
  bloquear: 'Bloquear los accesos sin uso',
  minutos: (m: number) => (m === 60 ? '1 hora' : `${m} min`),
  copia: 'Copia de la lista',
  copiaTexto: 'Clientes y CUIT. Las claves no van.',
  guardar: 'Guardar',
  recuperar: 'Recuperar',
  pacioli: 'Pacioli',
  pacioliTexto: 'Las claves de todo el equipo.',
  pacioliConectado: 'Conectada a tu estudio.',
  conectar: 'Conectar',
  desconectar: 'Desconectar',
  lista: 'Lista de vencimientos',
  sinLista: 'Todavía no cargaste ninguna.',
  cambiar: 'Cambiar',
  pegar: 'Pegar',
  portal: 'Portal para tus clientes',
  portalTexto: 'Que vean sus vencimientos.',
  verPortal: 'Ver',
  borrar: 'Borrar todas las claves de esta computadora',
  confirmar: 'Se borran todas las claves guardadas acá. No se pueden recuperar. Tu lista de clientes queda.',
  siBorrar: 'Borrar las claves',
  no: 'Cancelar',
  borradas: 'Borramos las claves de esta computadora.',
} as const;
