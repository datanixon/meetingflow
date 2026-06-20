import { describe, it, expect } from 'vitest';
import { relativeLuminance, contrastRatio } from './contrast';

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });
  it('tolerates a missing leading #', () => {
    expect(relativeLuminance('ffffff')).toBeCloseTo(1, 5);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });
  it('is 1 for identical colors', () => {
    expect(contrastRatio('#3F6E50', '#3F6E50')).toBeCloseTo(1, 5);
  });
  it('is order-independent', () => {
    expect(contrastRatio('#123456', '#abcdef')).toBeCloseTo(contrastRatio('#abcdef', '#123456'), 10);
  });
  it('puts mid-gray on white between 4 and 5', () => {
    const r = contrastRatio('#777777', '#ffffff');
    expect(r).toBeGreaterThan(4);
    expect(r).toBeLessThan(5);
  });
});
