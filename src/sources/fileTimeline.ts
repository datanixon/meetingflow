// Given each token's startSec (sorted ascending) and the current elapsed
// playback time in ms, returns the index up to which tokens are now due —
// i.e. emit ordered[fromIndex .. result-1]. Pure; the FileSource loop owns
// the clock, this owns the scheduling decision.
export function dueUntil(startSecs: number[], fromIndex: number, elapsedMs: number): number {
  let i = fromIndex;
  while (i < startSecs.length && startSecs[i] * 1000 <= elapsedMs) i++;
  return i;
}
