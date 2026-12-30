// Lo que la persona se lleva: el archivo para el calendario, las celdas para Excel y el aviso al cliente.
import { exportacion as t } from '../../data/herramientas';
import { claveDe, type Calendario, type Vencimiento } from './calendario';
import { conGuiones } from './cartera';
import { agrupar, etiqueta } from './estado';
import { dmy, nombreDia, nombreMes, sumaDias } from './fechas';
import { rotulo } from './rotulos';

const escapar = (s: string): string => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
/** RFC 5545: renglones de hasta 75 bytes; los que siguen empiezan con un espacio. */
function plegar(renglon: string): string {
  const bytes = new TextEncoder();
  const partes: string[] = [];
  let parte = '';
  for (const letra of renglon) {
    if (bytes.encode(parte + letra).length > (partes.length ? 73 : 74)) {
      partes.push(parte);
      parte = '';
    }
    parte += letra;
  }
  return [...partes, parte].join('\r\n ');
}

/** Un evento de día entero por vencimiento, con los clientes adentro. */
export function archivoCalendario(v: readonly Vencimiento[], cal: Calendario, ahora = new Date()): string {
  const sello = `${ahora.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  const eventos = [...agrupar(v, (x) => `${x.fila.vence}|${rotulo(x)}`).values()].flatMap((xs, i) => {
    const [primero] = xs;
    if (!primero) return [];
    const { fila } = primero;
    const clientes = xs.map((x) => etiqueta(x.cliente)).filter(Boolean);
    const fuente = t.eventoFuente(cal.normas[fila.norma]?.titulo ?? '', dmy(cal.revisadoEl));
    return [
      'BEGIN:VEVENT',
      `UID:${fila.vence}-${claveDe(fila)}-${fila.periodo}-${i}@pacioli.ar`,
      `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${fila.vence.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${sumaDias(fila.vence, 1).replace(/-/g, '')}`,
      plegar(`SUMMARY:${escapar(t.evento(rotulo(primero), clientes))}`),
      plegar(`DESCRIPTION:${escapar(clientes.length ? `${clientes.join('\n')}\n\n${fuente}` : fuente)}`),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ];
  });
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pacioli//Vencimientos//ES', 'CALSCALE:GREGORIAN', ...eventos, 'END:VCALENDAR'].join('\r\n')}\r\n`;
}

/** Un nombre pegado que empieza como fórmula (=, +, -, @) viaja con apóstrofo: la planilla lo toma como texto. */
const celda = (s: string): string => (/^\s*[=+\-@]/.test(s) ? `'${s}` : s).replace(/[\t\r\n]+/g, ' ');

/** Celdas separadas por tabulaciones: se pegan directo en una planilla. */
export const celdasExcel = (v: readonly Vencimiento[], cal: Calendario): string =>
  [
    t.columnas,
    ...v.map((x) => [
      dmy(x.fila.vence),
      rotulo(x),
      etiqueta(x.cliente) || t.sinNombre(x.cliente.digito),
      x.cliente.cuit ? conGuiones(x.cliente.cuit) : '',
      cal.normas[x.fila.norma]?.titulo ?? '',
    ]),
  ]
    .map((celdas) => celdas.map(celda).join('\t'))
    .join('\n');

export const avisoParaCliente = (v: readonly Vencimiento[], mes: string): string =>
  t.aviso(
    nombreMes(Number(mes.slice(5))),
    v.map((x) => `${nombreDia(x.fila.vence)} ${dmy(x.fila.vence).slice(0, 5)}: ${rotulo(x)}`),
  );

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = texto;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const copiado = document.execCommand('copy');
    area.remove();
    return copiado;
  }
}

export function bajar(nombre: string, contenido: string, tipo: string): void {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
}
