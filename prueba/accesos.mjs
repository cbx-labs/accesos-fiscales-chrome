// Los accesos de punta a punta, contra páginas FALSAS de los fiscos servidas acá. Nunca toca un fisco real.
// «Ir» a ARCA no está acá: va en `ir-arca.mjs`, que se corre aparte.
// Uso: pnpm build && pnpm test:accesos   (variables: la cabecera de `comun.mjs`; VIEJA: `dist/` de la versión 1.0.0)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrir, boton, correr, DIST, esperar, foto, local, paso, ponerLector, sinDesfase, taller, ver } from './comun.mjs';
import { activarHuella, cargar, cartelito, CON_PERMISOS, DE_PACIOLI, enDisco, fugas, logo, pacioli, SECRETA, servidor, sitios, tocarIr } from './falsos.mjs';
import { dosPantallas, paginaQueCambia, sesionAjena } from './seguridad.mjs';

async function aMano() {
  const x = await abrir({ perfil: 'a-mano', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  await ver(p, 'Entrá a cada fisco en un clic');
  await sinDesfase(p, 'inicio');
  await foto(p, 'inicio');
  const lector = await ponerLector(c, p);
  await activarHuella(p);
  await cargar(p, { nombre: 'Distribuidora Ombú SRL', cuit: '30-70000024-5', usuario: '20-10000013-0' });
  await cargar(p, { nombre: 'Ficticio, Guido', cuit: '20-10000013-0' });
  assert.match((await local(p, 'lista')).texto, /^Distribuidora Ombú SRL\t30-70000024-5\nFicticio, Guido\t20-10000013-0$/);
  paso('activa la huella y carga clientes a mano; quedan también en la lista de vencimientos');

  // Un CUIT que no cierra no se guarda.
  await p.getByRole('button', { name: 'Agregar cliente' }).click();
  await p.getByLabel('Nombre').fill('Mal Escrito');
  await p.getByLabel('CUIT', { exact: true }).fill('20-10000013-1');
  await p.locator('#f-clave').fill('x');
  await boton(p, 'Guardar').click();
  await ver(p, 'Ese CUIT no es válido');
  await boton(p, 'Volver').click();

  // Ver: pide la huella cada vez, aunque esté abierta.
  const antes = await lector.usos();
  for (const n of [1, 2]) {
    await logo(p, 'ARCA', 'Distribuidora Ombú SRL').click();
    assert.equal((await cartelito(p).innerText()).replace(/\s+/g, ' ').trim(), 'Ir Ver');
    if (n === 1) await foto(p, 'opciones');
    assert.equal(await cartelito(p).locator('dd').count(), 0);
    await cartelito(p).getByRole('button', { name: 'Ver' }).click();
    await cartelito(p).getByText(SECRETA).waitFor();
    assert.equal(await lector.usos(), antes + n);
    await ver(p, '20-10000013-0');
    await sinDesfase(p, 'ver');
    if (n === 1) await foto(p, 'ver-clave');
    await cartelito(p).getByRole('button', { name: 'Copiar clave' }).click();
    await cartelito(p).getByText('Copiado').waitFor();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), SECRETA);
    await cartelito(p).getByRole('button', { name: 'Copiar usuario' }).click();
    await esperar(p, async () => (await navigator.clipboard.readText()) === '20100000130');
    await p.keyboard.press('Escape');
    assert.equal(await cartelito(p).isVisible(), false);
  }
  paso('«Ver» pide la huella cada vez, muestra y copia usuario y clave');

  // La ventanita se cierra y se vuelve a abrir todo el tiempo: sigue abierta sin pedir la huella.
  const otra = await c.newPage();
  await otra.goto(p.url());
  await ver(otra, 'Los que más usás');
  assert.deepEqual(await local(otra, 'uso'), { 30700000245: 2 });
  await otra.close();
  await p.bringToFront();

  // Ajustes, y el bloqueo a los 15 minutos.
  await boton(p, 'Ajustes').click();
  await sinDesfase(p, 'ajustes');
  await foto(p, 'ajustes');
  await boton(p, 'Volver').click();
  const falta = await p.evaluate(async () => ((await chrome.storage.session.get('abierta')).abierta.hasta - Date.now()) / 60_000);
  assert.ok(falta > 14.5 && falta <= 15, `se bloquea en ${falta} minutos`);
  assert.deepEqual(await fugas(x, servidor.pedidos), []);
  await p.evaluate(async () => {
    const { abierta } = await chrome.storage.session.get('abierta');
    await chrome.storage.session.set({ abierta: { ...abierta, hasta: Date.now() - 1 } });
  });
  await ver(p, 'Apoyá el dedo para abrir.');
  await sinDesfase(p, 'bloqueada');
  await foto(p, 'bloqueada');
  assert.equal(await p.evaluate(async () => (await chrome.storage.session.get('abierta')).abierta), undefined);
  await boton(p, 'Ver sólo los vencimientos').click();
  await ver(p, 'Enero 2027');
  await sinDesfase(p, 'vencimientos');
  await foto(p, 'vencimientos');
  await boton(p, 'Accesos').click();
  await boton(p, 'Desbloquear').click();
  await ver(p, 'Los que más usás');
  await boton(p, 'Bloquear').click();
  await ver(p, 'Apoyá el dedo para abrir.');
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(async () => (await chrome.storage.session.get('abierta')).abierta), undefined);
  await boton(p, 'Desbloquear').click();
  paso('se bloquea a los 15 minutos o con el candado, y los vencimientos se siguen viendo');

  // La copia en archivo y la sincronización no llevan claves.
  await boton(p, 'Ajustes').click();
  const [bajada] = await Promise.all([p.waitForEvent('download'), boton(p, 'Guardar').click()]);
  const copia = readFileSync(await bajada.path(), 'utf8');
  assert.match(copia, /Ombú/);
  assert.ok(!copia.includes(SECRETA) && !/accesos|testigo|huella/.test(copia));
  await p.locator('#b-sync').click();
  await esperar(p, async () => Object.keys(await chrome.storage.sync.get(null)).length > 0);
  assert.deepEqual(Object.keys(await p.evaluate(() => chrome.storage.sync.get(null))).sort(), ['lista', 'lista:0']);
  await boton(p, 'Volver').click();
  assert.deepEqual(await fugas(x, servidor.pedidos), []);

  // El control sirve: con una clave puesta a propósito en cada lugar, la encuentra.
  await p.evaluate(async (s) => {
    await Promise.all(['local', 'sync', 'session'].map((z) => chrome.storage[z].set({ trampa: s })));
    console.log(s);
  }, SECRETA);
  assert.deepEqual(await fugas(x, [...servidor.pedidos, `GET /?c=${SECRETA}`]), ['local', 'sync', 'session', 'consola', 'red']);
  await p.evaluate(() => Promise.all(['local', 'sync', 'session'].map((z) => chrome.storage[z].remove('trampa'))));
  paso('ninguna clave aparece sin cifrar en el almacenamiento, la sincronización, la consola, la red ni la copia');

  // Editar y borrar.
  await p.getByRole('button', { name: 'Editar claves' }).click();
  await foto(p, 'editar');
  await p.getByRole('button', { name: 'Cambiar ARCA' }).click();
  assert.equal(await p.locator('#f-usuario').inputValue(), '20-10000013-0');
  await p.locator('#f-clave').fill('Otra-1');
  await boton(p, 'Guardar').click();
  await logo(p, 'ARCA', 'Ficticio, Guido').click();
  await cartelito(p).getByRole('button', { name: 'Ver' }).click();
  await cartelito(p).getByText('Otra-1').waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Editar claves' }).click();
  await boton(p, 'Eliminar cliente y sus claves').click();
  await foto(p, 'eliminar');
  await boton(p, 'Eliminar cliente').click();
  await ver(p, 'Ficticio, Guido eliminado.');
  assert.deepEqual([Object.keys(await local(p, 'accesos')), (await local(p, 'lista')).texto], [['30700000245'], 'Distribuidora Ombú SRL\t30-70000024-5']);
  await x.cerrar();

  // Al cerrar Chrome se bloquea, y con otra huella no abre.
  const y = await abrir({ perfil: 'a-mano', extension: CON_PERMISOS, servidor, sitios });
  await ver(y.p, 'Apoyá el dedo para abrir.');
  await ponerLector(y.c, y.p);
  await boton(y.p, 'Desbloquear').click();
  await y.p.getByRole('alert').waitFor();
  assert.equal(await boton(y.p, 'Desbloquear').isVisible(), true);
  await boton(y.p, 'Ver sólo los vencimientos').click();
  await boton(y.p, 'Ajustes').click();
  await boton(y.p, 'Borrar todas las claves de esta computadora').click();
  await boton(y.p, 'Borrar las claves').click();
  await ver(y.p, 'Mi estudio usa Pacioli');
  assert.deepEqual(await y.p.evaluate(() => chrome.storage.local.get(['accesos', 'huella', 'testigo', 'uso'])), {});
  assert.match((await local(y.p, 'lista')).texto, /Ombú/);
  await y.cerrar();
  paso('cambia una clave, elimina un cliente, al cerrar Chrome queda bloqueada y se pueden borrar todas');
}

async function veinteFiscos() {
  const x = await abrir({ perfil: 'veinte', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  const lector = await ponerLector(c, p);
  await activarHuella(p);
  await cargar(p, { nombre: 'Distribuidora Ombú SRL', cuit: '30-70000024-5' });
  // Los 20 fiscos, 2 y 1.
  const ids = readFileSync(join(DIST, 'panel.js'), 'utf8').match(/id: "([a-z]+)",\s+nombre:/g).map((x) => x.match(/"([a-z]+)"/)[1]);
  assert.equal(ids.length, 20);
  await ver(p, 'Lo próximo que vence');
  await foto(p, 'uno');
  for (const id of ids.slice(1)) {
    await p.getByRole('button', { name: 'Editar claves' }).click();
    await p.getByRole('button', { name: 'Agregar otro fisco' }).click();
    await p.getByLabel('Fisco').selectOption(id);
    await p.locator('#f-clave').fill(SECRETA);
    await boton(p, 'Guardar').click();
    await p.locator('.mat button').nth(ids.indexOf(id) - 1).waitFor();
    if (id === 'agip') {
      await foto(p, 'corto');
      await sinDesfase(p, '2 fiscos');
    }
  }
  assert.equal(await p.locator('.mat button').count(), 19);
  // Dos guardados de lo mismo no se parecen: cada uno lleva su número al azar.
  assert.equal(new Set(Object.values((await local(p, 'accesos'))['30700000245'].claves).map((k) => k.iv)).size, 20);
  await p.locator('#mensaje').waitFor({ state: 'hidden' });
  await sinDesfase(p, '20 fiscos');
  const entra = await p.evaluate(() => document.querySelector('.det').getBoundingClientRect().bottom - document.querySelector('#marco').getBoundingClientRect().bottom);
  assert.ok(entra <= 0, `el desplegado de 20 fiscos no entra en la ventanita: sobran ${entra}px`);
  await foto(p, 'desplegado');

  const ver1 = async (fisco) => {
    await logo(p, fisco, 'Distribuidora Ombú SRL').click();
    await sinDesfase(p, `opciones de ${fisco}`);
    if (fisco === 'Córdoba') await foto(p, 'opciones-tabla');
    await cartelito(p).getByRole('button', { name: 'Ver' }).click();
    await cartelito(p).getByText(SECRETA).waitFor();
    await sinDesfase(p, `ver ${fisco}`);
    if (fisco === 'Córdoba') await foto(p, 'ver-tabla');
    await p.keyboard.press('Escape');
  };
  await ver1('ARCA');
  for (const n of await p.locator('.mat button').allInnerTexts()) await ver1(n.trim());
  paso('1, 2 y 20 fiscos: todo entra en 392 × 344, y «Ver» anda en ARCA y en los 19 de la tabla');

  // Va último: después de un dedo ajeno, el lector virtual de Chrome no vuelve a aceptar ninguno.
  await lector.dedo(false);
  await logo(p, 'ARCA', 'Distribuidora Ombú SRL').click();
  await cartelito(p).getByRole('button', { name: 'Ver' }).click();
  await ver(p, 'No llegamos a leer tu huella');
  assert.ok(!(await p.locator('body').innerText()).includes(SECRETA));
  paso('con un dedo ajeno, «Ver» no muestra nada');
  assert.deepEqual(await fugas(x, servidor.pedidos), []);
  await x.cerrar();
  assert.deepEqual(enDisco(x.carpeta), []);
}

async function irALosFiscos() {
  const x = await abrir({ perfil: 'ir', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  await ponerLector(c, p);
  await activarHuella(p);
  const cliente = { nombre: 'Distribuidora Ombú SRL', cuit: '30-70000024-5' };
  for (const fisco of ['agip', 'mendoza', 'arba']) await cargar(p, { ...cliente, fisco });
  const agip = await tocarIr(c, p, 'AGIP', 'Distribuidora Ombú SRL');
  await agip.waitForFunction((s) => document.querySelector('#clave')?.value === s, SECRETA);
  assert.deepEqual([await agip.locator('#cuit').inputValue(), await agip.locator('#cuit').isVisible()], ['30700000245', true]);
  await ver(p, 'Listo. Tocá «Ingresar».');
  await boton(p, 'Volver').click();
  const mendoza = await tocarIr(c, p, 'Mendoza', 'Distribuidora Ombú SRL');
  await ver(p, 'No encontramos dónde completar.');
  await mendoza.waitForTimeout(500);
  assert.deepEqual([mendoza.url(), await mendoza.locator('#password').inputValue()], ['https://atm.mendoza.gov.ar/otra', '']);
  await boton(p, 'Volver').click();
  const arba = await tocarIr(c, p, 'ARBA', 'Distribuidora Ombú SRL');
  await ver(p, 'Abrimos el sitio, sin completar.');
  await foto(p, 'sin-completar');
  await arba.waitForLoadState();
  assert.equal(await arba.locator('#clave').inputValue(), '');
  await boton(p, 'Volver').click();
  paso('AGIP se completa; en una dirección que no es la esperada o en un fisco sin comprobar, no se escribe nada');
  assert.deepEqual(await fugas(x, servidor.pedidos), []);
  await x.cerrar();
  assert.deepEqual(enDisco(x.carpeta), []);
}

async function conPacioli() {
  const x = await abrir({ perfil: 'pacioli', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  const lector = await ponerLector(c, p, false);
  await p.getByText('Mi estudio usa Pacioli').click();
  await sinDesfase(p, 'conectar');
  await foto(p, 'conectar');
  await boton(p, 'Ya inicié sesión').click();
  await ver(p, 'No hay una sesión de Pacioli abierta en este Chrome');
  const [app] = await Promise.all([c.waitForEvent('page'), boton(p, 'Iniciar sesión').click()]);
  await app.goto('https://api.pacioli.ar/entrar');
  await boton(p, 'Ya inicié sesión').click();
  await ver(p, 'Taller Ficticio SA');
  await ver(p, 'Sin clave');
  await sinDesfase(p, 'con Pacioli');
  await foto(p, 'pacioli');
  const [ficha] = await Promise.all([c.waitForEvent('page'), boton(p, 'Cargar').click()]);
  assert.equal(ficha.url(), 'https://app.pacioli.ar/studio/estudio-falso/clientes/8?tab=claves');
  assert.ok(!servidor.pedidos.some((q) => /claves\/(arca|\d+\/reveal)/.test(q)), 'pidió una clave antes de tiempo');

  const nombre = 'Taller Ficticio SA';
  await p.bringToFront(); // Chrome no pide la huella a una pestaña tapada.
  await logo(p, 'ARCA', nombre).click();
  await cartelito(p).getByRole('button', { name: 'Ver' }).click();
  await cartelito(p).getByText(DE_PACIOLI).waitFor();
  const usos = await lector.usos();
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: `Más fiscos y vencimientos de ${nombre}` }).click();
  await logo(p, 'AGIP', nombre).click();
  await cartelito(p).getByRole('button', { name: 'Ver' }).click();
  await cartelito(p).getByText(DE_PACIOLI).waitFor();
  assert.ok((await lector.usos()) > usos, 'no volvió a pedir la huella');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.mat button').count(), 1);

  const reveladas = () => servidor.pedidos.filter((q) => q.startsWith('GET') && q.includes('/claves/70/reveal')).length;
  const antes = reveladas();
  const agip = await tocarIr(c, p, 'AGIP', nombre);
  await agip.waitForFunction((s) => document.querySelector('#clave')?.value === s, DE_PACIOLI);
  await ver(p, 'Listo. Tocá «Ingresar».');
  await sinDesfase(p, 'ida');
  await foto(p, 'entrando');
  assert.equal(reveladas(), antes + 1);
  await agip.close();
  await ver(p, 'Accesos');
  assert.deepEqual(await fugas(x, servidor.pedidos), []);

  pacioli.permiso = false;
  await logo(p, 'ARCA', nombre).click();
  await cartelito(p).getByRole('button', { name: 'Ver' }).click();
  await ver(p, 'Tu usuario no tiene permiso para ver claves');
  assert.equal((await local(p, 'accesos')) ?? null, null);
  await x.cerrar();
  assert.deepEqual(enDisco(x.carpeta), []);
  paso('con Pacioli: usa la sesión abierta, pide una sola clave en el momento, respeta el permiso y no la guarda');
}

async function sinLlaveNiPermiso() {
  const x = await abrir({ perfil: 'sin-llave', servidor, sitios });
  await ponerLector(x.c, x.p, false);
  await x.p.getByText('Los cargo yo').click();
  await boton(x.p, 'Activar').click();
  await ver(x.p, 'Esta computadora no puede cifrar las claves con tu huella');
  assert.deepEqual(await x.p.evaluate(() => chrome.storage.local.get(['accesos', 'huella', 'testigo', 'modo'])), {});
  // Sin el permiso de Chrome para ese sitio, se abre y no se completa.
  const [agip] = await Promise.all([
    x.c.waitForEvent('page'),
    x.p.evaluate(async () => {
      await chrome.storage.session.set({ porIr: { quien: 'x', nombre: 'Nadie', fisco: 'agip', pacioli: null, hasta: Date.now() + 9000 } });
      await chrome.runtime.sendMessage('ir').catch(() => undefined);
    }),
  ]);
  await agip.waitForURL('https://claveciudad.agip.gob.ar/');
  await esperar(x.p, async () => (await chrome.storage.session.get('ida')).ida?.estado === 'sin-permiso');
  await x.cerrar();
  paso('donde la huella no da llave no se guarda nada; sin permiso para un sitio, se abre sin completar');
}

async function actualizar() {
  const carpeta = join(taller, 'instalada');
  const LISTA = 'Zulma Ficticia\t27-10000001-1\tMonotributo\nPanadería Inventada SRL\t30-70000002-4\tRI';
  const { VIEJA } = process.env;
  cpSync(VIEJA ?? DIST, carpeta, { recursive: true });
  let x = await abrir({ perfil: 'actualizar', extension: carpeta, servidor, sitios });
  if (VIEJA) {
    await x.p.locator('#lista').fill(LISTA);
    await boton(x.p, 'Leer la lista').click();
    await ver(x.p, '2 clientes,');
  } else await x.p.evaluate((texto) => chrome.storage.local.set({ lista: { texto, modificadaEl: Date.now(), sello: 'abcd1234', anteriores: [] }, avisar: false }), LISTA);
  const antes = await local(x.p, 'lista');
  await x.cerrar();
  cpSync(DIST, carpeta, { recursive: true });
  x = await abrir({ perfil: 'actualizar', extension: carpeta, servidor, sitios });
  await ver(x.p, '2 clientes,');
  assert.equal(await x.p.evaluate(() => chrome.runtime.getManifest().version), '2.0.0');
  assert.deepEqual(await local(x.p, 'lista'), antes);
  await boton(x.p, 'Accesos').click();
  await ponerLector(x.c, x.p);
  await x.p.getByText('Los cargo yo').click();
  await boton(x.p, 'Activar').click();
  await ver(x.p, 'Zulma Ficticia');
  assert.equal(await boton(x.p, 'Cargar').count(), 2);
  await x.cerrar();
  paso(`al actualizar desde ${VIEJA ? 'la versión 1.0.0 real' : 'los datos de la versión 1.0.0'}, la lista sigue y aparece en Accesos para cargarle claves`);
}

// Sin nada, todas a la vez, cada una en su proceso: así ninguna ve los pedidos que hizo otra. Con nombres, sólo ésas:
// `node prueba/accesos.mjs aMano`.
const partes = { aMano, veinteFiscos, irALosFiscos, conPacioli, sinLlaveNiPermiso, actualizar, sesionAjena, dosPantallas, paginaQueCambia };
const pedidas = process.argv.slice(2);
const aparte = (n) => () =>
  new Promise((listo, mal) => {
    const h = spawn(process.execPath, [import.meta.filename, n], { stdio: 'inherit' });
    h.once('error', mal).once('exit', (codigo) => (codigo === 0 ? listo() : mal(new Error(`falló ${n}`))));
  });
await correr(pedidas.length === 1 ? [partes[pedidas[0]]] : (pedidas.length ? pedidas : Object.keys(partes)).map(aparte), servidor);
