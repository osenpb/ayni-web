/** Fecha local en formato YYYY-MM-DD. `toISOString()` usa UTC y en Perú adelanta un día desde las 19:00. */
export function toLocalIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isoDateFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

/** Primera letra en mayúscula y sin el punto de las abreviaturas ("lun., 14 dic." → "Lun, 14 dic"). */
export function formatoCorto(texto: string): string {
  const limpio = texto.replace(/\./g, '');
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

/** Convierte 'YYYY-MM-DD' en una fecha local (a mediodía no hace falta: se evita pasar por UTC). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

/** Noches entre dos fechas ISO (fin - inicio). */
export function nightsBetween(inicio: string, fin: string): number {
  const a = parseIsoDate(inicio);
  const b = parseIsoDate(fin);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
}
