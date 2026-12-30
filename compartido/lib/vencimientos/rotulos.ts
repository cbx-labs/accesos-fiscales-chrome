// Cómo se nombra cada vencimiento y la letra de su fuente: lo mismo en el papel, el calendario, Excel y el aviso.
import { nombresImpuesto, papel, rotulos } from '../../data/herramientas';
import { anticipoPersona, anticipoSociedad, type Faltante, type Impuesto, type Vencimiento } from './calendario';
import { nombreProvincia } from './cartera';
import { nombreMes } from './fechas';

type Grupo = keyof typeof papel.grupos;
export const GRUPOS: Grupo[] = ['menta', 'peri', 'oro', 'rosa', 'gris'];
const GRUPO: Record<Impuesto, Grupo> = {
  iva: 'menta', cm03: 'peri', cm05: 'peri', iibb: 'peri', iibbdj: 'peri', mono: 'oro', recat: 'oro', gsdj: 'rosa', gsan: 'rosa', gpdj: 'rosa', gpan: 'rosa', auto: 'gris', f931: 'gris', casas: 'gris',
};
/** El color con que se muestra. */
export const grupoDe = (v: Vencimiento): Grupo => GRUPO[v.fila.impuesto];

export function rotulo({ fila, cliente }: Vencimiento): string {
  const mes = nombreMes(Number(fila.periodo.slice(4)));
  const anio = Number(fila.periodo.slice(0, 4));
  const [anioVence, mesVence] = [Number(fila.vence.slice(0, 4)), Number(fila.vence.slice(5, 7))];
  switch (fila.impuesto) {
    case 'recat':
      return rotulos.recat;
    case 'gsdj':
      return rotulos.gsdj(mes, anio);
    case 'gsan':
      return rotulos.gsan(anticipoSociedad(cliente.cierre, mesVence));
    // Los anuales se presentan al año siguiente, y los anticipos 4 y 5 de personas caen en febrero y abril del otro año.
    case 'gpdj':
      return rotulos.gpdj(anioVence - 1);
    case 'gpan':
      return rotulos.gpan(anticipoPersona(mesVence), mesVence < 6 ? anioVence - 1 : anioVence);
    case 'cm05':
      return rotulos.cm05(anioVence - 1);
    case 'iibb':
      return rotulos.iibb(nombreProvincia(fila.jurisdiccion ?? ''), mes);
    case 'iibbdj':
      return rotulos.iibbdj(nombreProvincia(fila.jurisdiccion ?? ''), anio);
    default:
      return rotulos[fila.impuesto](mes);
  }
}

export const nombreFaltante = (f: Faltante): string =>
  f.impuesto === 'iibb' || f.impuesto === 'iibbdj' ? nombresImpuesto[f.impuesto](nombreProvincia(f.jurisdiccion ?? '')) : nombresImpuesto[f.impuesto];

/** A, B, C… en el orden en que aparecen las normas en el mes. */
export function letrasDeNormas(vencimientos: readonly Vencimiento[]): Map<string, string> {
  const letras = new Map<string, string>();
  for (const { fila } of vencimientos) if (!letras.has(fila.norma)) letras.set(fila.norma, String.fromCharCode(65 + letras.size));
  return letras;
}
