// Accepts HH:MM:SS.mmm, HH:MM:SS,mmm, or MM:SS.mmm → seconds (number).
export function parseTimestamp(ts: string): number {
  const parts = ts.trim().replace(/,/g, '.').split(':');
  let h = 0, m = 0, s = 0;
  if (parts.length === 3) {
    h = Number(parts[0]); m = Number(parts[1]); s = Number(parts[2]);
  } else if (parts.length === 2) {
    m = Number(parts[0]); s = Number(parts[1]);
  } else {
    s = Number(parts[0]);
  }
  return h * 3600 + m * 60 + s;
}
