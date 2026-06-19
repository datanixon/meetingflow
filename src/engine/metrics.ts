// Clamp to [0, 1].
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

// Normalized Shannon entropy of a share distribution, in [0, 1].
// 0 = all mass on one bucket (fully concentrated); 1 = perfectly even.
// Returns 0 for 0 or 1 positive buckets (nothing to spread across).
export function normalizedEntropy(shares: number[]): number {
  const pos = shares.filter(s => s > 0);
  const k = pos.length;
  if (k <= 1) return 0;
  const sum = pos.reduce((a, b) => a + b, 0);
  const h = -pos.reduce((acc, s) => {
    const p = s / sum;
    return acc + p * Math.log2(p);
  }, 0);
  return clamp01(h / Math.log2(k)); // log2(k) = max entropy over k buckets
}

// Jensen–Shannon divergence (base 2) between two distributions over the same
// keys, in [0, 1]. 0 = identical; 1 = disjoint support. Symmetric.
export function jsDivergence(p: Record<string, number>, q: Record<string, number>): number {
  const keys = new Set([...Object.keys(p), ...Object.keys(q)]);
  const total = (d: Record<string, number>) => Object.values(d).reduce((a, b) => a + b, 0);
  const ps = total(p), qs = total(q);
  if (ps <= 0 || qs <= 0) return 0; // one side empty → no comparison
  const term = (a: number, b: number) => (a > 0 ? a * Math.log2(a / b) : 0);
  let div = 0;
  for (const k of keys) {
    const a = (p[k] ?? 0) / ps;
    const b = (q[k] ?? 0) / qs;
    const m = (a + b) / 2;
    div += 0.5 * term(a, m) + 0.5 * term(b, m);
  }
  return clamp01(div); // JSD base-2 is bounded by 1
}

// Top speaker's floor share, normalized against fair share (1/n) so it is
// participant-count-independent. 0 = exactly fair; 1 = one speaker holds the
// entire floor. Returns 0 for n <= 1 (no one to dominate over).
export function relativeDominance(topShare: number, n: number): number {
  if (n <= 1) return 0;
  const fair = 1 / n;
  return clamp01((topShare - fair) / (1 - fair));
}

// Temporal topic drift: split tokens at the time midpoint and compare each
// half's topic-share distribution via JS divergence. In [0, 1]. The 2-way
// split is the principled generalization of the old first-vs-last-token flip
// — no arbitrary window count. Returns 0 with fewer than 2 tokens, and also
// collapses to 0 when all tokens share one timestamp (the split puts every
// token in the second half, leaving the first half empty).
export function temporalTopicDrift(
  tokens: { topic: string; startSec: number; weight: number }[],
): number {
  if (tokens.length < 2) return 0;
  const times = tokens.map(t => t.startSec);
  const mid = (Math.min(...times) + Math.max(...times)) / 2;
  const first: Record<string, number> = {};
  const second: Record<string, number> = {};
  for (const t of tokens) {
    const bucket = t.startSec < mid ? first : second;
    bucket[t.topic] = (bucket[t.topic] ?? 0) + t.weight;
  }
  return jsDivergence(first, second);
}
