// Los trazos de la maqueta.
const TRAZOS = {
  llave: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-4 4 3 3"/>',
  candado: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  rueda: '<path d="M4 7h10m4 0h2M4 17h2m4 0h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  atras: '<path d="m14 6-6 6 6 6"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  ojo: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  alerta: '<path d="M12 4 3 19h18L12 4Zm0 6v4m0 2.5v.1"/>',
  compu: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 20h20"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6m1-15a3.5 3.5 0 0 1 0 6m2 3c2 1 3 3 3 6"/>',
  baja: '<path d="m6 9 6 6 6-6"/>',
  dedo: '<path d="M7 19c1-2 1.5-4 1.5-7a3.5 3.5 0 0 1 7 0c0 3-.3 5.5-1.200 8M12 12c0 3.5-.4 6-1.5 8.5M5 15c.4-1 .5-2 .5-3a6.5 6.5 0 0 1 13 0c0 2-.1 3.5-.4 5M7 5.5A9 9 0 0 1 17 5.5"/>',
  ir: '<path d="M8 16 17 7M9 7h8v8"/>',
} as const;
export type Icono = keyof typeof TRAZOS;
export const ic = (n: Icono): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;
/** Un estado es una baldosa de color con su ícono y el texto al lado, sin pastilla de fondo (canon COLOR-1). */
export const estado = (color: string, n: Icono, texto: string): string => `<span class="estado"><i class="bal mini ${color}">${ic(n)}</i>${texto}</span>`;
