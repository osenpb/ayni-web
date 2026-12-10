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

/** Tierra de los países vecinos, muy simplificada (lng, lat). Se dibuja debajo de Perú para dar contexto. */
export const VECINOS: [number, number][] = [
  [-80.9, -2.3], [-80.0, -0.9], [-80.1, 0.9], [-78.9, 1.3], [-77.4, 3.8], [-77.3, 8], [-60, 8], [-40, 8],
  [-40, -30], [-71.5, -30], [-70.6, -27], [-70.2, -23], [-70.2, -19.5], [-70.4, -18.35],
  [-70, -15], [-72, -11], [-74, -8], [-75.5, -5], [-77, -3], [-78.5, -4.5], [-80.3, -3.4],
];

/** Rótulos de contexto: agua y países vecinos (lng, lat). */
export const ROTULOS: { texto: string; lng: number; lat: number; agua?: boolean }[] = [
  { texto: 'Océano Pacífico', lng: -84.5, lat: -9, agua: true },
  { texto: 'Ecuador', lng: -78.6, lat: 0.1 },
  { texto: 'Colombia', lng: -72.5, lat: 1.8 },
  { texto: 'Brasil', lng: -66, lat: -6 },
  { texto: 'Bolivia', lng: -64.5, lat: -15.5 },
  { texto: 'Chile', lng: -69.3, lat: -21.5 },
];
