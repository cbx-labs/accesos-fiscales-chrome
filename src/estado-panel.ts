// Lo que el panel tiene a la vista, y las cuentas que comparten sus secciones.
import { claveDe, faltantesDelMes, vencimientosDelMes, type Calendario, type Faltante, type Vencimiento } from '../compartido/lib/vencimientos/calendario';
import type { Aviso, Cliente } from '../compartido/lib/vencimientos/cartera';
import { claveMes } from '../compartido/lib/vencimientos/fechas';
import type { Lectura } from '../compartido/lib/vencimientos/lectura';
import type { EstadoAccesos } from './estado-accesos';
import type { Guardado } from './lista';

export type Seccion = 'accesos' | 'mes' | 'clientes' | 'portal' | 'ajustes' | 'lista';
export interface EstadoPanel extends Guardado {
  a: EstadoAccesos;
  clientes: Cliente[];
  avisos: Aviso[];
  lectura: Lectura;
  /** Cuándo se leyeron las fechas, si son la copia porque no hubo conexión. */
  copiaDel: number | null;
  avisar: boolean;
  seccion: Seccion;
  /** AAAA-MM; vacío hasta leer el calendario. */
  mes: string;
  hoy: string;
  buscado: string;
  /** CUIT del cliente abierto. */
  abierto: string | null;
  /** Lo que se está escribiendo en la lista. */
  borrador: string;
  error: string;
  errorCopia: string;
  /** Una copia leída que espera el sí para reemplazar la lista. */
  porReemplazar: { texto: string; clientes: number } | null;
}

export const calendarios = (e: EstadoPanel): Calendario[] => (e.lectura.tipo === 'ok' ? e.lectura.calendarios : []);
export const mesesDe = (e: EstadoPanel): string[] => calendarios(e).flatMap((c) => Array.from({ length: 12 }, (_, i) => claveMes(c.anio, i + 1)));

export interface LoQueViene {
  mes: string;
  cal: Calendario;
  vencimientos: Vencimiento[];
}
/** Para cada cliente, el primer mes en que le queda algo por vencer, con todo lo de ese mes. */
export function loQueViene(clientes: readonly Cliente[], e: EstadoPanel): Map<Cliente, LoQueViene> {
  const salida = new Map<Cliente, LoQueViene>();
  let faltan = [...clientes];
  for (const cal of calendarios(e)) {
    for (const mes of mesesDe(e).filter((m) => m.startsWith(String(cal.anio)) && m >= e.hoy.slice(0, 7))) {
      if (!faltan.length) return salida;
      for (const v of vencimientosDelMes(faltan, mes, cal)) {
        if (v.fila.vence < e.hoy) continue;
        const suyo = salida.get(v.cliente) ?? { mes, cal, vencimientos: [] };
        suyo.vencimientos.push(v);
        salida.set(v.cliente, suyo);
      }
      faltan = faltan.filter((c) => !salida.has(c));
    }
  }
  return salida;
}

export const faltantesDe = (clientes: readonly Cliente[], mes: string, cal: Calendario): Faltante[] =>
  faltantesDelMes(clientes, mes, cal).sort((a, b) => claveDe(a).localeCompare(claveDe(b)));
