// Los fiscos: cómo se llaman, dónde se entra y, si su página se pudo leer, en qué campos va cada dato.
//
// Sólo se completa en la dirección EXACTA de `paginas`. Un fisco sin `ingreso` abre su sitio y nada más: su página no
// se pudo comprobar, y no se adivinan los campos.

export interface Ingreso {
  /** Origen y ruta, sin parámetros. */
  paginas: readonly string[];
  usuario: string;
  clave: string;
  /** Lleva del usuario a la clave cuando van en dos pantallas. Nunca es el botón de ingresar. */
  siguiente?: string;
  /** Lo que está oculto y hay que mostrar para que la persona vea lo que se completó, y lo que se tapa a cambio. */
  mostrar?: { muestra: string; tapa: string; clase: string };
  /** Dónde escribe el fisco que la clave está mal. */
  error?: string;
}
export interface Fisco {
  id: string;
  nombre: string;
  logo: string;
  url: string;
  /** Los códigos de ese fisco en Pacioli. */
  codigos: readonly string[];
  /** Entra con CUIT; los demás aceptan un usuario cualquiera. */
  cuit: boolean;
  ingreso?: Ingreso;
}

/** SIN PROBAR contra la página real: desde donde se construyó no se puede abrir. Los campos son los que usa Pacioli para sincronizar. */
const ARCA: Ingreso = {
  paginas: ['https://auth.afip.gob.ar/contribuyente_/login.xhtml'],
  usuario: '#F1\\:username',
  clave: '#F1\\:password',
  siguiente: '#F1\\:btnSiguiente',
  error: '#F1\\:msg',
};

// Los que llevan `ingreso` (salvo ARCA) se leyeron en su página pública el 30/12/2026, sin ingresar.
export const FISCOS: readonly Fisco[] = [
  { id: 'arca', nombre: 'ARCA', logo: 'arca', url: 'https://auth.afip.gob.ar/contribuyente_/login.xhtml', codigos: ['ARCA'], cuit: true, ingreso: ARCA },
  {
    id: 'agip', nombre: 'AGIP', logo: 'agip-clave-ciudad', url: 'https://claveciudad.agip.gob.ar/', codigos: ['AGIP', 'AGIP_CC'], cuit: true,
    ingreso: { paginas: ['https://claveciudad.agip.gob.ar/'], usuario: '#frm #cuit', clave: '#frm #clave', mostrar: { muestra: '#loginCC', tapa: '#loginMIBA', clase: 'hidden' } },
  },
  { id: 'arba', nombre: 'ARBA', logo: 'arba', url: 'https://sso.arba.gov.ar/Login/login?service=https%3A%2F%2Fwww.arba.gov.ar%2FGestionar%2FGestionar_PresentacionDDJJ.asp', codigos: ['ARBA'], cuit: true },
  { id: 'cordoba', nombre: 'Córdoba', logo: 'cordoba', url: 'https://www.rentascordoba.gob.ar/', codigos: ['DGR_CBA'], cuit: false },
  { id: 'santafe', nombre: 'Santa Fe', logo: 'santafe', url: 'https://www.santafe.gov.ar/api/', codigos: ['API_SF'], cuit: false },
  {
    id: 'mendoza', nombre: 'Mendoza', logo: 'mendoza', url: 'https://atm.mendoza.gov.ar/portalatm/misTramites/misTramitesLogin.jsp', codigos: ['ATM_MZA'], cuit: true,
    ingreso: { paginas: ['https://atm.mendoza.gov.ar/portalatm/misTramites/misTramitesLogin.jsp'], usuario: '#cuit', clave: '#password' },
  },
  { id: 'ater', nombre: 'Entre Ríos', logo: 'ater', url: 'https://www.ater.gob.ar/ater2/servicios_clave_fiscal.asp', codigos: ['ATER_ER'], cuit: false },
  { id: 'tucuman', nombre: 'Tucumán', logo: 'tucuman', url: 'https://auth.afip.gob.ar/contribuyente_/login.xhtml?action=SYSTEM&system=dgrtuc_ddjj', codigos: ['DGR_TUC'], cuit: true, ingreso: ARCA },
  {
    id: 'salta', nombre: 'Salta', logo: 'salta', url: 'https://www.dgrsalta.gov.ar/rentassalta/login.jsp', codigos: ['DGR_SAL'], cuit: false,
    ingreso: { paginas: ['https://www.dgrsalta.gov.ar/rentassalta/login.jsp'], usuario: '#form-login #usuario', clave: '#form-login #password' },
  },
  { id: 'jujuy', nombre: 'Jujuy', logo: 'jujuy', url: 'https://www.rentasjujuyonline.gob.ar/cedulavirtual/logindpr.aspx', codigos: ['DPR_JUJ'], cuit: false },
  { id: 'misiones', nombre: 'Misiones', logo: 'misiones', url: 'https://extranet.atmisiones.gob.ar/Extranet/index.php', codigos: ['ATM_MIS', 'DGR_MIS'], cuit: false },
  { id: 'corrientes', nombre: 'Corrientes', logo: 'corrientes', url: 'https://www.miportal.dgcorrientes.gob.ar/', codigos: ['DGR_COR'], cuit: false },
  {
    id: 'chaco', nombre: 'Chaco', logo: 'chaco', url: 'https://atp.ecom.com.ar/ATPWeb/servlet/iniciocontribuyente', codigos: ['ATP_CHA'], cuit: true,
    ingreso: { paginas: ['https://atp.ecom.com.ar/ATPWeb/servlet/iniciocontribuyente'], usuario: '#vCONCUIT', clave: '#vCONTRASENA' },
  },
  { id: 'formosa', nombre: 'Formosa', logo: 'formosa', url: 'https://www.atpformosa.gob.ar/', codigos: ['DGR_FOR'], cuit: false },
  { id: 'neuquen', nombre: 'Neuquén', logo: 'neuquen', url: 'https://rentasneuquenweb.gob.ar/nqn/Extranet/index.php', codigos: ['DPR_NQN'], cuit: false },
  { id: 'rionegro', nombre: 'Río Negro', logo: 'rionegro', url: 'https://auth.afip.gob.ar/contribuyente_/login.xhtml', codigos: ['DGR_RN'], cuit: true, ingreso: ARCA },
  { id: 'chubut', nombre: 'Chubut', logo: 'chubut', url: 'https://arech.gob.ar/login/clave-fiscal', codigos: ['DGR_CHU'], cuit: false },
  { id: 'sanluis', nombre: 'San Luis', logo: 'sanluis', url: 'https://sistematributario.dpip.sanluis.gov.ar/ords/clavefiscal/r/miclave/login', codigos: ['DPIP_SL'], cuit: false },
  { id: 'sanjuan', nombre: 'San Juan', logo: 'sanjuan', url: 'https://rentas.dgrsj.gob.ar/sesion/loginauth?callback=Lw%3D%3D', codigos: ['DGR_SJ'], cuit: false },
  { id: 'lapampa', nombre: 'La Pampa', logo: 'lapampa', url: 'https://dgr.lapampa.gob.ar/ServiciosEnLinea?programa=MenuCuenta', codigos: ['DGR_LP'], cuit: false },
];

export const fiscoDe = (id: string): Fisco | undefined => FISCOS.find((f) => f.id === id);
export const fiscoDelCodigo = (codigo: string): Fisco | undefined => FISCOS.find((f) => f.codigos.includes(codigo));
/** Los permisos que hacen falta para completar en ese fisco: sólo su sitio. */
export const sitiosDe = (f: Fisco): string[] => [...new Set((f.ingreso?.paginas ?? []).map((p) => `${new URL(p).origin}/*`))];
/** Primero ARCA; después, por nombre. */
export const enOrden = (ids: readonly string[]): Fisco[] =>
  FISCOS.filter((f) => ids.includes(f.id)).sort((a, b) => Number(b.id === 'arca') - Number(a.id === 'arca') || a.nombre.localeCompare(b.nombre, 'es'));

/** La dirección es exactamente una de las esperadas. Java le suma a veces la sesión a la ruta: eso no la cambia. */
export function esLaPagina(url: string | undefined, ingreso: Ingreso): boolean {
  if (!url || !URL.canParse(url)) return false;
  const u = new URL(url);
  return !u.username && !u.password && ingreso.paginas.includes(u.origin + u.pathname.replace(/;jsessionid=[\w.!-]+$/i, ''));
}
