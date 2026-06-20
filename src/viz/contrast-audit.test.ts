import { describe, it, expect } from 'vitest';
import { getPalette, type ThemeName } from './palettes';
import { contrastRatio } from './contrast';
import { labelInk } from './encodings';

const THEMES: ThemeName[] = ['tl-light', 'tl-dark', 'neutral-light', 'neutral-dark'];
const TEXT_MIN = 4.5;     // WCAG AA, normal text
const GRAPHIC_MIN = 3;    // WCAG 1.4.11, graphical objects

describe('theme contrast (WCAG)', () => {
  THEMES.forEach(name => {
    const p = getPalette(name);
    describe(name, () => {
      it('body + muted text meet 4.5:1 on bg and surface', () => {
        expect(contrastRatio(p.text, p.bg), `text on bg`).toBeGreaterThanOrEqual(TEXT_MIN);
        expect(contrastRatio(p.text, p.surface), `text on surface`).toBeGreaterThanOrEqual(TEXT_MIN);
        expect(contrastRatio(p.muted, p.bg), `muted on bg`).toBeGreaterThanOrEqual(TEXT_MIN);
        expect(contrastRatio(p.muted, p.surface), `muted on surface`).toBeGreaterThanOrEqual(TEXT_MIN);
      });
      it('each series color meets 3:1 on bg and surface', () => {
        p.series.forEach((c, i) => {
          expect(contrastRatio(c, p.bg), `series[${i}] ${c} on bg`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
          expect(contrastRatio(c, p.surface), `series[${i}] ${c} on surface`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
        });
      });
      it('each concept-state stroke meets 3:1 on bg and surface', () => {
        (Object.entries(p.states) as [string, { stroke: string }][]).forEach(([k, sc]) => {
          expect(contrastRatio(sc.stroke, p.bg), `${k} stroke on bg`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
          expect(contrastRatio(sc.stroke, p.surface), `${k} stroke on surface`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
        });
      });
      it('on-band label ink clears 4.5:1 on every series color', () => {
        p.series.forEach((c, i) => {
          expect(contrastRatio(labelInk(c), c), `labelInk on series[${i}] ${c}`).toBeGreaterThanOrEqual(TEXT_MIN);
        });
      });
    });
  });
});
