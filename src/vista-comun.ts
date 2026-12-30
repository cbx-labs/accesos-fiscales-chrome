// Lo que comparten los accesos y los vencimientos: buscar un cliente, y el color y el nombre corto de cada impuesto.
import type { Impuesto, Vencimiento } from '../compartido/lib/vencimientos/calendario';

const llano = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Por partes del nombre, en cualquier orden, o por los números del CUIT. */
export function coincide(c: { nombre: string; cuit: string | null }, texto: string): boolean {
  const palabras = llano(texto).split(/\s+/).filter(Boolean);
  const numeros = /^[\d.\s-]+$/.test(texto) ? texto.replace(/\D/g, '') : '';
  return Boolean(numeros && c.cuit?.includes(numeros)) || palabras.every((p) => llano(c.nombre).includes(p));
}

/** Canon COLOR-9: IVA oro, Convenio lavanda, Ingresos Brutos lila. */
const VISTA: Record<Impuesto, [color: string, corto: string]> = {
  iva: ['oro', 'IVA'], cm03: ['peri', 'Convenio'], cm05: ['peri', 'Convenio'], iibb: ['lila', 'Ing. Brutos'], iibbdj: ['lila', 'Ing. Brutos'],
  mono: ['menta', 'Monotributo'], recat: ['menta', 'Recategorizar'], gsdj: ['rosa', 'Ganancias'], gsan: ['rosa', 'Ganancias'], gpdj: ['rosa', 'Ganancias'], gpan: ['rosa', 'Ganancias'],
  auto: ['gris', 'Autónomos'], f931: ['naranja', 'F.931'], casas: ['gris', 'Casas part.'],
};
export const colorDe = (v: Vencimiento): string => VISTA[v.fila.impuesto][0];
export const cortoDe = (v: Vencimiento): string => VISTA[v.fila.impuesto][1];
