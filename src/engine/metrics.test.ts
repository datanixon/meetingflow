import { describe, it, expect } from 'vitest';
import { clamp01, normalizedEntropy, jsDivergence, relativeDominance, temporalTopicDrift } from './metrics';

describe('clamp01', () => {
  it('clamps below, above, and within', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(clamp01(0.3)).toBe(0.3);
  });
});

describe('normalizedEntropy', () => {
  it('returns 0 for 0 or 1 effective buckets', () => {
    expect(normalizedEntropy([])).toBe(0);
    expect(normalizedEntropy([1])).toBe(0);
    expect(normalizedEntropy([1, 0])).toBe(0);
  });
  it('returns 1 for a perfectly even two-way split', () => {
    expect(normalizedEntropy([0.5, 0.5])).toBeCloseTo(1, 10);
  });
  it('is higher for even spread than skewed, both in range', () => {
    const even = normalizedEntropy([1 / 3, 1 / 3, 1 / 3]);
    const skewed = normalizedEntropy([0.5, 0.25, 0.25]);
    expect(even).toBeCloseTo(1, 10);
    expect(skewed).toBeGreaterThan(0);
    expect(skewed).toBeLessThan(even);
  });
});

describe('jsDivergence', () => {
  it('is 0 for identical distributions', () => {
    expect(jsDivergence({ a: 0.5, b: 0.5 }, { a: 0.5, b: 0.5 })).toBeCloseTo(0, 10);
  });
  it('is 1 for disjoint support', () => {
    expect(jsDivergence({ a: 1 }, { b: 1 })).toBeCloseTo(1, 10);
  });
  it('is symmetric', () => {
    const p = { a: 0.7, b: 0.3 };
    const q = { a: 0.2, b: 0.8 };
    expect(jsDivergence(p, q)).toBeCloseTo(jsDivergence(q, p), 10);
  });
  it('returns 0 when one side is empty', () => {
    expect(jsDivergence({}, { a: 1 })).toBe(0);
  });
  it('is 0 when both sides are empty', () => {
    expect(jsDivergence({}, {})).toBe(0);
  });
});

describe('relativeDominance', () => {
  it('returns 0 for n <= 1', () => {
    expect(relativeDominance(1, 1)).toBe(0);
    expect(relativeDominance(0.5, 0)).toBe(0);
  });
  it('is 0 at fair share and 1 at monopoly', () => {
    expect(relativeDominance(1 / 3, 3)).toBeCloseTo(0, 10);
    expect(relativeDominance(1, 3)).toBeCloseTo(1, 10);
  });
  it('is participant-count independent (34% ~fair for 3, dominant for 6)', () => {
    expect(relativeDominance(0.34, 3)).toBeLessThan(0.05);
    expect(relativeDominance(0.34, 6)).toBeGreaterThan(0.15);
  });
});

describe('temporalTopicDrift', () => {
  const tok = (topic: string, startSec: number, weight = 1) => ({ topic, startSec, weight });
  it('returns 0 for fewer than 2 tokens', () => {
    expect(temporalTopicDrift([])).toBe(0);
    expect(temporalTopicDrift([tok('A', 0)])).toBe(0);
  });
  it('returns 0 when the same topic spans both halves', () => {
    expect(temporalTopicDrift([tok('A', 0), tok('A', 10)])).toBeCloseTo(0, 10);
  });
  it('returns 1 when the topic switches cleanly at the midpoint', () => {
    expect(temporalTopicDrift([tok('A', 0), tok('A', 1), tok('B', 9), tok('B', 10)])).toBeCloseTo(1, 10);
  });
  it('is between 0 and 1 for a partial shift', () => {
    const d = temporalTopicDrift([tok('A', 0), tok('A', 1), tok('A', 9), tok('B', 10)]);
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(1);
  });
  it('collapses to 0 when all tokens share one timestamp', () => {
    expect(temporalTopicDrift([tok('A', 0), tok('B', 0)])).toBe(0);
  });
});
