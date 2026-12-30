// La lista pegada → clientes y avisos. Todo pasa en el navegador: nada de acá se manda ni se guarda.
import { MESES } from './fechas.ts';

export type Obligacion = 'mono' | 'iva' | 'auto' | 'gan' | 'f931' | 'casas';
export interface Cliente {
  /** `null` cuando sólo se sabe en qué número termina. */
  cuit: string | null;
  nombre: string;
  digito: number;
  sociedad: boolean;
  /** '' no paga · 'cm' Convenio · '901' a '924' la provincia. */
  ib: string;
  /** Mes de cierre del ejercicio, 1 a 12. */
  cierre: number;
  /** El renglón no decía qué es y supusimos monotributo. */
  supuesto: boolean;
  ob: Record<Obligacion, boolean>;
}
export type Aviso =
  | { tipo: 'no-cierra'; cuit: string; nombre: string; resto: string; dv: number | null }
  | { tipo: 'prefijo'; cuit: string }
  | { tipo: 'repetido'; nombre: string }
  | { tipo: 'largo'; renglon: string; numeros: number }
  | { tipo: 'sin-cuit' };

/** Jurisdicción de Convenio → nombre y formas de escribirla. */
export const PROVINCIAS: readonly { codigo: string; nombre: string; formas: string }[] = [
  ['901', 'CABA', 'caba|capital federal|ciudad (?:aut[oó]noma )?de buenos aires|agip'],
  ['902', 'Buenos Aires', 'buenos aires|bs\\.? ?as\\.?|pba|arba'],
  ['903', 'Catamarca', 'catamarca'],
  ['904', 'Córdoba', 'c[oó]rdoba'],
  ['905', 'Corrientes', 'corrientes'],
  ['906', 'Chaco', 'chaco'],
  ['907', 'Chubut', 'chubut'],
  ['908', 'Entre Ríos', 'entre r[ií]os'],
  ['909', 'Formosa', 'formosa'],
  ['910', 'Jujuy', 'jujuy'],
  ['911', 'La Pampa', 'la pampa'],
  ['912', 'La Rioja', 'la rioja'],
  ['913', 'Mendoza', 'mendoza|mza'],
  ['914', 'Misiones', 'misiones'],
  ['915', 'Neuquén', 'neuqu[eé]n'],
  ['916', 'Río Negro', 'r[ií]o negro'],
  ['917', 'Salta', 'salta'],
  ['918', 'San Juan', 'san juan'],
  ['919', 'San Luis', 'san luis'],
  ['920', 'Santa Cruz', 'santa cruz'],
  ['921', 'Santa Fe', 'santa fe'],
  ['922', 'Santiago del Estero', 'santiago del estero|sgo\\.? del estero'],
  ['923', 'Tierra del Fuego', 'tierra del fuego|tdf'],
  ['924', 'Tucumán', 'tucum[aá]n'],
].map(([codigo = '', nombre = '', formas = '']) => ({ codigo, nombre, formas }));
export const nombreProvincia = (codigo: string): string => PROVINCIAS.find((p) => p.codigo === codigo)?.nombre ?? codigo;

// --- CUIT ---
const PREFIJOS = ['20', '23', '24', '25', '26', '27', '30', '33', '34'];
const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
export const prefijoValido = (cuit: string): boolean => PREFIJOS.includes(cuit.slice(0, 2));
export const esSociedad = (cuit: string): boolean => ['30', '33', '34'].includes(cuit.slice(0, 2));
export const conGuiones = (cuit: string): string => `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`;
/** Módulo 11 sobre los diez primeros números; `null` si con esos diez no existe ningún CUIT. */
export function verificador(cuit: string): number | null {
  const resto = 11 - (PESOS.reduce((s, peso, i) => s + Number(cuit[i]) * peso, 0) % 11);
  return resto === 11 ? 0 : resto === 10 ? null : resto;
}

// --- La lista ---
// Sin «lookbehind»: en un Safari viejo es error de sintaxis y se cae la página entera.
const CUIT = /(^|\D)(\d{2}[-.\s]?(?:\d{8}|\d{2}\.\d{3}\.\d{3})[-.\s]?\d)(?!\d)/;

// Cómo se escribe cada condición al lado del CUIT.
const AUTONOMO = 'aut[oó]nom[oa]s?';
const FORMAS = {
  mono: 'monotribut\\w*|mono|mt',
  inscripto: `ri|inscript\\w*|resp\\.? insc\\.?|${AUTONOMO}`,
  convenio: 'convenio|cm|multilateral',
  empleador: 'empleador\\w*|f?\\.?931|sueldos|empleados',
  casas: 'casas particulares|dom[eé]stic\\w*',
};
const LETRA = 'a-záéíóúñ';
const palabra = (formas: string, marcas = 'i'): RegExp => new RegExp(`(^|[^${LETRA}])(${formas})(?=[^${LETRA}]|$)`, marcas);
const CIERRE = 'cierre\\s*(?:de\\s*)?(?:[a-záéíóú]+|\\d{1,2})';
const CONDICIONES = palabra(
  [CIERRE, ...Object.values(FORMAS), ...PROVINCIAS.map((x) => x.formas), 'ingresos brutos|iibb|ib|responsable|iva|ganancias|aut[oó]nom\\w*|sociedad|local|y|de'].join('|'),
  'gi',
);
/** «Ciudad Autónoma», «C. Autónoma de Bs. As.» o «Autónoma de Buenos Aires» son el lugar, no la condición. «Autónoma, Buenos Aires» sí es condición y provincia. */
const CABA = palabra('(?:ciudad|cdad\\.?|c\\.) aut[oó]noma(?: (?:de )?(?:buenos aires|bs\\.? ?as\\.?))?|aut[oó]noma de (?:buenos aires|bs\\.? ?as\\.?)', 'gi');
/** «Convenio, empleador, cierre junio» dice qué paga el cliente: no es su nombre, aunque la lista venga sin nombres. */
const esCondicion = (x: string): boolean => !new RegExp(`[${LETRA}]`, 'i').test(x.replace(CABA, '$1caba').replace(CONDICIONES, '$1'));

/** Excel pega con tabulaciones; un CSV, con punto y coma o coma. Se corta por el primero que aparezca. */
function celdasDe(renglon: string): string[] {
  const corte = ['\t', ';', '|', ','].find((c) => renglon.includes(c));
  return (corte ? renglon.split(corte) : [renglon]).map((x) => x.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
}

export function leerCartera(texto: string): { clientes: Cliente[]; avisos: Aviso[] } {
  const clientes: Cliente[] = [];
  const avisos: Aviso[] = [];
  const vistos = new Map<string, string>();
  for (const crudo of texto.split(/\r?\n/)) {
    const renglon = crudo.trim();
    if (!renglon) continue;
    const m = CUIT.exec(renglon);
    if (!m) {
      const numeros = (renglon.match(/\d[\d.\-\s]{6,}\d/)?.[0] ?? '').replace(/\D/g, '').length;
      avisos.push(numeros >= 8 && numeros <= 13 ? { tipo: 'largo', renglon, numeros } : { tipo: 'sin-cuit' });
      continue;
    }
    const escrito = m[2] ?? '';
    const cuit = escrito.replace(/\D/g, '');
    const celdas = celdasDe(renglon);
    let nombre = '';
    let resto = '';
    if (celdas.length > 1) {
      const limpia = (x: string): string => x.replace(escrito, '').trim();
      const otras = celdas.map(limpia).filter(Boolean);
      // Antes del CUIT va el nombre, aunque sea «Mendoza»; después, «Mendoza» es dónde paga (así lo dice la ayuda).
      const previas = celdas.slice(0, celdas.findIndex((x) => x.includes(escrito))).map(limpia);
      const conLetras = (x: string): boolean => /[a-záéíóúñ]/i.test(x);
      nombre = previas.find(conLetras) ?? otras.find((x) => conLetras(x) && !esCondicion(x)) ?? '';
      const lugar = otras.indexOf(nombre);
      resto = otras.filter((_, i) => i !== lugar).join(' ');
    } else {
      const desde = m.index + (m[1] ?? '').length;
      nombre = renglon.slice(0, desde).trim();
      resto = renglon.slice(desde + escrito.length).trim();
      if (!nombre && !esCondicion(resto)) [nombre, resto] = [resto, ''];
    }
    nombre = nombre.replace(/^\d+[.)]\s*/, '').replace(/[\s:–-]+$/, '');
    const visto = vistos.get(cuit);
    if (visto !== undefined) {
      avisos.push({ tipo: 'repetido', nombre: nombre || visto });
      continue;
    }
    if (!prefijoValido(cuit)) {
      avisos.push({ tipo: 'prefijo', cuit });
      continue;
    }
    const dv = verificador(cuit);
    if (dv !== Number(cuit[10])) {
      avisos.push({ tipo: 'no-cierra', cuit, nombre, resto, dv });
      continue;
    }
    vistos.set(cuit, nombre || conGuiones(cuit));
    clientes.push(armarCliente(cuit, nombre, resto));
  }
  return { clientes, avisos };
}

/** Lo que dice el renglón al lado del CUIT manda; una persona sin nada escrito se supone monotributista. */
export function armarCliente(cuit: string, nombre: string, resto = ''): Cliente {
  const texto = resto.toLowerCase().replace(CABA, '$1caba');
  const dice = (formas: string): boolean => palabra(formas).test(texto);
  const sociedad = esSociedad(cuit);
  const mono = dice(FORMAS.mono);
  const inscripto = dice(FORMAS.inscripto);
  const general = sociedad || (inscripto && !mono);
  // Un monotributista también puede aportar como autónomo y pagar Ganancias; IVA no.
  const ademasAuto = mono && !sociedad && dice(AUTONOMO);
  const ademasGan = ademasAuto || (mono && !sociedad && dice('ganancias'));
  const ib = dice(FORMAS.convenio) ? 'cm' : (PROVINCIAS.find((p) => dice(p.formas))?.codigo ?? '');
  const escrito = /cierre\s*(?:de\s*)?([a-záéíóú]+|\d{1,2})/i.exec(texto)?.[1] ?? '';
  const cierre = Number(escrito) || (escrito ? MESES.findIndex((x) => x.startsWith(escrito.slice(0, 3))) + 1 : 0);
  return {
    cuit,
    nombre,
    digito: Number(cuit[10]),
    sociedad,
    ib,
    cierre: cierre >= 1 && cierre <= 12 ? cierre : 12,
    supuesto: !sociedad && !mono && !inscripto,
    ob: {
      mono: !general,
      iva: general,
      auto: (general && !sociedad) || ademasAuto,
      gan: general || ademasGan,
      f931: dice(FORMAS.empleador),
      casas: dice(FORMAS.casas),
    },
  };
}

/** Monotributo e IVA no van juntos: prender uno apaga el otro. Con Autónomos y Ganancias sí puede convivir. */
export function alternar(c: Cliente, ob: Obligacion): void {
  c.ob[ob] = !c.ob[ob];
  c.supuesto = false;
  if (!c.ob[ob]) return;
  // Un inscripto que pasa a Monotributo deja todo el régimen general, no sólo IVA.
  if (ob === 'mono' && c.ob.iva) c.ob.iva = c.ob.auto = c.ob.gan = false;
  if (ob === 'iva') c.ob.mono = false;
  if (ob === 'auto' && c.ob.mono) c.ob.gan = true;
}
