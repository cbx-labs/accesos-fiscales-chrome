// Arma la extensión: `dist/` (se carga en Chrome tal cual) y el .zip que se sube a la tienda. Uso: pnpm build
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { crc32, deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import sharp from 'sharp';

const aqui = (ruta) => new URL(ruta, import.meta.url);
const manifiesto = JSON.parse(await readFile(aqui('manifest.json'), 'utf8'));

await rm(aqui('dist'), { recursive: true, force: true });
await mkdir(aqui('dist/iconos'), { recursive: true });

await build({
  entryPoints: [aqui('src/panel.ts').pathname, aqui('src/fondo.ts').pathname, aqui('src/prueba-huella.ts').pathname],
  outdir: aqui('dist').pathname,
  bundle: true,
  format: 'esm',
  target: 'chrome127',
  charset: 'utf8',
  // La lectura de fechas es la de la web y mira esta variable; vacía, usa la dirección de producción.
  define: { 'import.meta.env.PUBLIC_PACIOLI_API_URL': '""' },
});

const letra = 'recursos/PlusJakartaSans-latin.woff2';
await Promise.all([
  cp(aqui('manifest.json'), aqui('dist/manifest.json')),
  cp(aqui('src/panel.html'), aqui('dist/panel.html')),
  cp(aqui('src/prueba-huella.html'), aqui('dist/prueba-huella.html')),
  cp(aqui('src/panel.css'), aqui('dist/panel.css')),
  cp(aqui('recursos/portal.webp'), aqui('dist/portal.webp')),
  cp(aqui(letra), aqui('dist/letra.woff2')),
  cp(aqui('recursos/fiscos'), aqui('dist/fiscos'), { recursive: true }),
  ...[16, 32, 48, 128].map((lado) => sharp(aqui('recursos/favicon.svg').pathname).resize(lado).png().toFile(aqui(`dist/iconos/${lado}.png`).pathname)),
]);

/** Un .zip con las carpetas y la fecha fija: el mismo código da siempre el mismo archivo. */
function comprimir(archivos) {
  const [cuerpos, indice] = [[], []];
  let desde = 0;
  for (const { nombre, datos } of archivos) {
    const ruta = Buffer.from(nombre);
    const chico = deflateRawSync(datos, { level: 9 });
    const comun = Buffer.alloc(26);
    comun.writeUInt16LE(20, 0); // versión necesaria
    comun.writeUInt16LE(0x0800, 2); // nombres en UTF-8
    comun.writeUInt16LE(8, 4); // deflate
    comun.writeUInt16LE(0x5c21, 8); // 1/1/2026
    comun.writeUInt32LE(crc32(datos), 10);
    comun.writeUInt32LE(chico.length, 14);
    comun.writeUInt32LE(datos.length, 18);
    comun.writeUInt16LE(ruta.length, 22);
    cuerpos.push(Buffer.from('PK\x03\x04', 'latin1'), comun, ruta, chico);
    const final = Buffer.alloc(14);
    final.writeUInt32LE(desde, 10);
    indice.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comun, final, ruta);
    desde += 30 + ruta.length + chico.length;
  }
  const lista = Buffer.concat(indice);
  const cierre = Buffer.alloc(22);
  cierre.write('PK\x05\x06', 'latin1');
  cierre.writeUInt16LE(archivos.length, 8);
  cierre.writeUInt16LE(archivos.length, 10);
  cierre.writeUInt32LE(lista.length, 12);
  cierre.writeUInt32LE(desde, 16);
  return Buffer.concat([...cuerpos, lista, cierre]);
}

const nombres = (await readdir(aqui('dist'), { recursive: true, withFileTypes: true }))
  .filter((x) => x.isFile())
  .map((x) => `${x.parentPath}/${x.name}`.slice(aqui('dist/').pathname.length).replace(/^\//, ''))
  .sort();
const archivos = await Promise.all(nombres.map(async (nombre) => ({ nombre, datos: await readFile(aqui(`dist/${nombre}`)) })));
const zip = `accesos-fiscales-chrome-${manifiesto.version}.zip`;
await writeFile(aqui(zip), comprimir(archivos));
console.log(`dist/ (${nombres.length} archivos) y ${zip}`);
