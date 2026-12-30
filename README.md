# Accesos fiscales y vencimientos

Extensión de Chrome de [Pacioli](https://pacioli.ar) para estudios contables de Argentina.

- **Accesos:** tus clientes con el logo de cada organismo fiscal. «Ir» abre el sitio con usuario y clave puestos; «Ver» los muestra.
- **Vencimientos:** qué vence cada mes para tu lista de clientes, con las fechas que publica Pacioli.

Todavía no está en la tienda de Chrome.

## Instalarla desde el código

Hace falta Node 22.12 o posterior.

1. `npm install` y `npm run build`: deja la carpeta `dist/`.
2. En `chrome://extensions`, prendé «Modo de desarrollador» y elegí «Cargar extensión sin empaquetar» → `dist/`.

## Qué guarda y dónde

| Dato | Dónde | Cuándo se borra |
|---|---|---|
| Usuario y clave cargados a mano | En tu computadora, cifrados (AES-GCM) | Al eliminar el cliente, con «Borrar todas las claves» o al desinstalar |
| La llave que los abre | Sólo en memoria | A los 15 minutos sin uso (o 5, o 60), con el candado o al cerrar Chrome |
| Los clientes de Pacioli (nombre y CUIT) | En memoria, cinco minutos | Al cerrar Chrome |
| La lista de vencimientos | En tu navegador; si prendés la sincronización, también en tu cuenta de Google, sin claves | Al desinstalar; en la cuenta de Google, al apagarla |

- **La llave** sale de la huella del equipo (extensión PRF de WebAuthn): `src/huella.ts` y `src/boveda.ts`. Si el equipo
  no la da, no se guardan claves.
- **Con Pacioli** usa la sesión abierta en ese Chrome y pide una sola clave, al tocar «Ir» o «Ver». No la guarda.
- **Al completar** comprueba que la dirección sea exactamente la esperada y nunca toca «Ingresar».
- **«Copiar»** deja la clave en el portapapeles hasta que copies otra cosa.
- **No protege** de un virus en la computadora ni de alguien que la use mientras está abierta. Los nombres y los CUIT no
  van cifrados.

## En qué sitios completa

| Organismo | Estado |
|---|---|
| ARCA (y Tucumán y Río Negro, que entran por ahí) | Construido, sin probar en la página real |
| AGIP, Mendoza, Chaco, Salta | Campos leídos en su página pública; sin probar con un ingreso real |
| Los otros 13 | Abre el sitio y la clave se copia desde «Ver» |

## Pruebas

`npm run build && npm run test:accesos` y `npm run test:extension`. Corren en un Chromium propio (`npx playwright-core
install chromium`, o su ruta en la variable `CHROMIUM`), contra páginas falsas y sin salir a internet. Todos los nombres,
CUIT y claves son inventados.

## Licencia

MIT, salvo las marcas y piezas de terceros: ver [AVISOS.md](AVISOS.md).
