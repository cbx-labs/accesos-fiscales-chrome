// TODOS los textos de las herramientas gratis, en un solo lugar: título, bajada, botones, avisos, papel,
// archivos que se bajan y lo que se comparte. La página no tiene texto propio: cambiar una frase es cambiarla acá.
// Los que dependen de un dato son funciones. En los marcados con «rico» vale **negrita** y [enlace](https://…).
// Las fechas y las normas NO están acá: llegan del servidor (lib/vencimientos/lectura.ts).

export const plural = (n: number, uno: string, varios: string): string => `${n.toLocaleString('es-AR')} ${n === 1 ? uno : varios}`;
const enumerar = (a: readonly string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);

export const vencimientosPagina = {
  ruta: '/herramientas/vencimientos/',
  meta: {
    title: 'Vencimientos impositivos por CUIT, de toda tu cartera — Pacioli',
    description:
      'Consultá los vencimientos de todos tus clientes juntos. Pegás la lista de CUIT y ves IVA, Ganancias, monotributo, Convenio e Ingresos Brutos por día.',
  },
  /** Imagen para compartir. */
  imagen: { titulo: 'Los vencimientos de toda tu cartera', destacado: 'toda tu cartera', categoria: 'Herramienta gratis', bajada: 'Pegás la lista de clientes y ves qué vence cada día.' },
  /** El enlace del pie del sitio. */
  pie: 'Vencimientos Impositivos',
  /** El renglón de llms.txt y llms-full.txt. */
  llms: 'Herramienta gratis, sin registro: vencimientos impositivos de Argentina para toda la cartera de un estudio, según la terminación de cada CUIT',
  migas: ['Herramientas', 'Vencimientos'],
  titulo: 'Los vencimientos de toda tu cartera.',
  bajada: 'Pegá la lista de clientes de tu Excel o consultá un solo CUIT. Ves el mes por día o por cliente, y lo podés pasar a tu calendario.',
  sinScript: 'Para leer tu lista en el navegador, esta página necesita JavaScript. Las fechas oficiales están en la agenda de ARCA.',
  explica: {
    titulo: 'Qué tiene en cuenta el calendario',
    cuit: { etiqueta: 'CUIT 30 00412203 4', cuerpo: '30-00412203-', digito: '4' },
    cuitTexto: 'Las fechas van por la terminación del CUIT. Antes de buscarlas controlamos el dígito verificador: si no coincide, ese cliente queda afuera hasta que lo corrijas.',
    bloques: [
      { titulo: 'Los grupos cambian según el impuesto', texto: 'IVA tiene cinco grupos de terminaciones. Autónomos, F.931 y Ganancias, tres. El CM03 de Convenio, cuatro.' },
      { titulo: 'Qué queda afuera', texto: 'SICORE, planes de pago, regímenes de información y las provincias que todavía no pudimos verificar. Si a un cliente le falta una fecha, te lo indicamos.' },
    ],
  },
  producto: {
    ante: '// En Pacioli',
    titulo: 'Tus clientes pueden consultar sus vencimientos.',
    texto: 'Cada uno entra a un portal con la marca de tu estudio y ve lo que le vence según los impuestos en los que está inscripto.',
    puntos: [
      'También encuentra sus comprobantes y sus declaraciones juradas.',
      'Ve su deuda en ARCA y los VEP que le generaste.',
      'Está incluido en todos los planes, también en Free.',
    ],
  },
} as const;

/** El estudio inventado que se ve al entrar. El último CUIT está mal tipeado a propósito, para mostrar la corrección. */
export const listaDeEjemplo = [
  'Distrocorp SA\t30-00412203-4\tConvenio, empleador, cierre diciembre',
  'Molinos del Arroyo SRL\t30-00518834-9\tIngresos Brutos Santa Fe, empleador, cierre agosto',
  'Talleres Quillay SAS\t30-00633012-2\tIngresos Brutos Mendoza, cierre junio',
  'Ferretería Los Talas SRL\t33-00720414-6\tConvenio, empleador, cierre diciembre',
  'Bruno Ledesma\t20-00131313-5\tResponsable inscripto, Ingresos Brutos Tucumán',
  'Carla Ponti\t27-00240510-0\tResponsable inscripto, Convenio, empleador',
  'Nicolás Barrios\t20-00318822-2\tResponsable inscripto, Ingresos Brutos Buenos Aires',
  'Julieta Arce\t27-00405062-8\tMonotributo',
  'Martín Sosa\t20-00417283-4\tMonotributo, casas particulares',
  'Paula Rinaldi\t27-00523094-8\tMonotributo',
  'Diego Funes\t23-00611205-6\tMonotributo, empleador',
  'Lucía Cabral\t27-00734516-8\tMonotributo',
].join('\n');

/** La caja de la izquierda: la lista o un solo CUIT. */
export const caja = {
  modos: { etiqueta: 'Qué querés mirar', cartera: 'Toda la cartera', uno: 'Un solo CUIT' },
  privacidad: 'La lista queda en tu navegador: no la recibimos ni la guardamos.',
  ejemploTitulo: 'Estudio de ejemplo',
  ejemploBajada: 'Clientes inventados',
  leidos: (n: number) => plural(n, 'cliente leído', 'clientes leídos'),
  leidosBajada: 'De la lista que pegaste',
  pegarMiLista: 'Pegar mi lista',
  cambiarla: 'Cambiarla',
  revisar: (n: number) => (n === 1 ? 'Revisar el cliente' : `Revisar los ${n.toLocaleString('es-AR')} clientes`),
  cambiar: 'Cambiar',
  listo: 'Listo',
  sacarDeLaLista: 'Sacar de la lista',
  ultimoNumero: 'Terminación del CUIT',
  supuesto: '(supuesto)',
  sinImpuestos: 'Sin impuestos elegidos',
  pegar: {
    etiqueta: 'Pegá tu lista, un cliente por renglón',
    vacio: 'Copiá las columnas del Excel y pegalas acá.',
    /** Rico. */
    ayuda: 'Alcanza con el CUIT. Si al lado dice **monotributo**, **convenio**, **empleador**, **Mendoza** o **cierre junio**, también lo toma.',
    leer: 'Leer la lista',
    volver: 'Volver al ejemplo',
    errores: {
      vacia: 'Pegá al menos un CUIT.',
      ningunoCierra: 'Ningún CUIT de la lista es válido. Revisá los números.',
      ninguno: 'No encontramos ningún CUIT. Tienen 11 dígitos, con o sin guiones.',
    },
  },
  uno: {
    etiqueta: 'CUIT, o solo la terminación',
    muestra: '30-12345678-1',
    terminadoEn: (d: number) => `CUIT terminado en ${d}`,
    queEs: 'Qué es',
    tipos: { mono: 'Monotributo', ri: 'Inscripto', soc: 'Sociedad' },
    errores: {
      prefijo: (p: string) => `Los CUIT no empiezan con ${p}.`,
      noCierra: (dv: number | null) => `El dígito verificador no coincide. Revisá el CUIT${dv === null ? '' : `; si el error está en el último, sería ${dv}`}.`,
      largo: (n: number) => `Ingresaste ${n} dígitos. El CUIT tiene 11.`,
    },
  },
  editor: {
    impuestos: { mono: 'Monotributo', iva: 'IVA', auto: 'Autónomos', gan: 'Ganancias', f931: 'F.931', casas: 'Casas particulares' },
    ingresosBrutos: 'Ingresos Brutos',
    noPaga: 'No paga',
    convenio: 'Convenio Multilateral',
    sinCalendario: (anio: number) => ` (sin calendario ${anio})`,
    cierre: 'Mes de cierre',
  },
  resumen: { ganancias: (cierre: string) => `Ganancias (cierre ${cierre})`, convenio: 'Convenio', iibb: (p: string) => `IIBB ${p}` },
  avisos: {
    sacarlo: 'Sacarlo',
    usar: (cuit: string) => `Usar ${cuit}`,
    unCliente: 'Un cliente',
    noCierra: (nombre: string) => `${nombre}: CUIT no válido.`,
    noCierraTexto: (cuit: string, dv: number | null) =>
      `El dígito verificador de ${cuit} no coincide. Queda afuera del calendario hasta que lo revises.${dv === null ? '' : ` Si el error está en el último número, sería ${dv}.`}`,
    prefijo: (cuit: string) => `${cuit} no es un CUIT.`,
    prefijoTexto: (p: string) => `Empieza con ${p}; los CUIT empiezan con 20, 23, 24, 25, 26, 27, 30, 33 o 34.`,
    repetido: (nombre: string) => `${nombre} estaba repetido.`,
    repetidoTexto: 'Lo contamos una sola vez.',
    largo: (n: number) => `Un CUIT con ${n} dígitos:`,
    largoTexto: (renglon: string) => `«${renglon}». Tienen que ser 11.`,
    sinTipo: (n: number) => `${plural(n, 'persona', 'personas')} sin condición:`,
    sinTipoTexto: 'las tomamos como monotributistas. Tocá «Cambiar» si alguna es responsable inscripto.',
    sinCuit: (n: number) => `${plural(n, 'renglón', 'renglones')} sin CUIT: no ${n === 1 ? 'lo' : 'los'} contamos.`,
  },
  mensajes: {
    yaEstaba: 'Ese CUIT ya estaba en la lista.',
    sumamos: (nombre: string) => `Sumamos a ${nombre}.`,
  },
} as const;

/** El papel de la derecha. */
export const papel = {
  tipo: 'Papel de trabajo',
  nombre: 'Vencimientos',
  sello: {
    vigente: 'Vigente',
    vencido: 'Vencido',
    sinDatos: 'Sin fechas',
    revisado: (dia: string) => `revisado ${dia}`,
    llegaba: (dia: string) => `llegaba al ${dia}`,
    sinCalendario: (anio: number) => `sin calendario ${anio}`,
    sinConexion: 'sin conexión',
  },
  meses: { etiqueta: (anio: number) => `Mes de ${anio}`, anios: 'Año' },
  resumenCartera: (clientes: number, vencimientos: number, dias: number) =>
    `${plural(clientes, 'cliente', 'clientes')}, ${plural(vencimientos, 'vencimiento', 'vencimientos')} en ${plural(dias, 'día', 'días')}`,
  resumenUno: (cuit: string, vencimientos: number) => `CUIT ${cuit}: ${plural(vencimientos, 'vencimiento', 'vencimientos')}`,
  terminadoEn: (d: number) => `terminado en ${d}`,
  vencimientos: (n: number) => plural(n, 'vencimiento', 'vencimientos'),
  /** Rico. */
  pico: (dia: string, n: number) => `El día con más vencimientos es el **${dia}**: ${n.toLocaleString('es-AR')}.`,
  grupos: { menta: 'IVA', peri: 'Convenio e Ingresos Brutos', oro: 'Monotributo', rosa: 'Ganancias y Bienes Personales', gris: 'Autónomos y empleadores' },
  porDia: { titulo: 'Qué vence cada día', boton: 'Por día' },
  porCliente: { titulo: 'Qué le vence a cada cliente', boton: 'Por cliente' },
  nadaEnElMes: (mes: string) => `Para los impuestos elegidos no tenemos vencimientos en ${mes}.`,
  nadaDelCliente: 'Nada en este mes.',
  copiarAviso: 'Copiar aviso',
  sinClientes: { titulo: 'Todavía no hay clientes.', texto: 'Pegá tu lista o volvé al ejemplo para ver cómo queda.', boton: 'Ver el ejemplo' },
  sinNumero: { titulo: 'Elegí en qué termina el CUIT.', texto: 'Con el último dígito alcanza.' },
  exportar: { calendario: 'Agregar a mi calendario', excel: 'Copiar para Excel', imprimir: 'Imprimir o PDF' },
  fuentes: {
    titulo: 'De dónde sale cada fecha',
    ver: 'Ver la norma',
    referencia: (letra: string, norma: string) => `Fuente ${letra}: ${norma}`,
    /** Rico. */
    nota: (revisado: string) =>
      `Las fechas contemplan los feriados de la [ley 27.399](https://servicios.infoleg.gob.ar/infolegInternet/anexos/280000-284999/281835/norma.htm). Última revisión: ${revisado}. Si el organismo publica una prórroga, vale la prórroga.`,
  },
} as const;

/** Lo que falta o puede cambiar: el papel lo dice y no muestra una fecha a ojo. */
export const huecos = {
  sinFecha: (impuesto: string) => `${impuesto}: fecha sin verificar.`,
  /** `anterior`: enero y febrero, cuando lo que vence todavía es de un período del año anterior. */
  hayOtrosMeses: (anio: number, mes: string, anterior: boolean) =>
    `Tenemos cargado su calendario ${anio}, pero no lo que vence en ${mes}${anterior ? `, que es de un anticipo de ${anio - 1}` : ''}.`,
  noCargado: (anio: number) => `Todavía no cargamos su calendario ${anio}.`,
  aOjo: 'Queda sin completar',
  aQuienes: (nombres: readonly string[]) => `${nombres.length === 1 ? 'le falta' : 'les falta'} a ${enumerar(nombres)}`,
  consultala: (organismo: string) => `Consultala en ${organismo}`,
  enRentas: 'Consultala en rentas de la provincia.',
  /** Avisos de días que se pueden correr (rico): primero el del mes, si no el del año. Un año sin aviso no muestra ninguno. */
  cambios: {
    '2027-11': {
      titulo: 'Los vencimientos de noviembre pueden cambiar.',
      texto: () =>
        'El feriado del sábado 20 se puede pasar al viernes 19 o al lunes 22 ([decreto 614/2025](https://www.argentina.gob.ar/normativa/nacional/decreto-614-2025-416911/texto)). Si pasa, se corren las fechas que siguen.',
    },
    '2027': {
      titulo: 'Fechas sujetas a cambios.',
      texto: (revisado: string) =>
        `Al ${revisado} no están fijados los días no laborables turísticos de 2027. Si uno cae justo en un vencimiento, pasa al hábil siguiente.`,
    },
  } as Record<string, { titulo: string; texto: (revisado: string) => string } | undefined>,
} as const;

/** Cuando no hay fechas para mostrar: nunca aparece una vieja en su lugar. */
export const sinFechas = {
  leyendo: { titulo: 'Leyendo el calendario…', texto: 'Traemos las fechas revisadas. Es un momento.' },
  vencido: {
    titulo: 'El calendario está desactualizado.',
    parrafos: (hasta: string) => [
      `Las fechas que verificamos llegan hasta el ${hasta}.`,
      'Mientras lo actualizamos, consultalas en la agenda de ARCA y en la Comisión Arbitral.',
    ],
  },
  sinCalendario: {
    titulo: (anio: number) => `Todavía no hay calendario ${anio}.`,
    parrafos: [
      'Mientras lo cargamos, consultá las fechas en la agenda de ARCA y en la Comisión Arbitral.',
    ],
  },
  sinConexion: {
    titulo: 'No pudimos leer el calendario.',
    parrafos: ['Revisá tu conexión y probá de nuevo. Tu lista sigue acá.'],
    reintentar: 'Probar de nuevo',
  },
  mesSinConfirmar: {
    titulo: (mes: string) => `${mes} todavía no está confirmado.`,
    parrafos: (hasta: string) => [`El calendario revisado llega hasta el ${hasta}. Cuando estén verificadas todas las fechas del mes, las vas a ver acá.`],
  },
  agendaArca: 'Vencimientos de ARCA',
  comisionArbitral: 'Comisión Arbitral',
} as const;

/** Cómo se nombra cada vencimiento en el papel, en el calendario, en Excel y en el aviso. */
export const rotulos = {
  iva: (mes: string) => `IVA de ${mes}`,
  auto: (mes: string) => `Autónomos, aporte de ${mes}`,
  f931: (mes: string) => `F.931 de ${mes}`,
  casas: (mes: string) => `Casas particulares, ${mes}`,
  mono: (mes: string) => `Monotributo, cuota de ${mes}`,
  recat: 'Recategorización del monotributo',
  gsdj: (mes: string, anio: number) => `Ganancias, cierre ${mes} ${anio}: presentación`,
  gsan: (nro: number) => `Ganancias, anticipo ${nro} de 9`,
  gpdj: (anio: number) => `Ganancias y Bienes Personales ${anio}: presentación`,
  gpan: (nro: number, anio: number) => `Ganancias y Bienes Personales, anticipo ${nro} de 5 (${anio})`,
  cm03: (mes: string) => `Convenio Multilateral, ${mes} (CM03)`,
  cm05: (anio: number) => `Convenio Multilateral, anual ${anio} (CM05)`,
  iibb: (provincia: string, mes: string) => `Ingresos Brutos ${provincia}, ${mes}`,
  iibbdj: (provincia: string, anio: number) => `Ingresos Brutos ${provincia}, declaración anual ${anio}`,
} as const;

/** El impuesto sin período, para decir que falta su fecha. */
export const nombresImpuesto = {
  iva: 'IVA',
  auto: 'Autónomos',
  f931: 'F.931',
  mono: 'Monotributo, cuota',
  recat: 'Recategorización del monotributo',
  gsdj: 'Ganancias sociedades, presentación',
  gsan: 'Ganancias sociedades, anticipo',
  gpdj: 'Ganancias y Bienes Personales, presentación',
  gpan: 'Ganancias y Bienes Personales, anticipo',
  casas: 'Casas particulares',
  cm03: 'Convenio Multilateral (CM03)',
  cm05: 'Convenio Multilateral, anual (CM05)',
  iibb: (provincia: string) => `Ingresos Brutos ${provincia}`,
  iibbdj: (provincia: string) => `Ingresos Brutos ${provincia}, declaración anual`,
} as const;

export const exportacion = {
  columnas: ['Fecha', 'Vencimiento', 'Cliente', 'CUIT', 'Fuente'],
  copiadoExcel: 'Copiado. Pegalo en Excel.',
  noSeCopio: 'El navegador no dejó copiar. Probá de nuevo.',
  sinNombre: (d: number) => `Terminado en ${d}`,
  archivo: (mes: string) => `vencimientos-${mes}.ics`,
  calendarioListo: 'Abrí el archivo para agregar los vencimientos a tu calendario.',
  evento: (rotulo: string, clientes: readonly string[]) =>
    `Vence: ${rotulo}${clientes.length ? ` (${clientes.length === 1 ? clientes[0] : `${clientes.length} clientes`})` : ''}`,
  eventoFuente: (norma: string, revisado: string) => `Fuente: ${norma}. Revisado el ${revisado}.`,
  aviso: (mes: string, renglones: readonly string[]) => `Hola. En ${mes} te vence:\n${renglones.map((r) => `• ${r}`).join('\n')}`,
  avisoCopiado: (nombre: string) => `Aviso de ${nombre || 'ese cliente'} copiado. Pegalo en WhatsApp.`,
} as const;

/** Adónde mandar a buscar una fecha que no tenemos. Sin organismo en la lista: «rentas de la provincia». */
export const organismos = {
  arca: { nombre: 'la agenda de ARCA', url: 'https://www.argentina.gob.ar/arca/vencimientos' },
  comision: { nombre: 'la Comisión Arbitral', url: 'https://www.ca.gob.ar/' },
  provincias: {
    '901': { nombre: 'AGIP', url: 'https://www.agip.gob.ar/' },
    '902': { nombre: 'ARBA', url: 'https://web.arba.gov.ar/' },
    '913': { nombre: 'ATM', url: 'https://atm.mendoza.gov.ar/' },
    '915': { nombre: 'la DPR', url: 'https://dprneuquen.gob.ar/' },
    '921': { nombre: 'API', url: 'https://www.santafe.gob.ar/' },
    '923': { nombre: 'AREF', url: 'https://www.aref.gob.ar/' },
    '924': { nombre: 'la DGR', url: 'https://www.rentastucuman.gob.ar/' },
  } as Record<string, { nombre: string; url: string } | undefined>,
} as const;
