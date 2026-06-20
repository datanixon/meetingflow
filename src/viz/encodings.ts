import {
  symbol, symbolCircle, symbolSquare, symbolTriangle, symbolDiamond,
  symbolStar, symbolWye, symbolCross, symbolX, type SymbolType,
} from 'd3-shape';
import { contrastRatio } from './contrast';

// 8 visually distinct symbols, index-aligned with palette.series (length 8).
export const SERIES_SYMBOLS: SymbolType[] = [
  symbolCircle, symbolSquare, symbolTriangle, symbolDiamond,
  symbolStar, symbolWye, symbolCross, symbolX,
];
export const seriesSymbol = (i: number): SymbolType =>
  SERIES_SYMBOLS[((i % SERIES_SYMBOLS.length) + SERIES_SYMBOLS.length) % SERIES_SYMBOLS.length];

export type PatternKind = 'diagonal' | 'diagonal-back' | 'dots' | 'grid' | 'vertical' | 'horizontal';
export const SERIES_PATTERNS: PatternKind[] =
  ['diagonal', 'dots', 'grid', 'vertical', 'horizontal', 'diagonal-back'];
export const seriesPattern = (i: number): PatternKind =>
  SERIES_PATTERNS[((i % SERIES_PATTERNS.length) + SERIES_PATTERNS.length) % SERIES_PATTERNS.length];

// Black or white ink, whichever has the higher contrast on the given band color.
export function labelInk(bandColor: string): '#000000' | '#ffffff' {
  return contrastRatio('#000000', bandColor) >= contrastRatio('#ffffff', bandColor)
    ? '#000000'
    : '#ffffff';
}

// SVG path `d` for the symbol at this series index, sized by area (px^2).
export function symbolPath(i: number, area = 64): string {
  return symbol().type(seriesSymbol(i)).size(area)() ?? '';
}
