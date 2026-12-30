// Sólo lo que usa la extensión de la interfaz de Chrome. A mano, para no sumar un paquete.
interface ImportMeta {
  readonly env: { readonly PUBLIC_PACIOLI_API_URL?: string };
}

interface Window {
  pacioliTrack?: (evento: string, datos: Record<string, string>) => void;
}

declare namespace chrome {
  interface Evento<A extends unknown[]> {
    addListener(f: (...datos: A) => void): void;
  }
  interface Almacen {
    get(claves: string | string[] | null): Promise<Record<string, unknown>>;
    set(valores: Record<string, unknown>): Promise<void>;
    remove(claves: string | string[]): Promise<void>;
  }
  namespace storage {
    const local: Almacen;
    const sync: Almacen;
    const session: Almacen;
    const onChanged: Evento<[cambios: Record<string, { oldValue?: unknown; newValue?: unknown }>, zona: string]>;
  }
  namespace alarms {
    interface Alarma {
      name: string;
    }
    function create(nombre: string, cuando: { when?: number; delayInMinutes?: number; periodInMinutes?: number }): Promise<void>;
    function get(nombre: string): Promise<Alarma | undefined>;
    function clear(nombre: string): Promise<boolean>;
    const onAlarm: Evento<[Alarma]>;
  }
  namespace notifications {
    function create(id: string, datos: { type: 'basic'; iconUrl: string; title: string; message: string }): Promise<string>;
  }
  namespace action {
    function setBadgeText(d: { text: string }): Promise<void>;
    function setBadgeBackgroundColor(d: { color: string }): Promise<void>;
    function setBadgeTextColor(d: { color: string }): Promise<void>;
    function setTitle(d: { title: string }): Promise<void>;
    function openPopup(): Promise<void>;
  }
  namespace tabs {
    interface Pestana {
      id?: number;
      url?: string;
    }
    function create(d: { url: string }): Promise<Pestana>;
    function update(tab: number, d: { url: string }): Promise<Pestana>;
    function query(d: { active: boolean; lastFocusedWindow: boolean }): Promise<Pestana[]>;
    const onUpdated: Evento<[tab: number, cambio: { status?: string }, pestana: Pestana]>;
    const onRemoved: Evento<[tab: number]>;
  }
  namespace windows {
    function create(d: { url: string; type: 'popup'; width: number; height: number }): Promise<unknown>;
  }
  namespace permissions {
    function contains(d: { origins: string[] }): Promise<boolean>;
    function request(d: { origins: string[] }): Promise<boolean>;
    const onAdded: Evento<[]>;
  }
  namespace scripting {
    function executeScript<A extends unknown[], R>(d: {
      target: { tabId: number; frameIds: number[] };
      func: (...datos: A) => R;
      args: A;
    }): Promise<{ result?: Awaited<R> }[]>;
  }
  namespace runtime {
    const onInstalled: Evento<[]>;
    const onStartup: Evento<[]>;
    const onMessage: Evento<[mensaje: unknown]>;
    function sendMessage(mensaje: string): Promise<unknown>;
    function getURL(ruta: string): string;
  }
}
