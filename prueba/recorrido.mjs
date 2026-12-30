// Recorre los vencimientos de la extensión ya armada (`dist/`) en un Chromium real, con un servidor local que hace de
// api.pacioli.ar y devuelve 403 a los orígenes ajenos, como producción. Datos inventados. Uso: pnpm build && pnpm test:extension
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrir as abrirChrome, aqui, boton, correr, esperar, foto, local, paso, servir, taller, ver } from './comun.mjs';

const LISTA = [
  'Zulma Ficticia\t27-10000001-1\tMonotributo',
  'Panadería Inventada SRL\t30-70000002-4\tRI',
  'Bruno Inventado\t20-10000013-0\tMonotributo',
  'Taller Ficticio SA\t30-70000024-5\tRI',
].join('\n');
const DELATORES = /zulma|ficti|panader|inventad|bruno|taller|\d{2}-?\d{8}-?\d/i;

// --- El servidor ---
const cal2027 = JSON.parse(readFileSync(aqui('./vencimientos-2027.json'), 'utf8'));
const enArgentina = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(ms);
const [hoy, manana] = [enArgentina(Date.now()), enArgentina(Date.now() + 864e5)];
const api = { anda: true, conHoy: false };
const servidor = await servir((_host, q) => {
  if (!api.anda) return null;
  const anio = Number(new URL(q.url, 'https://x').searchParams.get('anio'));
  const fila = (vence, impuesto) => ({ impuesto, jurisdiccion: null, periodo: `${anio}01`, vence, terminaciones: '0123456789', norma: 'RG4186' });
  const deHoy = [fila(hoy, 'iva'), fila(manana, 'mono')].filter((f) => f.vence.startsWith(String(anio)));
  const base = anio === 2027 ? cal2027 : { ...cal2027, anio, vigenteHasta: `${anio}-12-31`, filas: [] };
  const filas = [...base.filas, ...(api.conHoy ? deHoy : [])];
  const codigo = q.headers.origin ? 403 : filas.length ? 200 : 404;
  return { codigo, tipo: 'application/json', cuerpo: codigo === 200 ? JSON.stringify({ ...base, filas }) : '' };
});

// --- El navegador ---
const abrir = async (perfil) => {
  const x = await abrirChrome({ perfil, servidor, sitios: ['api.pacioli.ar'] });
  // Sin nada cargado arranca preguntando cómo se usa; con una lista, ya abre en los vencimientos.
  const solo = x.p.getByText('Sólo quiero ver los vencimientos');
  await x.p.locator('.tabs, .op').first().waitFor();
  if (await solo.isVisible()) await solo.click();
  return x;
};
/** Con Ctrl+V, como el contador: escribir miles de renglones de otra forma tarda diez veces más. */
const pegar = async (p, texto) => {
  await p.evaluate((t) => navigator.clipboard.writeText(t), texto);
  await p.locator('#lista').focus();
  await p.keyboard.press('ControlOrMeta+A');
  await p.keyboard.press('ControlOrMeta+V');
  await p.locator('[data-accion=leer]').click();
};
/** Si ya está en los ajustes, no hay nada que tocar. */
const aAjustes = async (p) => {
  if (await boton(p, 'Ajustes').isVisible()) await boton(p, 'Ajustes').click();
};
const enLaCuenta = (p) => p.evaluate(() => chrome.storage.sync.get(null));
/** Lo de la cuenta, cuando ya terminó de subir la lista que se ve. */
const recienSubida = async (p) => {
  await esperar(p, async () => (await chrome.storage.sync.get('lista')).lista?.sello === (await chrome.storage.local.get('lista')).lista?.sello);
  return enLaCuenta(p);
};
/** Lo que hace Chrome entre dos computadoras con la misma cuenta: la segunda queda con lo que hay en la primera. */
const llevar = (p, datos) => p.evaluate(async (d) => {
  const sobran = Object.keys(await chrome.storage.sync.get(null)).filter((k) => !(k in d));
  if (Object.keys(d).length) await chrome.storage.sync.set(d);
  if (sobran.length) await chrome.storage.sync.remove(sobran);
}, datos);
async function vencimientos() {
  let uno = await abrir('uno');
  await ver(uno.p, 'Los vencimientos de tu cartera, a mano.');
  assert.equal(await uno.p.locator('#b-sync').getAttribute('aria-checked'), 'false');
  await uno.p.locator('#lista').fill(LISTA);
  await foto(uno.p, '1-pegar');
  await boton(uno.p, 'Leer la lista').click();
  await ver(uno.p, 'Enero 2027');
  await ver(uno.p, '4 clientes, 6 vencimientos');
  await ver(uno.p, 'Ganancias, anticipo 8 de 9');
  await uno.p.locator('#mensaje').waitFor({ state: 'hidden' });
  await foto(uno.p, '2-mes');
  paso('pega la lista y ve el mes; el pedido pasa con un servidor que rechaza orígenes ajenos');

  await boton(uno.p, 'Por cliente').click();
  await foto(uno.p, '3a-clientes');
  await uno.p.locator('#buscar').pressSequentially('panad');
  await ver(uno.p, 'RG 4186/2018');
  await foto(uno.p, '3-cliente');
  await boton(uno.p, 'Copiar para mandárselo').click();
  await ver(uno.p, 'Aviso de Panadería Inventada SRL copiado');
  assert.match(await uno.p.evaluate(() => navigator.clipboard.readText()), /^Hola\. En enero te vence:\n• .*IVA de diciembre/s);
  await boton(uno.p, 'Volver').click();
  await aAjustes(uno.p);
  await boton(uno.p, 'Ver').click();
  await ver(uno.p, 'Que lo vea tu cliente');
  await foto(uno.p, '4-portal');
  paso('busca un cliente, copia su aviso y ve el portal');

  await uno.cerrar();
  uno = await abrir('uno');
  await ver(uno.p, '4 clientes, 6 vencimientos');
  paso('cierra y reabre el navegador: la lista sigue');

  await aAjustes(uno.p);
  await foto(uno.p, '5-ajustes');
  const [bajada] = await Promise.all([uno.p.waitForEvent('download'), boton(uno.p, 'Guardar').click()]);
  const copia = join(taller, 'copia.json');
  await bajada.saveAs(copia);
  const dos = await abrir('dos');
  writeFileSync(join(taller, 'mala.json'), '{"hola":1}');
  await dos.p.locator('#archivo').setInputFiles(join(taller, 'mala.json'));
  await ver(dos.p, 'Ese archivo no es una copia de tu lista');
  await dos.p.locator('#archivo').setInputFiles(copia);
  await ver(dos.p, '4 clientes, 6 vencimientos');
  assert.equal((await local(dos.p, 'lista')).texto, LISTA);
  await dos.p.evaluate(() => chrome.storage.local.clear());
  await dos.p.reload();
  await dos.p.getByText('Sólo quiero ver los vencimientos').click();
  await pegar(dos.p, 'Otra Inventada SA\t30-70000024-5');
  await ver(dos.p, '1 cliente,');
  await aAjustes(dos.p);
  await dos.p.locator('#archivo').setInputFiles(copia);
  await ver(dos.p, '¿La reemplazamos?');
  await foto(dos.p, '6-recuperar');
  assert.equal((await local(dos.p, 'lista')).texto, 'Otra Inventada SA\t30-70000024-5');
  await boton(dos.p, 'Dejar la que tengo').click();
  paso('la copia en archivo se recupera en un perfil nuevo; una mala se rechaza y una buena pregunta antes de reemplazar');

  await dos.cerrar();

  api.anda = false;
  await uno.p.evaluate(async () => {
    const { fechas } = await chrome.storage.local.get('fechas');
    await chrome.storage.local.set({ fechas: { ...fechas, leidaEl: fechas.leidaEl - 25 * 36e5 } });
  });
  await uno.p.reload();
  await ver(uno.p, /No pudimos leer las fechas de nuevo\. Estas son las del \d\d\/\d\d\/\d{4} a las \d\d:\d\d\./);
  await ver(uno.p, '4 clientes, 6 vencimientos');
  await foto(uno.p, '10-sin-conexion');
  Object.assign(api, { anda: true, conHoy: true });
  await boton(uno.p, 'Probar de nuevo').click();
  await uno.p.getByText('No pudimos leer').waitFor({ state: 'detached' });
  paso('sin conexión usa la copia y dice de cuándo es');

  // Leída hace un rato, cuando el calendario de este año todavía no estaba: se vuelve a pedir sin esperar las 24 horas.
  await uno.p.evaluate(() => chrome.storage.local.set({ fechas: { leidaEl: Date.now(), lectura: { tipo: 'vencido', hasta: '2025-12-31' } } }));
  await uno.p.reload();
  await ver(uno.p, /4 clientes, \d+ vencimientos/);
  assert.equal((await local(uno.p, 'fechas')).lectura.tipo, 'ok');
  paso('una copia reciente sin el año en curso no tapa el calendario nuevo');

  await uno.fondo.evaluate(async () => {
    for (let i = 0; i < 40 && !(await chrome.action.getBadgeText({})); i++) await new Promise((r) => setTimeout(r, 100));
  });
  assert.equal(await uno.fondo.evaluate(() => chrome.action.getBadgeText({})), '2');
  const alarmas = await uno.fondo.evaluate(async () => (await chrome.alarms.getAll()).map((a) => [a.name, a.scheduledTime]));
  const nueve = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Object.fromEntries(alarmas).aviso);
  assert.equal(nueve, '09:00');
  if (Date.now() >= Date.parse(`${hoy}T09:00:00-03:00`)) {
    const avisos = await uno.fondo.evaluate(async () => {
      await chrome.alarms.create('aviso', { when: Date.now() });
      for (let i = 0; i < 80 && !(await chrome.storage.local.get('avisadoEl')).avisadoEl; i++) await new Promise((r) => setTimeout(r, 100));
      return Object.keys(await chrome.notifications.getAll());
    });
    assert.deepEqual(avisos, [`vencen-${hoy}`]);
    await uno.p.evaluate(() => chrome.storage.local.remove('avisadoEl'));
    await uno.cerrar();
    uno = await abrir('uno');
    await esperar(uno.p, async (dia) => (await chrome.storage.local.get('avisadoEl')).avisadoEl === dia, hoy);
  } else console.log('· todavía no son las 9: el aviso no se probó');
  paso('el ícono cuenta los de hoy y el aviso del día anterior sale a las 9, o al abrir Chrome si estaba cerrado');

  await uno.cerrar();
}
async function sincronizacion() {
  const uno = await abrir('sync-uno');
  await pegar(uno.p, LISTA);
  await ver(uno.p, '4 clientes, 6 vencimientos');
  await aAjustes(uno.p);
  await uno.p.locator('#b-sync').click();
  await uno.p.locator('#b-sync[aria-checked=true]').waitFor();
  const cuenta = await recienSubida(uno.p);
  assert.deepEqual(Object.keys(cuenta).sort(), ['lista', 'lista:0']);
  const tres = await abrir('tres');
  await tres.p.locator('#b-sync').click();
  await ver(tres.p, 'Todavía no llegó ninguna lista de tu cuenta');
  await llevar(tres.p, cuenta);
  await ver(tres.p, '4 clientes, 6 vencimientos');
  assert.equal((await local(tres.p, 'lista')).texto, LISTA);
  await aAjustes(tres.p);
  await foto(tres.p, '7-sincronizada');
  paso('con la sincronización prendida, la lista queda en chrome.storage.sync y otro perfil la lee de ahí');

  const cambiar = async (p, texto) => (await aAjustes(p), await boton(p, 'Cambiar').click(), await pegar(p, texto));
  await cambiar(uno.p, `${LISTA}\nUno Inventado\t27-10000001-1`);
  await cambiar(tres.p, LISTA.split('\n').slice(0, 3).join('\n'));
  await ver(tres.p, '3 clientes,');
  await llevar(uno.p, await recienSubida(tres.p));
  await ver(uno.p, 'Cambiaste la lista en dos computadoras.');
  await ver(uno.p, '3 clientes,');
  await foto(uno.p, '8-choque');
  assert.match((await local(uno.p, 'otras'))[0].texto, /Uno Inventado/);
  await boton(uno.p, 'Usar la otra').click();
  // El aviso también dice «4 clientes,»: recién cuando se va, la otra lista quedó guardada.
  await uno.p.getByText('Cambiaste la lista').waitFor({ state: 'detached' });
  await ver(uno.p, '4 clientes,');
  await llevar(tres.p, await recienSubida(uno.p));
  await ver(tres.p, '4 clientes,');
  assert.equal(await tres.p.getByText('Cambiaste la lista').count(), 0);
  paso('dos computadoras cambian a la vez: gana la última, la otra queda guardada con aviso; un cambio en cadena no avisa');

  await aAjustes(uno.p);
  await uno.p.locator('#b-sync').click();
  await uno.p.locator('#b-sync[aria-checked=false]').waitFor();
  assert.deepEqual(await enLaCuenta(uno.p), {});
  assert.match((await local(uno.p, 'lista')).texto, /Uno Inventado/);
  await llevar(tres.p, {});
  await ver(tres.p, 'La sincronización se apagó desde otra computadora');
  assert.deepEqual(await enLaCuenta(tres.p), {});
  paso('apagarla borra lo de la cuenta, conserva lo local y la otra computadora no lo vuelve a subir');

  const verificador = (d) => (11 - ([5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, x, i) => s + x * Number(d[i]), 0) % 11)) % 11;
  const muchos = (n) => Array.from({ length: n * 2 }, (_, i) => `20${String(10_000_100 + i)}`).filter((d) => verificador(d) < 10).slice(0, n).map((d, i) => `Cliente Inventado «${i}» <ñandú>\t${d}${verificador(d)}\tMonotributo`).join('\n');
  await boton(tres.p, 'Entendido').click();
  await cambiar(tres.p, muchos(1000));
  await ver(tres.p, '1.000 clientes,');
  await aAjustes(tres.p);
  await tres.p.locator('#b-sync').click();
  await tres.p.locator('#b-sync[aria-checked=true]').waitFor();
  const grande = await recienSubida(tres.p);
  const pesos = Object.entries(grande).map(([k, v]) => k.length + Buffer.byteLength(JSON.stringify(v)));
  assert.ok(pesos.length > 8 && Math.max(...pesos) < 8192, `trozos: ${pesos}`);
  await cambiar(tres.p, muchos(2000));
  await ver(tres.p, 'Tu lista supera los 100 KB');
  await ver(tres.p, '2.000 clientes,');
  assert.deepEqual(await enLaCuenta(tres.p), {});
  await foto(tres.p, '9-no-entra');
  paso(`1.000 clientes van en ${pesos.length} datos de hasta ${Math.max(...pesos)} bytes; 2.000 no entran: avisa y queda local`);
  await tres.cerrar();
  await uno.cerrar();
}
async function todo() {
  await Promise.all([vencimientos(), sincronizacion()]);
  const ajenos = servidor.pedidos.filter((x) => DELATORES.test(decodeURIComponent(x)) || (x.startsWith('navegador:') && !/^navegador: GET https:\/\/api\.pacioli\.ar\/api\/publico\/vencimientos\?anio=\d{4} $/.test(x)));
  assert.deepEqual(ajenos, []);
  assert.ok(servidor.pedidos.some((x) => x.startsWith('GET api.pacioli.ar/api/publico/vencimientos?anio=')));
  paso(`${servidor.pedidos.length} pedidos de red revisados: todos piden el calendario de un año, ninguno lleva un nombre ni un CUIT`);
}
await correr([todo], servidor);
