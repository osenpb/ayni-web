/** Utilidades compartidas por los mapas ilustrados (pantalla principal y modal). */

/** Nombres de la base de datos que no coinciden con el del departamento en el mapa. */
const ALIAS: Record<string, string> = { CUZCO: 'CUSCO', TRUJILLO: 'LA LIBERTAD' };

export const normalizarNombre = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

/** Nombre del departamento tal como aparece en el GeoJSON, a partir del que guarda la base de datos. */
export function nombreEnMapa(nombreDb: string): string {
  const n = normalizarNombre(nombreDb);
  return ALIAS[n] ?? n;
}

/** Cuatro tonos planos para variar los departamentos; con hoteles se usa la versión más clara. */
export const TONOS = ['#2b4655', '#2f4c5b', '#294351', '#33505f'];
export const TONOS_CON_HOTELES = ['#3b5d6e', '#3f6273', '#385869', '#43677a'];
