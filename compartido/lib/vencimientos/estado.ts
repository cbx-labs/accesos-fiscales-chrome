// El estado de la página y las piezas de HTML que comparten la caja y el papel.
import { listaDeEjemplo } from '../../data/herramientas';
import type { Calendario } from './calendario';
import { armarCliente, conGuiones, leerCartera, type Aviso, type Cliente } from './cartera';
import type { Lectura } from './lectura';

export type TipoUno = 'mono' | 'ri' | 'soc';
export interface Estado {
  modo: 'cartera' | 'uno';
  ejemplo: boolean;
  pegando: boolean;
  texto: string;
  /** Lo que se está escribiendo en el campo de la lista, para no perderlo al redibujar. */
  borrador: string;
  clientes: Cliente[];
  avisos: Aviso[];
  /** AAAA-MM; vacío hasta leer el calendario. */
  mes: string;
  vista: 'dia' | 'cliente';
  /** Cliente con el editor abierto. */
  abierto: number | null;
  listaAbierta: boolean;
  uno: { texto: string; error: string; tipo: TipoUno; cliente: Cliente | null };
  lectura: Lectura;
}

export const estadoInicial = (): Estado => ({
  modo: 'cartera',
  ejemplo: true,
  pegando: false,
  texto: '',
  borrador: '',
  ...leerCartera(listaDeEjemplo),
  mes: '',
  vista: 'dia',
  abierto: null,
  listaAbierta: matchMedia('(min-width: 1081px)').matches,
  uno: { texto: '', error: '', tipo: 'soc', cliente: { ...clienteDeUno('soc', 7, null), ib: 'cm' } },
  lectura: { tipo: 'leyendo' },
});

/** Un cliente a partir de qué es y en qué termina; con el CUIT entero, si se escribió. */
export function clienteDeUno(tipo: TipoUno, digito: number, cuit: string | null): Cliente {
  const base = armarCliente(cuit ?? `${tipo === 'soc' ? '30' : '20'}00000000${digito}`, '', tipo === 'mono' ? 'monotributo' : 'ri');
  return { ...base, cuit, digito };
}

export const clientesDe = (e: Estado): Cliente[] => (e.modo === 'cartera' ? e.clientes : e.uno.cliente ? [e.uno.cliente] : []);
/** Cómo se nombra a un cliente en el papel; vacío para un CUIT suelto. */
export const etiqueta = (c: Cliente): string => c.nombre || (c.cuit ? conGuiones(c.cuit) : '');
export const calendarioDe = (e: Pick<Estado, 'lectura' | 'mes'>): Calendario | undefined =>
  e.lectura.tipo === 'ok' ? e.lectura.calendarios.find((c) => e.mes.startsWith(String(c.anio))) : undefined;

export function agrupar<T>(xs: readonly T[], clave: (x: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const x of xs) {
    const k = clave(x);
    const g = grupos.get(k);
    if (g) g.push(x);
    else grupos.set(k, [x]);
  }
  return grupos;
}

// --- HTML ---
const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Todo lo que se escribe en la página pasa por acá: nombres pegados, textos y lo que manda el servidor. */
export const esc = (s: string | number): string => String(s).replace(/[&<>"']/g, (x) => ENTIDADES[x] ?? x);
/** Texto propio con **negrita** y [enlace](https://…). Nunca con lo que pegó la persona. */
export const rico = (s: string): string =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, (_, texto: string, url: string) => `<a class="sub" target="_blank" rel="noopener" href="${url}">${texto}</a>`);

const TRAZOS = {
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.500A2.500 2.500 0 0 1 7.500 4H15"/>',
  imprimir: '<path d="M7 9V4h10v5M7 17H5.500A1.500 1.500 0 0 1 4 15.500v-5A1.500 1.500 0 0 1 5.500 9h13a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H17M7 14h10v6H7z"/>',
  sacar: '<path d="M6 6l12 12M18 6 6 18"/>',
  abajo: '<path d="m6 9 6 6 6-6"/>',
  candado: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  alerta: '<path d="M12 4 2.800 19.500h18.400z"/><path d="M12 10v4M12 17.200v.1"/>',
  mueve: '<path d="M4 12h13M12 7l5 5-5 5M20 5v14"/>',
  repetido: '<path d="M4 9h12M12 5l4 4-4 4M20 15H8M12 11l-4 4 4 4"/>',
  lapiz: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
} as const;
export const icono = (n: keyof typeof TRAZOS): string => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;
export const baldosa = (color: string, n: keyof typeof TRAZOS): string => `<span class="baldosa ${color}">${icono(n)}</span>`;
