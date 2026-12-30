// Lo que comparten los recorridos: un servidor local que hace de Pacioli y de los fiscos, y un Chromium propio que no
// puede salir de la máquina. Datos inventados.
//   PLAYWRIGHT_DESDE  carpeta que tiene playwright-core instalado (por omisión, esta carpeta)
//   CHROMIUM          ejecutable, si no es el que trae ese Playwright
//   CAPTURAS          carpeta donde dejar las capturas
//   ARMADA            otra `dist/` para probar, por ejemplo la de una versión anterior
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const aqui = (ruta) => new URL(ruta, import.meta.url).pathname;
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_DESDE ?? aqui('..')}/`)('playwright-core');
export const DIST = process.env.ARMADA ?? aqui('../dist');
export const taller = mkdtempSync(join(tmpdir(), 'accesos-chrome-'));
export const paso = (texto) => console.log(`✓ ${texto}`);

/** `responder(host, pedido, cuerpo)` devuelve `{ codigo, tipo, cuerpo, cabeceras }`, o `null` para cortar la conexión. */
export async function servir(responder) {
  const [clave, cert] = [join(taller, 'k.pem'), join(taller, 'c.pem')];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=local', '-keyout', clave, '-out', cert], { stdio: 'ignore' });
  const pedidos = [];
  const web = createServer({ key: readFileSync(clave), cert: readFileSync(cert) }, (q, r) => {
    let cuerpo = '';
    q.on('data', (x) => (cuerpo += x));
    q.on('end', () => {
      pedidos.push(`${q.method} ${q.headers.host}${q.url} ${JSON.stringify(q.headers)} ${cuerpo}`);
      const x = responder(q.headers.host, q, cuerpo);
      if (!x) return q.socket.destroy();
      r.writeHead(x.codigo ?? 200, { 'Content-Type': x.tipo ?? 'text/html; charset=utf-8', ...x.cabeceras }).end(x.cuerpo ?? '');
    });
  }).listen(0, '127.0.0.1');
  await new Promise((listo) => web.once('listening', listo));
  return { web, pedidos, puerto: web.address().port };
}

const abiertos = new Set();
/** Abre un Chromium con la extensión. `sitios`: los que contesta el servidor local; todo lo demás no existe. */
export async function abrir({ perfil, extension = DIST, servidor, sitios, ancho = 392, alto = 344 }) {
  const reglas = [...sitios.map((s) => `MAP ${s} 127.0.0.1:${servidor.puerto}`), 'MAP * ~NOTFOUND'].join(', ');
  const c = await chromium.launchPersistentContext(join(taller, perfil), {
    executablePath: process.env.CHROMIUM,
    headless: false,
    ignoreHTTPSErrors: true,
    acceptDownloads: true,
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: 2,
    permissions: ['clipboard-read', 'clipboard-write'],
    args: ['--headless=new', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--ignore-certificate-errors', `--host-resolver-rules=${reglas}`],
  });
  abiertos.add(c);
  const consola = [];
  c.on('console', (m) => consola.push(m.text()));
  c.on('request', (q) => !/^(chrome-extension|blob|about|data):/.test(q.url()) && servidor.pedidos.push(`navegador: ${q.method()} ${q.url()} ${q.postData() ?? ''}`));
  const fondo = c.serviceWorkers()[0] ?? (await c.waitForEvent('serviceworker', { timeout: 15_000 }));
  fondo.on('console', (m) => consola.push(m.text()));
  const p = await c.newPage();
  p.setDefaultTimeout(8_000);
  p.on('pageerror', (x) => assert.fail(`Error en el panel: ${x}`));
  await p.goto(fondo.url().replace('fondo.js', 'panel.html'));
  return { c, p, fondo, consola, carpeta: join(taller, perfil), cerrar: async () => (abiertos.delete(c), c.close()) };
}

/** Un lector de huella virtual en esa página. `prf: false`: reconoce a la persona pero no da llave. */
export async function ponerLector(c, p, prf = true) {
  const s = await c.newCDPSession(p);
  await s.send('WebAuthn.enable');
  const { authenticatorId } = await s.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true, hasPrf: prf },
  });
  return {
    /** Cuántas veces se usó la huella: sube con cada pedido. */
    usos: async () => (await s.send('WebAuthn.getCredentials', { authenticatorId })).credentials.reduce((n, x) => n + x.signCount, 0),
    dedo: (bien) => s.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: bien }),
  };
}

export async function foto(p, nombre) {
  if (!process.env.CAPTURAS) return;
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(process.env.CAPTURAS, `${nombre}.png`) });
}
/** Nada cortado, encimado ni fuera del ancho. */
export async function sinDesfase(p, donde) {
  const mal = await p.evaluate(() => {
    const marco = document.querySelector('#marco');
    const x = [];
    if (marco.scrollWidth > marco.clientWidth) x.push(`se sale del ancho: ${marco.scrollWidth} > ${marco.clientWidth}`);
    for (const n of document.querySelectorAll('.mat button, .tira div, .boton, .tabs button, .estado, h1')) if (n.scrollWidth > n.clientWidth + 1) x.push(`cortado: ${n.textContent}`);
    const pop = document.querySelector('#cartelito');
    if (!pop.hidden) {
      const [a, b] = [pop.getBoundingClientRect(), marco.getBoundingClientRect()];
      // Menos de medio píxel es redondeo.
      if (Math.min(a.left - b.left, b.right - a.right, a.top - b.top, b.bottom - a.bottom) < -0.5) x.push('el cartelito se sale');
    }
    return x;
  });
  assert.deepEqual(mal, [], donde);
}
export const ver = (p, texto) => p.getByText(texto).first().waitFor();
export const boton = (p, name) => p.getByRole('button', { name, exact: true });
/** Hasta que se cumpla algo que hay que preguntarle a Chrome. (`waitForFunction` toma por buena cualquier promesa.) */
export async function esperar(p, f, dato) {
  for (let n = 0; n < 60; n++) {
    if (await p.evaluate(f, dato)) return;
    await p.waitForTimeout(100);
  }
  assert.fail(`no pasó: ${f}`);
}
export const local = (p, clave) => p.evaluate(async (k) => (await chrome.storage.local.get(k))[k], clave);

/** Corre las partes a la vez; si una falla, muestra qué decía cada panel. Cierra todo y borra lo que dejó. */
export async function correr(partes, servidor) {
  const r = await Promise.allSettled(partes.map((f) => f()));
  for (const x of r) if (x.status === 'rejected') console.error(x.reason);
  if (r.some((x) => x.status === 'rejected')) {
    process.exitCode = 1;
    for (const c of abiertos) for (const p of c.pages()) console.error(`--- ${p.url()}\n`, await p.locator('body').innerText({ timeout: 1000 }).catch(() => ''));
  }
  await Promise.all([...abiertos].map((c) => c.close().catch(() => undefined)));
  servidor.web.closeAllConnections();
  servidor.web.close();
  rmSync(taller, { recursive: true, force: true });
}
