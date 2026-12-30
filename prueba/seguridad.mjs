// Los dos casos en que una clave podía terminar donde no va: otra sesión de Pacioli y una página que cambia de dirección.
// Los corre `accesos.mjs`. Contra una versión anterior: ARMADA=<su dist/> node prueba/accesos.mjs …
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { abrir, aqui, boton, esperar, foto, paso, ponerLector, sinDesfase, taller, ver } from './comun.mjs';
import { activarHuella, cargar, cartelito, CON_PERMISOS, DE_OTRA_SESION, DE_PACIOLI, enDisco, entrarComo, fugas, logo, SECRETA, servidor, sitios, tocarIr } from './falsos.mjs';

const TALLER = 'Taller Ficticio SA';
const KIOSCO = 'Kiosco Inventado SRL';
/** Corre todos aunque uno falle, y dice cuáles fallaron. */
async function casos(lista) {
  const mal = [];
  for (const [nombre, f] of Object.entries(lista)) await f().catch((x) => mal.push(`✗ ${nombre}: ${String(x.message).split('\n')[0]}`));
  assert.deepEqual(mal, []);
}
/** Cuántas claves se le pidieron a Pacioli con esa sesión. */
const pedidas = (sesion) => servidor.pedidos.filter((q) => /^GET api\.pacioli\.ar\/api\/clientes\/7\/claves\/(arca|70\/reveal)/.test(q) && q.includes(`pacioli_access=${sesion}`)).length;

export async function sesionAjena() {
  const x = await abrir({ perfil: 'sesion', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  await ponerLector(c, p, false);
  await entrarComo(c, 'propia');
  await p.bringToFront();
  await p.getByText('Mi estudio usa Pacioli').click();
  await boton(p, 'Ya inicié sesión').click();
  await ver(p, TALLER);
  /** Con la lista del estudio propio a la vista, la sesión pasa a ser otra. */
  const cambiarA = async (sesion) => {
    await entrarComo(c, 'propia');
    await p.evaluate(() => chrome.storage.session.remove(['cartera', 'ida', 'pendiente']));
    await p.reload();
    await ver(p, TALLER);
    await p.getByRole('button', { name: `Más fiscos y vencimientos de ${TALLER}` }).click();
    await logo(p, 'AGIP', TALLER).waitFor();
    await entrarComo(c, sesion);
    await p.bringToFront();
  };
  const nadaDeOtro = async (sesion) => {
    assert.equal(pedidas(sesion), 0, `pidió una clave con la sesión «${sesion}»`);
    for (const q of c.pages()) assert.ok(!(await q.content()).includes(DE_OTRA_SESION), 'se ve una clave de la otra sesión');
  };
  const verCon = (sesion, dice) => async () => {
    await cambiarA(sesion);
    await logo(p, 'ARCA', TALLER).first().click();
    await cartelito(p).getByRole('button', { name: 'Ver' }).click();
    await Promise.race([ver(p, dice), cartelito(p).getByText(DE_OTRA_SESION).waitFor()]);
    await nadaDeOtro(sesion);
  };
  await casos({
    '«Ver» con la sesión de otro estudio': async () => {
      await verCon('otroEstudio', 'Cambió la sesión de Pacioli')();
      await ver(p, KIOSCO);
      assert.equal(await p.getByText(TALLER).count(), 0);
      await sinDesfase(p, 'cambió la sesión');
      await foto(p, 'otra-sesion');
    },
    '«Ver» con la sesión de otra persona': verCon('otraPersona', 'Cambió la sesión de Pacioli'),
    '«Ver» sin poder saber de quién es la sesión': verCon('anonima', 'No pudimos hablar con Pacioli'),
    '«Ir» con la sesión de otro estudio': async () => {
      await cambiarA('otroEstudio');
      const agip = await tocarIr(c, p, 'AGIP', TALLER);
      await esperar(p, async () => ['otra-sesion', 'completo'].includes((await chrome.storage.session.get('ida')).ida?.estado));
      assert.equal(await agip.locator('#clave').inputValue(), '');
      assert.equal(await agip.locator('#cuit').inputValue(), '');
      await nadaDeOtro('otroEstudio');
      await ver(p, 'Cambió la sesión de Pacioli');
      await foto(p, 'otra-sesion-ir');
      await agip.close();
    },
    'los fiscos de un cliente con la sesión de otro estudio': async () => {
      await cambiarA('otroEstudio');
      const antes = servidor.pedidos.length;
      await p.getByRole('button', { name: 'Más fiscos y vencimientos de Zulma Ficticia' }).click();
      await ver(p, KIOSCO);
      assert.ok(!servidor.pedidos.slice(antes).some((q) => q.includes('/clientes/8/claves')));
    },
    'la lista guardada, al volver a abrir con otra sesión': async () => {
      await cambiarA('otroEstudio');
      await p.reload();
      await ver(p, KIOSCO);
      assert.equal(await p.getByText(TALLER).count(), 0);
    },
    'lo pendiente que sigue en una ventana aparte': async () => {
      await cambiarA('otroEstudio');
      await p.evaluate(() => chrome.storage.session.set({ pendiente: { que: 'ver', quien: 'p7', fisco: 'arca', duenio: 'id-estudio-falso|1' } }));
      const v = await c.newPage();
      await v.goto(`${p.url()}?ventana=1`);
      await v.getByText('Cambió la sesión de Pacioli').first().waitFor({ timeout: 4000 });
      assert.equal(await cartelito(v).isVisible(), false);
      await nadaDeOtro('otroEstudio');
      await v.close();
    },
  });
  assert.deepEqual(await fugas(x, servidor.pedidos), []);
  await x.cerrar();
  assert.deepEqual(enDisco(x.carpeta), []);
  paso('con la sesión de otro estudio o de otra persona, o sin saber de quién es, no se pide ni se muestra nada y se vuelve a cargar');
}

/** Usuario y clave en dos pantallas, en un fisco inventado: la clave ya está en mano cuando cambia la sesión. */
export async function dosPantallas() {
  const extension = join(taller, 'dos-pantallas');
  cpSync(CON_PERMISOS, extension, { recursive: true });
  const fondo = readFileSync(join(extension, 'fondo.js'), 'utf8');
  const conPaso = fondo.replace('clave: "#frm #clave"', 'clave: "#frm #clave", siguiente: "#frm #paso"');
  assert.notEqual(conPaso, fondo);
  writeFileSync(join(extension, 'fondo.js'), conPaso);
  const x = await abrir({ perfil: 'dos-pantallas', extension, servidor, sitios });
  const { c, p } = x;
  await c.addInitScript(() => {
    if (location.host !== 'claveciudad.agip.gob.ar') return;
    addEventListener('DOMContentLoaded', () => {
      const clave = document.querySelector('#clave');
      const siguiente = Object.assign(document.createElement('button'), { id: 'paso', type: 'button', textContent: ' Siguiente ' });
      siguiente.onclick = () => (document.title = 'pasó');
      clave.replaceWith(siguiente);
      addEventListener('segunda', () => siguiente.replaceWith(clave));
    });
  });
  await entrarComo(c, 'propia');
  await p.bringToFront();
  await p.getByText('Mi estudio usa Pacioli').click();
  await boton(p, 'Ya inicié sesión').click();
  const hastaLaSegunda = async () => {
    await p.getByRole('button', { name: `Más fiscos y vencimientos de ${TALLER}` }).click();
    const agip = await tocarIr(c, p, 'AGIP', TALLER);
    await agip.waitForFunction(() => document.title === 'pasó');
    return agip;
  };
  const segunda = (agip) => agip.evaluate(() => dispatchEvent(new Event('segunda')));

  const antes = pedidas('propia');
  const bien = await hastaLaSegunda();
  await segunda(bien);
  await bien.waitForFunction((s) => document.querySelector('#clave')?.value === s, DE_PACIOLI);
  assert.equal(pedidas('propia'), antes + 1, 'pidió dos veces la misma clave');
  await bien.close();
  await p.reload();
  await ver(p, TALLER);

  const mal = await hastaLaSegunda();
  await entrarComo(c, 'otroEstudio');
  await segunda(mal);
  await esperar(p, async () => ['otra-sesion', 'completo'].includes((await chrome.storage.session.get('ida')).ida?.estado));
  assert.equal(await mal.locator('#clave').inputValue(), '', 'puso la clave que tenía en mano con la sesión de otro estudio');
  assert.equal(await p.evaluate(async () => (await chrome.storage.session.get('ida')).ida.estado), 'otra-sesion');
  assert.equal(pedidas('otroEstudio'), 0);
  await x.cerrar();
  paso('en dos pantallas pide la clave una sola vez, y si la sesión cambia entre una y otra no la pone');
}

export async function paginaQueCambia() {
  const x = await abrir({ perfil: 'cambia', extension: CON_PERMISOS, servidor, sitios });
  const { c, p } = x;
  // La función que corre dentro de la página, armada sola desde su módulo, en una dirección inventada.
  const { outputFiles } = await build({
    stdin: { contents: "export { enLaPagina } from '../src/ingreso.ts'", resolveDir: aqui('.') },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'ingreso',
    target: 'chrome127',
  });
  const ingreso = { paginas: ['https://fisco.invalido/ingreso'], usuario: '#u', clave: '#c', siguiente: '#paso' };
  const q = await c.newPage();
  /** `html`: la página; `antes`: lo que hace ella sola. Devuelve lo que quedó escrito y cuántas veces se tocó el botón. */
  const completar = async (html, antes = '') => {
    await q.goto(ingreso.paginas[0]);
    await q.addScriptTag({ content: outputFiles[0].text });
    return q.evaluate(`(async () => {
      window.toques = 0;
      document.body.innerHTML = ${JSON.stringify(html)};
      ${antes}
      const r = await ingreso.enLaPagina(${JSON.stringify(ingreso)}, { usuario: '20100000130', clave: ${JSON.stringify(SECRETA)} });
      return { r: r !== null, u: document.querySelector('#u')?.value, c: document.querySelector('#c')?.value, toques };
    })()`);
  };
  const CAMPOS = '<input id="u"><input id="c" type="password">';
  const MUDARSE = `history.pushState(null, '', '/otra')`;
  await casos({
    'sin cambios, completa': async () => assert.deepEqual(await completar(CAMPOS), { r: true, u: '20100000130', c: SECRETA, toques: 0 }),
    'cambia durante la espera': async () =>
      assert.deepEqual(await completar('', `setTimeout(() => { ${MUDARSE}; document.body.innerHTML = ${JSON.stringify(CAMPOS)}; }, 400);`), { r: false, u: '', c: '', toques: 0 }),
    'cambia entre el usuario y la clave': async () => assert.equal((await completar(CAMPOS, `document.querySelector('#u').oninput = () => ${MUDARSE};`)).c, ''),
    'cambia antes de tocar el botón': async () =>
      assert.equal((await completar('<input id="u"><button id="paso" onclick="toques++">Siguiente</button>', `document.querySelector('#u').oninput = () => ${MUDARSE};`)).toques, 0),
    ...Object.fromEntries(
      ['Ingresar', 'Continuar', 'Iniciar sesión', 'Siguiente e ingresar', ''].map((dice) => [
        `el botón dice «${dice}»`,
        async () => {
          assert.equal((await completar(`<input id="u"><button id="paso" onclick="toques++">${dice}</button>`)).toques, 0);
          assert.equal((await completar(`<input id="u"><input type="button" id="paso" onclick="toques++" value="${dice}">`)).toques, 0);
        },
      ]),
    ),
    'el botón dice «Siguiente»': async () => {
      assert.equal((await completar('<input id="u"><button id="paso" onclick="toques++"> Siguiente </button>')).toques, 1);
      assert.equal((await completar('<input id="u"><input type="button" id="paso" onclick="toques++" value="Siguiente">')).toques, 1);
    },
    // De punta a punta, con «Ir»: la página se muda apenas se entra al campo.
    'con «Ir», cambia al entrar al campo': async () => {
      await p.bringToFront();
      await ponerLector(c, p);
      await activarHuella(p);
      await cargar(p, { nombre: 'Distribuidora Ombú SRL', cuit: '30-70000024-5', fisco: 'salta' });
      const salta = await tocarIr(c, p, 'Salta', 'Distribuidora Ombú SRL');
      await salta.waitForURL('**/rentassalta/otra');
      await ver(p, 'No encontramos dónde completar.');
      assert.deepEqual([await salta.locator('#usuario').inputValue(), await salta.locator('#password').inputValue()], ['', '']);
    },
  });
  await x.cerrar();
  paso('si la página cambia de dirección no se escribe ni se toca nada, y sólo se toca un botón que dice «Siguiente»');
}
