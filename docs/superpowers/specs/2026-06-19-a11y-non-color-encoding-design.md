# Accessibility: non-color identity channels + contrast audit — Design

**Date:** 2026-06-19
**Status:** Approved (brainstorm), pending implementation plan
**Issue:** #7 — Accessibility: speakers/topics distinguished by color only
**Direction:** Add a second visual channel so identity never relies on hue alone (WCAG 1.4.1), and audit/fix lens color contrast across all four themes (1.4.3 / 1.4.11). Keep all three lenses.

## Problem

Verified in code (renderer map, 2026-06-19). Hue is the SOLE identity channel at three sites; a fourth concern is untested contrast:

- **Pulse streamgraph bands** — `d3-stream.ts:108` fills each band with `topicColors[d.key]` and nothing else (no text, no texture). The legend (`PulseLegend.tsx`) has text but requires a color cross-reference. **Color-only.**
- **River nodes** — `d3-river.ts:214-222` draws each contribution as a `circle` filled with the speaker color. Lanes ARE name-labeled on the axis and node `cy = yScale(tok.speaker)` (`d3-river.ts:196`), so position already disambiguates — but the node mark itself is hue-only.
- **River build-links** — `d3-river.ts:185` strokes links with the speaker color (dash there encodes token *type*, not identity).
- **Contrast** — the 4 themes' lens palettes (`palettes.ts`: `THEMES`, `LIGHT_SERIES`/`DARK_SERIES`, `STATE_*`) have never been checked for WCAG contrast. For a tool whose pitch is *trust*, this is a real gap.

**Already compliant (no change):** Fracture is multi-channel — split-circle shape for `fractured` (`d3-fracture.ts:81`), concept-name label (`:153`), state label (`:163`), dashed bridge links (`:56`). Sidebar swatches (Pulse/River/Fracture) all carry the name/label as text beside the swatch, satisfying 1.4.1.

## Goal

- Every speaker/topic identity carries a non-color channel in the SVG canvas: Pulse bands get **on-band text labels + per-topic textures**; River nodes get **per-speaker shapes**.
- The corresponding sidebar swatches mirror the new channel (pattern / shape) so the legend teaches the mark.
- The four themes' lens palettes pass WCAG: **4.5:1** for text, **3:1** for graphical objects. Failures are fixed by nudging token values (hue-preserving).
- No new dependency (`d3-shape@3.2.0` already provides `d3.symbol` + 14 symbol types). Fracture canvas unchanged.

## Mechanism

### 1. `src/viz/contrast.ts` — WCAG contrast (new, pure, TDD'd)

```ts
// Relative luminance of a #RRGGBB color per WCAG 2.x.
export function relativeLuminance(hex: string): number;
// Contrast ratio in [1, 21] between two #RRGGBB colors (order-independent).
export function contrastRatio(a: string, b: string): number;
```

Standard formula: sRGB → linearize each channel (`c <= 0.03928 ? c/12.92 : ((c+0.055)/1.055) ** 2.4`), `L = 0.2126 R + 0.7152 G + 0.0722 B`, ratio `(Llight + 0.05) / (Ldark + 0.05)`. Accepts 6-hex with or without leading `#`.

### 2. `src/viz/encodings.ts` — non-color channels (new, pure, TDD'd)

Channels index-aligned with `palette.series` (so speaker/topic index → color AND symbol AND pattern all agree).

```ts
import { symbolCircle, symbolSquare, symbolTriangle, symbolDiamond,
         symbolStar, symbolWye, symbolCross, symbolX, type SymbolType } from 'd3-shape';

// 8 visually distinct symbols, parallel to LIGHT_SERIES/DARK_SERIES (length 8).
export const SERIES_SYMBOLS: SymbolType[] = [
  symbolCircle, symbolSquare, symbolTriangle, symbolDiamond,
  symbolStar, symbolWye, symbolCross, symbolX,
];
export const seriesSymbol = (i: number): SymbolType => SERIES_SYMBOLS[i % SERIES_SYMBOLS.length];

export type PatternKind = 'diagonal' | 'diagonal-back' | 'dots' | 'grid' | 'vertical' | 'horizontal';
export const SERIES_PATTERNS: PatternKind[] =
  ['diagonal', 'dots', 'grid', 'vertical', 'horizontal', 'diagonal-back'];
export const seriesPattern = (i: number): PatternKind => SERIES_PATTERNS[i % SERIES_PATTERNS.length];

// Black or white ink, whichever has the higher contrast on the given band color.
// Used for on-band labels and pattern strokes so they read on any band.
export function labelInk(bandColor: string): '#000000' | '#ffffff'; // uses contrast.ts
```

### 3. Pulse — labels + textures (`d3-stream.ts`, `PulseViz.tsx`, `PulseLegend.tsx`)

- **Patterns:** in `d3-stream.ts`, append a `<defs>` `<pattern>` per band keyed by the band's index in the stack (the same index `PulseViz.tsx:24` uses for the color). Each pattern paints the topic color as the pattern background plus a `seriesPattern(i)` texture stroked in `labelInk(topicColor)` (so the texture is visible on the hue). Band fill changes from the flat color (`d3-stream.ts:108`) to `url(#pulse-pattern-{i})`; keep the existing `opacity 0.75`.
- **On-band labels:** for each band, place a `<text>` of the topic name at the x where the band is thickest, vertically centered in the band there, filled with `labelInk(topicColor)`, with a thin contrasting `paint-order: stroke` outline for robustness over the texture. Hide the label when the band's max thickness is below a small px threshold (thin bands defer to the legend).
- **Legend:** `PulseLegend.tsx:63` swatch becomes a small inline `<svg>` rendering the same pattern (color + texture) instead of a flat `<div>` background, so the key matches the bands. The `{t.label}` text stays.

### 4. River — per-speaker shapes (`d3-river.ts`, `RiverDeltaSidebar.tsx`)

- **Node shape:** replace the main node `circle` (`d3-river.ts:214-222`) with a `path` whose `d` is `d3.symbol().type(seriesSymbol(speakerIndex)).size(area)(...)`, translated to `(cx, cy)`. `area` is derived from the existing radius `r` (`Math.PI * r * r` is a reasonable area for symbol parity). Keep the speaker-color fill, the orphaned gray/stroke styling, the refCount halo (`:201-211`, stays a circle), and the redirect `↻` overlay (`:224-235`).
- **Speaker index:** build a `speaker → index` map from the `participants` array order (that order is the series-color index used by `RiverDeltaSidebar.tsx:34`), so shape, color, and sidebar all agree.
- **Hover-grow:** the current `.attr('r', r ± 2)` on hover (`:238`) does nothing on a `<path>` — switch to a `transform` scale (translate to center, `scale(1.25)`, translate back) applied/removed on mouseover/mouseout.
- **Sidebar:** `RiverDeltaSidebar.tsx:46` swatch becomes a small inline `<svg>` rendering the speaker's `seriesSymbol` filled with the speaker color, next to the existing `{p.name}`.

### 5. Contrast audit + fixes (`src/viz/contrast-audit.test.ts`, fixes in `palettes.ts`)

The audit runs **purely over `getPalette(themeName)`** for all four themes (`'tl-light' | 'tl-dark' | 'neutral-light' | 'neutral-dark'`) — no CSS parsing. For each theme it asserts, using `contrastRatio`:

- **Text (≥ 4.5:1):** `text` on `bg`; `text` on `surface`; `muted` on `bg`; `muted` on `surface`.
- **Graphical (≥ 3:1):** each `series[i]` on `surface` and on `bg`; each state `stroke` on `surface` and on `bg`. (State `fill` values are translucent washes — `#…22/33/44` — and are NOT identity channels, so they are excluded; the solid `stroke` is the visible node boundary.)
- **On-band label legibility (≥ 4.5:1):** for each `series[i]`, `max(contrastRatio('#000000', series[i]), contrastRatio('#ffffff', series[i])) >= 4.5` — i.e. `labelInk` always yields a readable label.

Run red, then fix failing values **in `palettes.ts`** (nudge the offending `THEMES` token, `LIGHT/DARK_SERIES` entry, or `STATE_*` stroke — minimally, preserving hue) until green.

Out of scope: the React-chrome tokens in `src/styles/index.css` (status/grade swatches) — UI chrome, not speaker/topic identity. Noted for a possible follow-up.

### 6. Fracture — no canvas change

Already multi-channel. Its state `stroke` colors are pulled into the contrast audit (§5); no renderer edits.

## Tests

**New pure (TDD):**
- `src/viz/contrast.test.ts` — `relativeLuminance`: black → 0, white → 1; `contrastRatio`: black/white → 21, identical → 1, order-independent, a known mid pair within tolerance.
- `src/viz/encodings.test.ts` — `seriesSymbol`/`seriesPattern` index + wraparound; `labelInk` picks the higher-contrast ink (white on a dark color, black on a light color) and the chosen ink clears 4.5:1.

**New audit (TDD, drives fixes):**
- `src/viz/contrast-audit.test.ts` — iterates the 4 themes via `getPalette`, asserting every pair in §5. Initially red on any failing token; goes green once `palettes.ts` values are fixed.

**Typecheck + build + smoke (no d3/RTL unit harness):**
- `npx tsc -b`, `npm run build` green.
- Manual/Playwright smoke: load `public/sample-meeting.txt`; for each of the 4 themes, confirm — Pulse bands show on-band labels + distinct textures and the legend swatches match; River nodes render distinct per-speaker shapes with working hover-grow and the sidebar swatches match; Fracture unchanged; nothing clipped/illegible.

## Scope guards

- **Three sites get a second channel:** Pulse bands (labels + textures), River nodes (shapes), and the two corresponding sidebar swatches. River build-link identity is carried by the now-shaped source/target nodes; links keep their color (dash stays type-encoding) — no separate link channel.
- **Fracture canvas untouched** (already compliant); only its state strokes enter the audit.
- **Contrast fixes are value nudges in `palettes.ts`**, hue-preserving; no theme redesign. CSS chrome tokens are out of scope.
- No new npm dependency. No change to extraction/engine/store logic — purely viz + palette.
- Topics are capped at 6 and speakers are few in practice; the 8-entry symbol set and 6-entry pattern set wrap by modulo and never run out.

## Files

- Create: `src/viz/contrast.ts` (+ `contrast.test.ts`); `src/viz/encodings.ts` (+ `encodings.test.ts`); `src/viz/contrast-audit.test.ts`.
- Modify: `src/viz/d3-stream.ts` (pattern defs + band fill + on-band labels); `src/components/pulse/PulseViz.tsx` (pass topic index if needed) + `src/components/pulse/PulseLegend.tsx` (pattern swatch).
- Modify: `src/viz/d3-river.ts` (symbol nodes + scale hover) + `src/components/river-delta/RiverDeltaSidebar.tsx` (symbol swatch).
- Modify: `src/viz/palettes.ts` (contrast fixes only, as the audit requires).
