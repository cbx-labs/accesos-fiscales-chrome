// «Ir» a ARCA contra una página FALSA de dos pantallas, servida acá. El navegador no puede llegar a la ARCA real.
// Todavía sin correr de punta a punta.
// Lo corre una persona autorizada. Uso: pnpm build && pnpm test:arca   (variables: la cabecera de `comun.mjs`)
import assert from 'node:assert/strict';
import { abrir, boton, correr, paso, ponerLector, servir, sinDesfase, ver } from './comun.mjs';

const SECRETA = 'Zafiro-Clave-7731';
const enviados = [];
const pagina = (cuerpo) => ({ cuerpo: `<!doctype html><meta charset="utf-8"><title>Página falsa</title><form method="post">${cuerpo}</form>` });
const servidor = await servir((host, q, cuerpo) => {
  if (host !== 'auth.afip.gob.ar') return { codigo: 404 };
  if (q.method === 'GET') return pagina('<input id="F1:username" name="u"><input type="submit" id="F1:btnSiguiente" name="paso" value="Siguiente">');
  enviados.push(new URLSearchParams(cuerpo));
  const error = cuerpo.includes('Ingresar') ? 'Clave o usuario incorrecto' : '';
  return pagina(`<span id="F1:msg">${error}</span><input type="password" id="F1:password" name="c"><input type="submit" id="F1:btnIngresar" name="paso" value="Ingresar">`);
});

await correr(
  [
    async () => {
      const { c, p } = await abrir({ perfil: 'arca', servidor, sitios: ['api.pacioli.ar', 'auth.afip.gob.ar'] });
      await ponerLector(c, p);
      await p.getByText('Los cargo yo').click();
      await boton(p, 'Activar').click();
      await p.getByRole('button', { name: 'Agregar cliente' }).first().click();
      await p.getByLabel('Nombre').fill('Distribuidora Ombú SRL');
      await p.getByLabel('CUIT', { exact: true }).fill('30-70000024-5');
      await p.locator('#f-usuario').fill('20-10000013-0');
      await p.locator('#f-clave').fill(SECRETA);
      await boton(p, 'Guardar').click();
      await p.getByRole('button', { name: 'ARCA de Distribuidora Ombú SRL: ir o ver' }).click();
      const [arca] = await Promise.all([c.waitForEvent('page'), p.locator('#cartelito').getByRole('button', { name: 'Ir' }).click()]);
      await arca.waitForFunction((s) => document.getElementById('F1:password')?.value === s, SECRETA);
      await ver(p, 'Listo. Tocá «Ingresar».');
      await sinDesfase(p, 'ida');
      await arca.waitForTimeout(700);
      assert.deepEqual(enviados.map((x) => [x.get('paso'), x.get('u')]), [['Siguiente', '20100000130']]);
      paso('pone el usuario, pasa a la segunda pantalla, pone la clave y no toca «Ingresar»');

      // Recién ahora ingresa la persona; el fisco falso contesta que está mal y no se prueba de nuevo.
      await arca.locator('[id="F1:btnIngresar"]').click();
      await ver(p, 'El fisco no aceptó la clave.');
      assert.equal(await arca.locator('[id="F1:password"]').inputValue(), '');
      assert.equal(enviados.length, 2);
      paso('si el fisco rechaza la clave, lo dice y no prueba de nuevo');
    },
  ],
  servidor,
);
