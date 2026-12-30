// Página suelta para probar la huella real (Touch ID, Windows Hello) con una persona. Cómo se usa: README.
import { aTexto, crearHuella, ErrorHuella, hayLector, pedirHuella } from './huella';

const [boton, pasos] = [document.getElementById('probar'), document.getElementById('pasos')];
const decir = (texto: string): void => {
  const li = document.createElement('li');
  li.textContent = texto;
  pasos?.append(li);
};
boton?.addEventListener('click', async () => {
  pasos?.replaceChildren();
  decir(navigator.userAgent.replace(/^.*?\(([^)]*)\).*?(Chrome\/\d+).*$/, '$1 · $2'));
  decir(`Lector de este equipo: ${(await hayLector()) ? 'sí' : 'no'}`);
  try {
    const { huella, secreto } = await crearHuella(true);
    decir('Alta y confirmación: bien, la misma llave las dos veces');
    for (const n of [1, 2]) {
      const otra = await pedirHuella(huella);
      if (!secreto || !otra || aTexto(otra) !== aTexto(secreto)) return decir(`Pedido ${n}: la llave CAMBIÓ. No sirve para guardar claves.`);
      decir(`Pedido ${n}: la misma llave`);
    }
    decir('RESULTADO: SIRVE');
  } catch (x) {
    decir(`RESULTADO: NO SIRVE (${x instanceof ErrorHuella ? x.motivo : 'error'})`);
  }
});
