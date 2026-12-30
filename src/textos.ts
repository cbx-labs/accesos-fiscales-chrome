// Los textos propios de la extensión. Los que ya existen en la herramienta de pacioli.ar se usan de allá
// (compartido/data/herramientas.ts): cambiar una frase compartida es cambiarla en un solo lugar.
import { plural } from '../compartido/data/herramientas';

const enumerarHasta = (nombres: readonly string[], tope: number): string =>
  nombres.length <= tope ? nombres.join(', ') : `${nombres.slice(0, tope).join(', ')} y ${(nombres.length - tope).toLocaleString('es-AR')} más`;
const clientes = (n: number): string => plural(n, 'cliente', 'clientes');

export const inicio = {
  titulo: 'Los vencimientos de tu cartera, a mano.',
  texto: 'Copiá tus clientes del Excel y pegalos acá: nombre, CUIT y condición.',
  etiqueta: 'Tu lista, un cliente por renglón',
  recuperar: '¿Ya tenés una copia? Recuperala',
} as const;

export const lista = {
  titulo: 'Tu lista',
  texto: 'Corregila acá o pegá una nueva. Va un cliente por renglón.',
  leer: 'Guardar los cambios',
  afuera: (n: number) => `${plural(n, 'renglón quedó', 'renglones quedaron')} afuera.`,
  supuestos: (n: number) => `${plural(n, 'persona', 'personas')} sin condición: ${n === 1 ? 'la tomamos como monotributista' : 'las tomamos como monotributistas'}.`,
  sinCondicion: (n: number) => `${plural(n, 'cliente', 'clientes')} sin condición.`,
  supuestosArreglo: 'Si es responsable inscripto, escribí «RI» al lado del CUIT.',
  revisar: 'Revisar la lista',
} as const;

export const pestanas = { etiqueta: 'Secciones' } as const;

export const mes = {
  resumen: (n: number, vencimientos: number) => `${clientes(n)}, ${plural(vencimientos, 'vencimiento', 'vencimientos')}`,
  cuantos: clientes,
  porCliente: 'Por cliente',
  anterior: 'Mes anterior',
  siguiente: 'Mes siguiente',
  yaPasaron: 'Ya pasaron',
  nadaPorDelante: 'No queda nada por vencer en este mes.',
  hoy: 'Hoy',
  copiaDel: (dia: string, hora: string) => `No pudimos leer las fechas de nuevo. Estas son las del ${dia} a las ${hora}.`,
  reintentar: 'Probar de nuevo',
} as const;

export const cliente = {
  titulo: 'Qué le vence a cada cliente',
  buscar: 'Buscá por nombre o CUIT',
  ninguno: 'Ningún cliente coincide.',
  hayMas: (n: number) => `Hay ${n.toLocaleString('es-AR')} más. Escribí parte del nombre o del CUIT.`,
  sinFechas: 'Sin vencimientos por delante',
  copiar: 'Copiar para mandárselo',
} as const;

export const portal = {
  cabecera: 'Portal para tus clientes',
  titulo: 'Que lo vea tu cliente, sin preguntarte.',
  texto: 'En Pacioli, cada uno entra a un portal con la marca de tu estudio.',
  imagen: 'Vista previa del portal del cliente',
  puntos: ['Sus vencimientos y su deuda en ARCA', 'Sus comprobantes y declaraciones', 'Incluido en todos los planes, también en Free'],
  boton: 'Anotá tu estudio',
  url: 'https://pacioli.ar/?herramienta=vencimientos#beta',
} as const;

export const ajustes = {
  guardada: (n: number, dia: string) => `${clientes(n)}. Último cambio: ${dia}.`,
  archivo: (dia: string) => `vencimientos-lista-${dia}.json`,
  copiaBajada: 'Copia guardada en tus descargas.',
  recuperada: (n: number) => `Recuperamos ${clientes(n)}.`,
  reemplazar: (hay: number, trae: number) => `Ya tenés una lista de ${clientes(hay)}. La copia trae ${trae.toLocaleString('es-AR')}. ¿La reemplazamos?`,
  siReemplazar: 'Reemplazar',
  noReemplazar: 'Dejar la que tengo',
  errores: {
    'no-es': 'Ese archivo no es una copia de tu lista. Buscá el que bajaste desde Ajustes.',
    'mas-nueva': 'La copia es de una versión más nueva de la extensión. Actualizala y probá de nuevo.',
    'sin-clientes': 'La copia no tiene ningún CUIT válido. Tu lista no cambió.',
  },
} as const;

export const sync = {
  titulo: 'Sincronizar con mi cuenta de Google',
  apagada: 'Copia tu lista a tu cuenta de Google para verla en tus otras computadoras. Pacioli no la recibe.',
  prendida: 'Tu lista también está en tu cuenta de Google. Si lo apagás, se borra de ahí y queda en este Chrome.',
  esperando: 'Todavía no llegó ninguna lista de tu cuenta. Puede tardar unos minutos, o pegala acá.',
  avisos: {
    'no-entra': 'Tu lista supera los 100 KB que permite Google para sincronizar. Quedó guardada sólo en este Chrome.',
    'apagada-afuera': 'La sincronización se apagó desde otra computadora. Tu lista sigue guardada en este Chrome.',
    fallo: 'No pudimos sincronizar con tu cuenta de Google. Tu lista está guardada en este Chrome y volvemos a probar cuando abras el panel.',
  },
  privacidad: 'Está en este Chrome y en tu cuenta de Google. Pacioli no la recibe ni la guarda.',
  cerrar: 'Entendido',
  choque: 'Cambiaste la lista en dos computadoras.',
  choqueTexto: (n: number, dia: string) => `Quedó la más nueva. Guardamos la otra: ${clientes(n)}, del ${dia}.`,
  usarOtra: 'Usar la otra',
  descartar: 'Descartarla',
} as const;

export const aviso = {
  titulo: (n: number) => `Mañana ${n === 1 ? 'hay 1 vencimiento' : `hay ${n.toLocaleString('es-AR')} vencimientos`}`,
  renglon: (rotulo: string, nombres: readonly string[]) => `${rotulo}: ${enumerarHasta(nombres, 2)}`,
  cuerpo: (renglones: readonly string[]) => (renglones.length <= 4 ? renglones : [...renglones.slice(0, 3), `y ${renglones.length - 3} más`]).join('\n'),
  interruptor: 'Avisarme el día anterior',
  interruptorTexto: 'Un aviso de Chrome a las 9',
  icono: (n: number) => `Hoy ${n === 1 ? 'hay 1 vencimiento' : `hay ${n.toLocaleString('es-AR')} vencimientos`} · Pacioli`,
  iconoSinNada: 'Accesos fiscales y vencimientos · Pacioli',
} as const;
