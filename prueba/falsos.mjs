// Lo falso de los recorridos de accesos: Pacioli y los fiscos servidos acá, y la búsqueda de claves sin cifrar.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { aqui, boton, DIST, foto, servir, sinDesfase, taller, ver } from './comun.mjs';

// Si alguna de éstas aparece donde no va, es una fuga.
export const SECRETA = 'Zafiro-Clave-7731';
export const DE_PACIOLI = 'Topacio-Clave-9942';
export const DE_OTRA_SESION = 'Granate-Clave-5518';
const SECRETAS = [SECRETA, DE_PACIOLI, DE_OTRA_SESION];

const cal2027 = readFileSync(aqui('./vencimientos-2027.json'), 'utf8');
const json = (x, codigo = 200) => ({ codigo, tipo: 'application/json', cuerpo: JSON.stringify(x) });
const pagina = (cuerpo) => ({ cuerpo: `<!doctype html><meta charset="utf-8"><title>Página falsa</title>${cuerpo}` });
/** `permiso`: sólo el de la sesión `falsa`. */
export const pacioli = { permiso: true };
// Las sesiones, por el valor de la cookie: cada Chromium tiene la suya. El cliente 7 existe en los dos estudios.
const SESIONES = {
  falsa: { estudio: 'estudio-falso', persona: 1, cliente: 'Taller Ficticio SA', clave: DE_PACIOLI },
  propia: { estudio: 'estudio-falso', persona: 1, cliente: 'Taller Ficticio SA', clave: DE_PACIOLI },
  otroEstudio: { estudio: 'estudio-otro', persona: 1, cliente: 'Kiosco Inventado SRL', clave: DE_OTRA_SESION },
  otraPersona: { estudio: 'estudio-falso', persona: 2, cliente: 'Taller Ficticio SA', clave: DE_OTRA_SESION },
  // Contesta todo menos de quién es.
  anonima: { estudio: 'estudio-falso', persona: null, cliente: 'Taller Ficticio SA', clave: DE_OTRA_SESION },
};
export const entrarComo = (c, sesion) => c.addCookies([{ name: 'pacioli_access', value: sesion, domain: 'api.pacioli.ar', path: '/', httpOnly: true, secure: true, sameSite: 'Strict' }]);

function responder(host, q) {
  const { pathname, searchParams } = new URL(q.url, `https://${host}`);
  if (host === 'claveciudad.agip.gob.ar') return pagina('<style>.hidden{display:none}</style><form id="frm"><div id="loginCC" class="hidden"><input id="cuit"><input id="clave" type="password"><a href="#">Ingresar</a></div><div id="loginMIBA">miBA</div></form>');
  // El campo existe, pero la dirección no es la esperada: no se completa.
  if (host === 'atm.mendoza.gov.ar') return pathname.endsWith('Login.jsp') ? { codigo: 302, cabeceras: { Location: '/otra' } } : pagina('<input id="cuit"><input id="password" type="password">');
  // Cambia de dirección, sin recargarse, apenas alguien entra al campo.
  if (host === 'www.dgrsalta.gov.ar') return pagina(`<form id="form-login"><input id="usuario" onfocus="history.pushState(null, '', '/rentassalta/otra')"><input id="password" type="password"></form>`);
  // Inventada: los campos y el botón los pone cada prueba.
  if (host === 'fisco.invalido') return pagina('');
  if (host === 'sso.arba.gov.ar') return pagina('<input id="cuit"><input id="clave" type="password">');
  if (host === 'app.pacioli.ar') return pagina('Pacioli falso');
  if (host !== 'api.pacioli.ar') return null;
  if (pathname === '/api/publico/vencimientos') return Number(searchParams.get('anio')) === 2027 ? { tipo: 'application/json', cuerpo: cal2027 } : { codigo: 404 };
  if (pathname === '/entrar') return { cuerpo: 'ok', cabeceras: { 'Set-Cookie': 'pacioli_access=falsa; Path=/; HttpOnly; Secure; SameSite=Strict' } };
  // Como el servidor de verdad: la sesión va en una cookie estricta, y un origen ajeno se rechaza.
  if (q.headers.origin) return { codigo: 403 };
  const s = SESIONES[/pacioli_access=(\w+)/.exec(q.headers.cookie ?? '')?.[1]];
  if (!s) return json({}, 401);
  if (pathname === '/api/studios/members/studio-info') return json({ id: `id-${s.estudio}`, slug: s.estudio });
  if (pathname === '/api/auth/me') return s.persona === null ? json({}, 500) : json({ id: s.persona });
  if (pathname === '/api/contactos/search-index') return json([{ id: 7, nombre: s.cliente, cuit: 30700000245, tieneClaveArca: true }, { id: 8, nombre: 'Zulma Ficticia', cuit: 27100000011, tieneClaveArca: false }]);
  if (pathname === '/api/clientes/7/claves') return json([{ id: 70, webCodigo: 'AGIP', tieneClave: true, cuitAcceso: '30700000245' }, { id: 71, webCodigo: 'ARBA', tieneClave: false }]);
  if (!pacioli.permiso && s === SESIONES.falsa) return json({}, 403);
  if (pathname === '/api/clientes/7/claves/arca') return json({ claveId: 1, cuit: 20100000130, username: '20100000130', password: s.clave });
  if (pathname === '/api/clientes/7/claves/70/reveal') return json({ claveId: 70, webCodigo: 'AGIP', password: s.clave });
  return json({}, 404);
}
export const servidor = await servir(responder);
export const sitios = ['api.pacioli.ar', 'app.pacioli.ar', 'claveciudad.agip.gob.ar', 'atm.mendoza.gov.ar', 'sso.arba.gov.ar', 'www.dgrsalta.gov.ar', 'fisco.invalido'];

// El permiso de cada sitio lo da una persona en un cartel de Chrome que no se puede tocar desde acá. Esta copia los
// trae dados; la original se usa para probar qué pasa sin ellos.
export const CON_PERMISOS = join(taller, 'con-permisos');
cpSync(DIST, CON_PERMISOS, { recursive: true });
const manifiesto = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
writeFileSync(join(CON_PERMISOS, 'manifest.json'), JSON.stringify({ ...manifiesto, host_permissions: [...manifiesto.host_permissions, ...manifiesto.optional_host_permissions] }));

export const cartelito = (p) => p.locator('#cartelito');
export const logo = (p, fisco, nombre) => p.getByRole('button', { name: `${fisco} de ${nombre}: ir o ver` });
export const activarHuella = async (p) => {
  await p.getByText('Los cargo yo').click();
  await foto(p, 'huella');
  await boton(p, 'Activar').click();
  await ver(p, 'Todavía no cargaste ningún cliente');
};
export async function cargar(p, { nombre, cuit, fisco = 'arca', usuario = '', clave = SECRETA }) {
  await p.getByRole('button', { name: 'Agregar cliente' }).first().click();
  await p.getByLabel('Nombre').fill(nombre);
  await p.getByLabel('CUIT', { exact: true }).fill(cuit);
  await p.getByLabel('Fisco').selectOption(fisco);
  if (usuario) await p.locator('#f-usuario').fill(usuario);
  await p.locator('#f-clave').fill(clave);
  await sinDesfase(p, 'alta');
  await foto(p, 'alta');
  await boton(p, 'Guardar').click();
  await ver(p, 'guardada.');
}
/** La pestaña que abre «Ir». */
export async function tocarIr(c, p, fisco, nombre) {
  await logo(p, fisco, nombre).click();
  const [nueva] = await Promise.all([c.waitForEvent('page'), cartelito(p).getByRole('button', { name: 'Ir' }).click()]);
  return nueva;
}

/** Dónde aparece una clave sin cifrar, en todo lo que la extensión escribe o manda. */
export async function fugas({ c, p, consola }, pedidos) {
  const guardado = await p.evaluate(async () => {
    const zonas = await Promise.all(['local', 'sync', 'session'].map(async (z) => [z, JSON.stringify(await chrome.storage[z].get(null))]));
    const bases = await indexedDB.databases();
    return [...zonas, ['localStorage', JSON.stringify({ ...localStorage })], ['sessionStorage', JSON.stringify({ ...sessionStorage })], ['indexedDB', JSON.stringify(bases)], ['html', document.documentElement.outerHTML]];
  });
  const todo = [...guardado, ['consola', consola.join('\n')], ['red', pedidos.map((x) => decodeURIComponent(x.replace(/%(?![\da-f]{2})/gi, '%25'))).join('\n')], ['direcciones', c.pages().map((x) => x.url()).join('\n')]];
  return todo.flatMap(([donde, texto]) => SECRETAS.filter((s) => texto.includes(s) || texto.includes(Buffer.from(s).toString('base64').slice(0, 16))).map(() => donde));
}
/** Lo mismo en los archivos del perfil, con Chrome cerrado. */
export const enDisco = (carpeta) =>
  readdirSync(carpeta, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name)).filter((ruta) => {
    const datos = readFileSync(ruta);
    return SECRETAS.some((s) => datos.includes(s) || datos.includes(Buffer.from(s, 'utf16le')));
  });
