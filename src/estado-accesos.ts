// Lo que la parte de accesos tiene a la vista. La clave que se muestra vive acá sólo mientras su cartel está abierto.
import { conGuiones, type Cliente } from '../compartido/lib/vencimientos/cartera';
import type { Accesos, Clave, Minutos } from './boveda';
import type { Ida } from './ingreso';
import type { ClientePacioli } from './pacioli';

export type Modo = 'a-mano' | 'pacioli' | null;
export type Pantalla = 'lista' | 'huella' | 'alta' | 'editar' | 'conectar' | 'ida';
export type Paso = 'ops' | 'huella' | 'clave' | 'error';
export interface Cartelito {
  quien: string;
  fisco: string;
  paso: Paso;
  clave: Clave | null;
  error: string;
}
export interface Formulario {
  tipo: 'nuevo' | 'otro-fisco' | 'cambiar';
  nombre: string;
  cuit: string;
  fisco: string;
  usuario: string;
  clave: string;
  aLaVista: boolean;
  error: string;
}
export interface EstadoAccesos {
  modo: Modo;
  pantalla: Pantalla;
  abierta: boolean;
  /** Ya activó la huella en este Chrome. */
  activada: boolean;
  minutos: Minutos;
  accesos: Accesos;
  uso: Record<string, number>;
  buscado: string;
  /** El cliente desplegado, y el que se edita. */
  desplegado: string | null;
  editado: string | null;
  cartelito: Cartelito | null;
  form: Formulario | null;
  ida: Ida | null;
  error: string;
  /** Esperando el sí para borrar. */
  confirmando: boolean;
  estudio: string;
  /** De qué estudio y persona es la lista de Pacioli que está a la vista. */
  duenio: string;
  dePacioli: ClientePacioli[] | null;
  /** Los fiscos de cada cliente de Pacioli, a medida que se despliegan. */
  fiscosPacioli: Record<string, string[]>;
}

export const accesosVacios = (): EstadoAccesos => ({
  modo: null, pantalla: 'lista', abierta: false, activada: false, minutos: 15, accesos: {}, uso: {}, buscado: '', desplegado: null, editado: null,
  cartelito: null, form: null, ida: null, error: '', confirmando: false, estudio: '', duenio: '', dePacioli: null, fiscosPacioli: {},
});

export interface Renglon {
  /** El CUIT; con Pacioli, su número de cliente. */
  quien: string;
  nombre: string;
  cuit: string;
  fiscos: string[];
  pacioli: number | null;
}

/** A mano: los de la lista de vencimientos más los que tienen claves y ya no están en ella. */
export function renglones(a: EstadoAccesos, lista: readonly Cliente[]): Renglon[] {
  const salida: Renglon[] =
    a.modo === 'pacioli'
      ? (a.dePacioli ?? []).map((c) => ({ quien: `p${c.id}`, nombre: c.nombre, cuit: c.cuit, fiscos: a.fiscosPacioli[c.id] ?? (c.arca ? ['arca'] : []), pacioli: c.id }))
      : [
          ...lista.flatMap((c) => (c.cuit ? [{ quien: c.cuit, nombre: c.nombre || a.accesos[c.cuit]?.nombre || conGuiones(c.cuit), cuit: c.cuit }] : [])),
          ...Object.entries(a.accesos).filter(([cuit]) => !lista.some((c) => c.cuit === cuit)).map(([cuit, x]) => ({ quien: cuit, nombre: x.nombre, cuit })),
        ].map((r) => ({ ...r, fiscos: Object.keys(a.accesos[r.cuit]?.claves ?? {}), pacioli: null }));
  return salida.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}
