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

const ACENTOS: Record<string, string> = {
  ANCASH: 'Áncash', APURIMAC: 'Apurímac', HUANUCO: 'Huánuco', JUNIN: 'Junín', 'SAN MARTIN': 'San Martín',
};

/** "LA LIBERTAD" → "La Libertad", "JUNIN" → "Junín". */
export function nombreLegible(nombreMapa: string): string {
  if (ACENTOS[nombreMapa]) return ACENTOS[nombreMapa];
  return nombreMapa
    .toLowerCase()
    .split(' ')
    .map((p) => (['de', 'la'].includes(p) && p !== nombreMapa.split(' ')[0].toLowerCase() ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/** Área y centroide (shoelace) de un anillo de coordenadas planas. */
export function areaYCentroide(ring: [number, number][]): { area: number; cx: number; cy: number } {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (a === 0) return { area: 0, cx: ring[0]?.[0] ?? 0, cy: ring[0]?.[1] ?? 0 };
  return { area: Math.abs(a / 2), cx: cx / (3 * a), cy: cy / (3 * a) };
}
