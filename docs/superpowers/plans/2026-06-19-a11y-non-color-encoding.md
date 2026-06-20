# Accessibility: Non-Color Encoding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every speaker/topic identity a non-color channel (Pulse on-band labels + textures, River per-speaker shapes) and pass WCAG contrast across the four themes.

**Architecture:** Two new pure modules (`contrast.ts`, `encodings.ts`, TDD'd) supply WCAG math and index-aligned symbol/pattern/ink channels. A shared `appendPattern` (in `d3-shared.ts`) and `symbolPath`/`labelInk` (in `encodings.ts`) are reused by both the D3 canvases and the React legend swatches, so the marks always match. A pure audit test over `getPalette()` drives hue-preserving contrast fixes in `palettes.ts`.

**Tech Stack:** TypeScript, D3 v7 (`d3-shape@3.2.0` for `symbol`/`symbolType`), React 19, Vitest (node env). Pure logic is TDD'd; D3/React rendering is tsc + build + manual/Playwright smoke (no jsdom/RTL harness).

## Global Constraints

- Identity must never rely on hue alone (WCAG 1.4.1): Pulse bands get on-band labels + per-topic textures; River nodes get per-speaker shapes.
- Contrast targets: **4.5:1** for text, **3:1** for graphical objects, in all four themes (`tl-light`, `tl-dark`, `neutral-light`, `neutral-dark`).
- Channels are index-aligned with `palette.series` (length 8): index → color AND symbol AND pattern all agree.
- No new npm dependency (`d3-shape@3.2.0` already present). No change to extraction/engine/store logic — viz + palette only.
- Fracture canvas is unchanged (already multi-channel); only its state `stroke` colors enter the audit.
- Contrast fixes are minimal, hue-preserving value nudges in `src/viz/palettes.ts`. CSS chrome tokens (`src/styles/index.css` status/grade) are out of scope.
- Topics are capped at 6, speakers are few; the 8-symbol / 6-pattern sets wrap by modulo.

---

### Task 1: WCAG contrast math — `contrast.ts`

**Files:**
- Create: `src/viz/contrast.ts`
- Test: `src/viz/contrast.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `relativeLuminance(hex: string): number`; `contrastRatio(a: string, b: string): number` (range [1,21], order-independent). Accepts `#RRGGBB` with or without leading `#`.

- [ ] **Step 1: Write the failing test**

Create `src/viz/contrast.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/viz/contrast.test.ts`
Expected: FAIL — `Failed to resolve import "./contrast"`.

- [ ] **Step 3: Write minimal implementation**

Create `src/viz/contrast.ts`:

```ts
// WCAG 2.x relative luminance + contrast ratio for #RRGGBB colors.

function channels(hex: string): [number, number, number] {
  const h = hex.replace(/^#/, '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function linearize(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

// Relative luminance in [0, 1] per WCAG 2.x.
export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

// Contrast ratio in [1, 21] between two #RRGGBB colors (order-independent).
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/viz/contrast.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add src/viz/contrast.ts src/viz/contrast.test.ts
git commit -m "feat: WCAG contrast math (relativeLuminance, contrastRatio) (#7)"
```

---

### Task 2: Non-color channels — `encodings.ts`

**Files:**
- Create: `src/viz/encodings.ts`
- Test: `src/viz/encodings.test.ts`

**Interfaces:**
- Consumes: `contrastRatio` from `./contrast`; `symbol`, the `symbol*` types, and `SymbolType` from `d3-shape`.
- Produces:
  - `SERIES_SYMBOLS: SymbolType[]` (length 8); `seriesSymbol(i: number): SymbolType`
  - `PatternKind` type; `SERIES_PATTERNS: PatternKind[]` (length 6); `seriesPattern(i: number): PatternKind`
  - `labelInk(bandColor: string): '#000000' | '#ffffff'`
  - `symbolPath(i: number, area?: number): string` (SVG path `d` for the index's symbol; default area 64)

- [ ] **Step 1: Write the failing test**

Create `src/viz/encodings.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/viz/encodings.test.ts`
Expected: FAIL — `Failed to resolve import "./encodings"`.

- [ ] **Step 3: Write minimal implementation**

Create `src/viz/encodings.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/viz/encodings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/viz/encodings.ts src/viz/encodings.test.ts
git commit -m "feat: non-color encoding channels — symbols, patterns, labelInk (#7)"
```

---

### Task 3: Theme contrast audit + palette fixes

**Files:**
- Create: `src/viz/contrast-audit.test.ts`
- Modify: `src/viz/palettes.ts` (value nudges only, as the audit requires)

**Interfaces:**
- Consumes: `getPalette`, `ThemeName` from `./palettes`; `contrastRatio` from `./contrast`; `labelInk` from `./encodings`.
- Produces: no new exports. A failing test that goes green once palette values pass WCAG.

- [ ] **Step 1: Write the audit test (it will fail on the current palette)**

Create `src/viz/contrast-audit.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the audit to see the failures**

Run: `npx vitest run src/viz/contrast-audit.test.ts`
Expected: FAIL on one or more pairs. Each failure message names the exact pair and theme (e.g. `series[1] #B8935A on surface`). Record the list.

- [ ] **Step 3: Fix failing values in `palettes.ts`**

For each failing pair, edit the offending value in `src/viz/palettes.ts` — darken (for light themes) or lighten (for dark themes) the color while preserving its hue, just enough to clear the threshold. The values to touch live in:
- `THEMES` (line 49) — `text` / `muted` per theme (text failures).
- `LIGHT_SERIES` (line 57) / `DARK_SERIES` (line 58) — categorical colors (series + labelInk failures).
- `STATE_LIGHT` (line 62) / `STATE_DARK` (line 70) — the `stroke` of each state (state-stroke failures).

Re-run `npx vitest run src/viz/contrast-audit.test.ts` after each round; iterate until green. Do not change a value that already passes. Do not touch the translucent state `fill` values (excluded by design).

If after reasonable hue-preserving nudges a specific pair cannot reach the threshold without a visible hue shift, stop and report it as DONE_WITH_CONCERNS with the pair and the best ratio achieved — do not distort the brand hue to force it.

- [ ] **Step 4: Verify the audit is green and nothing else regressed**

Run: `npx vitest run && npx tsc -b`
Expected: all tests pass (audit included), tsc exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/viz/contrast-audit.test.ts src/viz/palettes.ts
git commit -m "test: WCAG contrast audit over the 4 themes; fix failing palette values (#7)"
```

---

### Task 4: Pulse — patterns + on-band labels + legend swatch

**Files:**
- Modify: `src/viz/d3-shared.ts` (add `appendPattern`)
- Modify: `src/viz/d3-stream.ts` (pattern defs, band fill, on-band labels)
- Create: `src/components/shared/PatternSwatch.tsx`
- Modify: `src/components/pulse/PulseLegend.tsx` (swatch → `PatternSwatch`)

**Interfaces:**
- Consumes: `seriesPattern`, `labelInk`, `PatternKind` from `../viz/encodings` (or `./encodings` inside `src/viz`).
- Produces: `appendPattern(defs, { id, kind, color, ink })` in `d3-shared.ts`; `<PatternSwatch kind color size? />` React component.

- [ ] **Step 1: Add `appendPattern` to `d3-shared.ts`**

Append to `src/viz/d3-shared.ts`:

```ts
import type { PatternKind } from './encodings';

// Appends an 8×8 SVG <pattern> (color background + a texture stroked in `ink`)
// to a <defs> selection, so a shape can fill with url(#id). Used by the Pulse
// stream and the legend swatch so the band and its key always match.
export function appendPattern(
  defs: d3.Selection<SVGDefsElement, unknown, null, undefined>,
  opts: { id: string; kind: PatternKind; color: string; ink: string },
) {
  const { id, kind, color, ink } = opts;
  const s = 8;
  const p = defs.append('pattern')
    .attr('id', id)
    .attr('patternUnits', 'userSpaceOnUse')
    .attr('width', s).attr('height', s);
  p.append('rect').attr('width', s).attr('height', s).attr('fill', color);
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    p.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2)
      .attr('stroke', ink).attr('stroke-width', 1).attr('opacity', 0.55);
  const dot = (cx: number, cy: number) =>
    p.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 1.1).attr('fill', ink).attr('opacity', 0.6);
  switch (kind) {
    case 'diagonal': line(0, s, s, 0); break;
    case 'diagonal-back': line(0, 0, s, s); break;
    case 'vertical': line(s / 2, 0, s / 2, s); break;
    case 'horizontal': line(0, s / 2, s, s / 2); break;
    case 'grid': line(s / 2, 0, s / 2, s); line(0, s / 2, s, s / 2); break;
    case 'dots': dot(2, 2); dot(6, 6); break;
  }
}
```

(`d3-shared.ts` already imports `* as d3 from 'd3'`; if not, add it at the top. `d3.Selection` type is available through that import.)

- [ ] **Step 2: Pattern fills + on-band labels in `d3-stream.ts`**

In `src/viz/d3-stream.ts`, add to the imports:

```ts
import { appendPattern } from './d3-shared';
import { seriesPattern, labelInk } from './encodings';
```

After `svg.selectAll('*').remove();` and before `const g = ...` (currently line 66-68), build the pattern defs (one per topic, keyed by its index in `topicKeys` so it agrees with the color):

```ts
  const defs = svg.append('defs');
  topicKeys.forEach((key, i) => {
    const color = topicColors[key] || palette.muted;
    appendPattern(defs, { id: `pulse-pattern-${i}`, kind: seriesPattern(i), color, ink: labelInk(color) });
  });
```

Change the band fill (line 108) from the flat color to the pattern (keyed by the topic's original index, since `stack` reorders layers):

```ts
    .attr('fill', d => `url(#pulse-pattern-${topicKeys.indexOf(d.key)})`)
```

Then, after the `streamLayer.selectAll('.stream')…` block (after line 118) and before the axis block (line 120), add on-band labels:

```ts
  stacked.forEach(layer => {
    const color = topicColors[layer.key] || palette.muted;
    let best = layer[0];
    let bestThick = -1;
    layer.forEach(pt => {
      const thick = pt[1] - pt[0];
      if (thick > bestThick) { bestThick = thick; best = pt; }
    });
    const thickPx = yScale(best[0]) - yScale(best[1]); // band height at the thickest x
    if (thickPx < 14) return; // too thin — rely on the legend
    const ink = labelInk(color);
    streamLayer.append('text')
      .attr('x', xScale(best.data.t))
      .attr('y', (yScale(best[0]) + yScale(best[1])) / 2)
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'middle')
      .attr('fill', ink)
      .attr('stroke', ink === '#000000' ? '#ffffff' : '#000000')
      .attr('stroke-width', 2)
      .attr('paint-order', 'stroke')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('font-family', "'DM Sans', sans-serif")
      .attr('pointer-events', 'none')
      .text(layer.key);
  });
```

(No change needed in `PulseViz.tsx` — `topicColors` and `topicKeys` already carry the index alignment.)

- [ ] **Step 3: Create the shared `PatternSwatch` component**

Create `src/components/shared/PatternSwatch.tsx`:

```tsx
import { useRef, useEffect, useId } from 'react';
import * as d3 from 'd3';
import { appendPattern } from '../../viz/d3-shared';
import { labelInk, type PatternKind } from '../../viz/encodings';

// Small swatch that renders the same texture as a Pulse band, so the legend
// key matches the chart.
export function PatternSwatch({ kind, color, size = 12 }: { kind: PatternKind; color: string; size?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const rawId = useId();
  const id = `swatch-${rawId.replace(/:/g, '')}`;
  useEffect(() => {
    if (!ref.current) return;
    const svg = d3.select(ref.current);
    svg.selectAll('*').remove();
    const defs = svg.append('defs');
    appendPattern(defs, { id, kind, color, ink: labelInk(color) });
    svg.append('rect').attr('width', size).attr('height', size).attr('rx', 2).attr('fill', `url(#${id})`);
  }, [kind, color, size, id]);
  return <svg ref={ref} width={size} height={size} style={{ flexShrink: 0 }} />;
}
```

- [ ] **Step 4: Use `PatternSwatch` in the Pulse legend**

In `src/components/pulse/PulseLegend.tsx`, add to the imports:

```ts
import { PatternSwatch } from '../shared/PatternSwatch';
import { seriesPattern } from '../../viz/encodings';
```

Replace the color-only swatch (lines 63-66):

```tsx
              <div
                className="w-3 h-3 rounded-sm flex-shrink-0"
                style={{ background: color }}
              />
```

with:

```tsx
              <PatternSwatch kind={seriesPattern(i)} color={color} />
```

- [ ] **Step 5: Verify typecheck + build + existing tests**

Run: `npx vitest run && npx tsc -b && npm run build`
Expected: all green (no behavior tests for d3; this confirms it compiles and bundles).

- [ ] **Step 6: Smoke the Pulse lens**

Run: `npm run dev`, load `public/sample-meeting.txt`, open the Pulse lens. Confirm: bands show distinct textures + on-band topic-name labels (thin bands omit the label), the legend swatches show the matching texture, and tooltips/hover still work. Eyeball in all four themes (theme switcher).

- [ ] **Step 7: Commit**

```bash
git add src/viz/d3-shared.ts src/viz/d3-stream.ts src/components/shared/PatternSwatch.tsx src/components/pulse/PulseLegend.tsx
git commit -m "feat: Pulse bands get textures + on-band labels; legend mirrors the pattern (#7)"
```

---

### Task 5: River — per-speaker node shapes + legend swatch

**Files:**
- Modify: `src/viz/d3-river.ts` (symbol nodes + scale hover)
- Modify: `src/components/river-delta/RiverDeltaSidebar.tsx` (symbol swatch)

**Interfaces:**
- Consumes: `seriesSymbol`, `symbolPath` from `../viz/encodings` (`./encodings` inside `src/viz`).
- Produces: no new exports.

- [ ] **Step 1: Add the import + speaker→index map in `d3-river.ts`**

In `src/viz/d3-river.ts`, add to the imports:

```ts
import { symbolPath } from './encodings';
```

After `const pMap = new Map(...)` (line 90), add a speaker→index map (participant order = the series index the sidebar uses):

```ts
  const speakerIndex = new Map(participants.map((p, i) => [p.id, i]));
```

- [ ] **Step 2: Replace the circle node with a symbol path**

In `src/viz/d3-river.ts`, replace the main node block (lines 213-222):

```ts
    const r = tok.type === 'redirect' ? 7 : (refCount > 0 ? 5 + refCount : 4.5);
    const node = nodeLayer.append('circle')
      .attr('cx', cx)
      .attr('cy', cy)
      .attr('r', r)
      .attr('fill', isOrphaned ? (palette.dark ? '#5C6A60' : '#C9BEAE') : (p?.color || palette.muted))
      .attr('stroke', isOrphaned ? palette.muted : 'none')
      .attr('stroke-width', isOrphaned ? 1 : 0)
      .attr('opacity', isOrphaned ? 0.4 : 0.9)
      .style('cursor', 'pointer');
```

with a `<path>` symbol (kept centered at the node via a translate transform):

```ts
    const r = tok.type === 'redirect' ? 7 : (refCount > 0 ? 5 + refCount : 4.5);
    const node = nodeLayer.append('path')
      .attr('d', symbolPath(speakerIndex.get(tok.speaker) ?? 0, Math.PI * r * r))
      .attr('transform', `translate(${cx},${cy})`)
      .attr('fill', isOrphaned ? (palette.dark ? '#5C6A60' : '#C9BEAE') : (p?.color || palette.muted))
      .attr('stroke', isOrphaned ? palette.muted : 'none')
      .attr('stroke-width', isOrphaned ? 1 : 0)
      .attr('opacity', isOrphaned ? 0.4 : 0.9)
      .style('cursor', 'pointer');
```

(The refCount halo at lines 201-211 stays a `circle`; the redirect `↻` text overlay at lines 224-235 is unaffected.)

- [ ] **Step 3: Switch the hover-grow from `r` to a scale transform**

In `src/viz/d3-river.ts`, the node hover handlers (lines 237-256) currently change the `r` attribute, which has no effect on a `<path>`. Replace them:

```ts
    node.on('mouseover', function () {
      d3.select(this).attr('transform', `translate(${cx},${cy}) scale(1.25)`);
      if (!tooltip) return;
      let targetName: string | undefined;
      if (tok.type === 'build' && tok.target) {
        const tgt = tokenById.get(tok.target);
        targetName = tgt ? pMap.get(tgt.speaker)?.name : undefined;
      }
      tooltip.onHover(riverNodeTooltip({
        speakerName: p?.name ?? tok.speaker,
        label: tok.label ?? '',
        type: tok.type,
        targetName,
        orphaned: isOrphaned,
        heuristic: !!tok.degraded,
      }));
    }).on('mouseout', function () {
      d3.select(this).attr('transform', `translate(${cx},${cy})`);
      tooltip?.onLeave();
    });
```

- [ ] **Step 4: Mirror the shape in the River sidebar swatch**

In `src/components/river-delta/RiverDeltaSidebar.tsx`, add to the imports:

```ts
import { symbolPath } from '../../viz/encodings';
```

Replace the color-only swatch (lines 45-48):

```tsx
            <div
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: color }}
            />
```

with the speaker's symbol:

```tsx
            <svg width={12} height={12} className="flex-shrink-0">
              <path d={symbolPath(i, 64)} transform="translate(6,6)" fill={color} />
            </svg>
```

- [ ] **Step 5: Verify typecheck + build + existing tests**

Run: `npx vitest run && npx tsc -b && npm run build`
Expected: all green.

- [ ] **Step 6: Smoke the River lens**

Run: `npm run dev`, load `public/sample-meeting.txt`, open the River lens. Confirm: each speaker's nodes render a distinct shape, hover grows the node (scale), the sidebar swatch shows the matching shape, redirect `↻` and orphaned styling still render, tooltips still work. Eyeball in all four themes.

- [ ] **Step 7: Commit**

```bash
git add src/viz/d3-river.ts src/components/river-delta/RiverDeltaSidebar.tsx
git commit -m "feat: River nodes use per-speaker shapes; sidebar swatch mirrors the shape (#7)"
```

---

## Final Verification

- [ ] `npx vitest run` — all pass (new `contrast`, `encodings`, `contrast-audit` suites + existing).
- [ ] `npx tsc -b` — exit 0.
- [ ] `npm run typecheck:server` — exit 0.
- [ ] `npm run build` — exit 0.
- [ ] Smoke (`npm run dev` → load `public/sample-meeting.txt`) in **all four themes** (`tl-light`, `tl-dark`, `neutral-light`, `neutral-dark`):
  - Pulse: distinct textures + on-band labels; legend swatches match; thin bands defer to the legend cleanly.
  - River: distinct per-speaker node shapes; hover-grow works; sidebar swatches match; redirect/orphaned styling intact.
  - Fracture: unchanged.
  - Nothing clipped, illegible, or low-contrast.

## Notes for the implementer

- `palette.series` length is 8; `SERIES_SYMBOLS` is 8 and `SERIES_PATTERNS` is 6 — both wrap by modulo, so they never run out.
- The Pulse stack reorders layers (`stackOrderInsideOut`), so band fills and labels must key off `topicKeys.indexOf(d.key)` / `layer.key`, never the join index.
- River canvas nodes keep `participant.color` for fill (a pre-existing choice); the new identity guarantee comes from the per-speaker SHAPE, which is index-aligned with the sidebar via `speakerIndex`/series order. Do not change the node fill source in this task.
- Contrast fixes (Task 3) may shift several series/state/text values; that is expected and was approved. Keep nudges minimal and hue-preserving.
