// El proceso de fondo: renueva las fechas, avisa, atiende lo que llega de la cuenta, bloquea y completa en los fiscos.
import { avisarLoDeManana, pintarIcono, programarAviso, programarFechas, programarMedianoche } from './avisos';
import { estaAbierta } from './boveda';
import { fechasAlDia } from './fechas-oficiales';
import { alCargar, alCerrar, ir, soltarClave } from './ingreso';
import { conciliar } from './lista';

async function arrancar(): Promise<void> {
  await Promise.all([programarAviso(), programarMedianoche(), programarFechas()]);
  await conciliar();
  await fechasAlDia();
  await pintarIcono();
  // Si Chrome estaba cerrado a las 9, el aviso sale ahora.
  await avisarLoDeManana();
}
chrome.runtime.onInstalled.addListener(() => void arrancar());
chrome.runtime.onStartup.addListener(() => void arrancar());

const alarmas: Record<string, () => Promise<unknown>> = {
  aviso: () => Promise.all([programarAviso(), avisarLoDeManana()]),
  medianoche: () => Promise.all([programarMedianoche(), pintarIcono()]),
  fechas: () => fechasAlDia(true),
  // Mirar si sigue abierta alcanza: si ya se pasó la hora, borra la llave.
  bloqueo: () => estaAbierta(),
};
chrome.alarms.onAlarm.addListener(({ name }) => void alarmas[name]?.());

chrome.storage.onChanged.addListener((cambios, zona) => {
  if (zona === 'sync') void conciliar();
  if (zona === 'local' && ('lista' in cambios || 'fechas' in cambios)) void pintarIcono();
  // Se olvidó la lista de Pacioli (cambió la sesión o se desconectó): tampoco queda la clave en mano.
  if (zona === 'session' && cambios.cartera && !cambios.cartera.newValue) soltarClave();
});

// «Ir». El mensaje no lleva datos: qué abrir quedó anotado, y la clave se busca recién en la página.
chrome.runtime.onMessage.addListener((mensaje) => {
  if (mensaje === 'ir') void ir();
});
chrome.permissions.onAdded.addListener(() => void ir());
chrome.tabs.onUpdated.addListener((tab, { status }, { url }) => {
  if (status === 'complete') void alCargar(tab, url);
});
chrome.tabs.onRemoved.addListener((tab) => void alCerrar(tab));
