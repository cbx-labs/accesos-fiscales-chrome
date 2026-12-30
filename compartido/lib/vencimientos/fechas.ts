// Fechas como texto AAAA-MM-DD, sin horas ni husos: un vencimiento es un día, no un instante.
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** Mediodía local: ningún cambio de hora lo pasa de día. */
const fecha = (dia: string): Date => {
  const [a = 0, m = 1, d = 1] = dia.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
};
const dos = (n: number): string => String(n).padStart(2, '0');
const iso = (d: Date): string => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** AAAA-MM-DD que existe en el almanaque (el 31 de febrero, no). */
export const esDia = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && iso(fecha(v)) === v;

export const sumaDias = (dia: string, n: number): string => {
  const d = fecha(dia);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const diaSemana = (dia: string): number => fecha(dia).getDay();
export const nombreDia = (dia: string): string => DIAS[diaSemana(dia)] ?? '';
export const numeroDia = (dia: string): number => Number(dia.slice(8));
export const dmy = (dia: string): string => dia.split('-').reverse().join('/');
export const claveMes = (anio: number, mes: number): string => `${anio}-${dos(mes)}`;
export const nombreMes = (mes: number): string => MESES[mes - 1] ?? '';
export const ultimoDia = (mes: string): string => {
  const [a = 0, m = 1] = mes.split('-').map(Number);
  return iso(new Date(a, m, 0, 12));
};
/** 31 de diciembre de 2027 */
export const diaLargo = (dia: string): string => `${numeroDia(dia)} de ${nombreMes(Number(dia.slice(5, 7)))} de ${dia.slice(0, 4)}`;
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** El día de hoy en la Argentina, sin importar dónde esté la computadora. */
export const hoyEnArgentina = (ahora = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
