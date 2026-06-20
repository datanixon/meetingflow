import { describe, it, expect } from 'vitest';
import { symbolCircle } from 'd3-shape';
import {
  SERIES_SYMBOLS, seriesSymbol, SERIES_PATTERNS, seriesPattern,
  labelInk, symbolPath,
} from './encodings';
import { contrastRatio } from './contrast';

describe('seriesSymbol', () => {
  it('has 8 symbols and maps index 0 to the first', () => {
    expect(SERIES_SYMBOLS).toHaveLength(8);
    expect(seriesSymbol(0)).toBe(symbolCircle);
  });
  it('wraps by modulo', () => {
    expect(seriesSymbol(8)).toBe(seriesSymbol(0));
  });
});

describe('seriesPattern', () => {
  it('has 6 patterns and wraps by modulo', () => {
    expect(SERIES_PATTERNS).toHaveLength(6);
    expect(seriesPattern(6)).toBe(seriesPattern(0));
  });
});

describe('labelInk', () => {
  it('picks white on a dark color and black on a light color', () => {
    expect(labelInk('#14231C')).toBe('#ffffff');
    expect(labelInk('#EFE7D6')).toBe('#000000');
  });
  it('the chosen ink clears 4.5:1 on those colors', () => {
    expect(contrastRatio(labelInk('#14231C'), '#14231C')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(labelInk('#EFE7D6'), '#EFE7D6')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('symbolPath', () => {
  it('returns an SVG path string starting with M', () => {
    expect(symbolPath(0).startsWith('M')).toBe(true);
  });
  it('gives different shapes for different indices', () => {
    expect(symbolPath(0)).not.toBe(symbolPath(1));
  });
});
