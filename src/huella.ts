// La huella: una credencial de este equipo (Touch ID, Windows Hello) que, además de reconocer a la persona, devuelve
// siempre el mismo secreto. De ahí sale la llave que cifra las claves; nunca se guarda en disco.
const NOMBRE = 'Accesos fiscales';

export interface Huella {
  id: string;
  sal: string;
  /** El equipo devuelve el secreto. Sin eso no se guardan claves acá. */
  daLlave: boolean;
}
export type FalloHuella = 'sin-lector' | 'sin-llave' | 'cancelada';
export class ErrorHuella extends Error {
  constructor(readonly motivo: FalloHuella) {
    super(motivo);
  }
}

export const aTexto = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b)));
export const aBytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const alAzar = (n: number): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(n));

export async function hayLector(): Promise<boolean> {
  return typeof PublicKeyCredential !== 'undefined' && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
}

const esBuffer = (x: BufferSource | undefined): x is ArrayBuffer => x instanceof ArrayBuffer && x.byteLength === 32;
const esCredencial = (c: Credential | null): c is PublicKeyCredential => c instanceof PublicKeyCredential;

/** Pide la huella. Devuelve el secreto de este equipo, o `null` si reconoce a la persona pero no da llave. */
export async function pedirHuella(h: Huella): Promise<ArrayBuffer | null> {
  let c: Credential | null;
  try {
    c = await navigator.credentials.get({
      publicKey: {
        challenge: alAzar(32),
        allowCredentials: [{ type: 'public-key', id: aBytes(h.id), transports: ['internal'] }],
        userVerification: 'required',
        extensions: { prf: { eval: { first: aBytes(h.sal) } } },
      },
    });
  } catch {
    throw new ErrorHuella('cancelada');
  }
  if (!esCredencial(c)) throw new ErrorHuella('cancelada');
  const secreto = c.getClientExtensionResults().prf?.results?.first;
  return esBuffer(secreto) ? secreto : null;
}

/** Crea la credencial y confirma con un segundo toque que la llave es la misma: si no lo fuera, las claves se perderían. */
export async function crearHuella(conLlave: boolean): Promise<{ huella: Huella; secreto: ArrayBuffer | null }> {
  if (!(await hayLector())) throw new ErrorHuella('sin-lector');
  const sal = alAzar(32);
  let c: Credential | null;
  try {
    c = await navigator.credentials.create({
      publicKey: {
        challenge: alAzar(32),
        rp: { name: NOMBRE },
        user: { id: alAzar(16), name: NOMBRE, displayName: NOMBRE },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
        extensions: { prf: { eval: { first: sal } } },
      },
    });
  } catch {
    throw new ErrorHuella('cancelada');
  }
  if (!esCredencial(c)) throw new ErrorHuella('cancelada');
  const alta = c.getClientExtensionResults().prf;
  const huella: Huella = { id: aTexto(c.rawId), sal: aTexto(sal), daLlave: false };
  if (!conLlave) return { huella, secreto: null };
  if (alta?.enabled === false) throw new ErrorHuella('sin-llave');
  const secreto = await pedirHuella(huella);
  const primero = alta?.results?.first;
  if (!secreto || (esBuffer(primero) && aTexto(primero) !== aTexto(secreto))) throw new ErrorHuella('sin-llave');
  return { huella: { ...huella, daLlave: true }, secreto };
}
