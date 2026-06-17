# Per-Lens "How to read this" Legend — Design

**Date:** 2026-06-17
**Status:** Approved (brainstorm), pending implementation plan
**Origin:** Tier-2 of the 2026-06-17 persona audits — UX critic: "ship a persistent shape/color legend per lens." The lenses use novel marks (orphan dots, build links, split circles, bridge curves) with no teaching layer; the only explanations are D3 hover tooltips.

## Overview

Add a persistent **"How to read this"** key to each lens's sidebar, teaching what the visual marks mean. Presentational only — no D3, store, or data changes; no non-color/accessibility encoding (deferred to a later tier).

## Goals
- A new user can read each lens's marks without hovering.
- Lives with the lens (in its existing sidebar), persistent (not hidden behind a click), no new chrome, no added viz height.
- One shared renderer + per-lens data; no copy-paste of the block.

## Non-goals (YAGNI / deferred)
- Non-color speaker/topic encoding (D3 patterns, direct labels) — separate accessibility tier.
- Any change to the D3 renderers, engines, or store.
- Re-listing state/topic *colors* the existing sidebars already map (Pulse "Topics", Fracture state counts).

## Components

**New — `src/components/shared/LegendKey.tsx`** (dumb, presentational)
```tsx
import type { ReactNode } from 'react';

export interface LegendEntry { glyph: ReactNode; label: string }

export function LegendKey({ title = 'How to read this', entries }: { title?: string; entries: LegendEntry[] }) { … }
```
Renders a section matching the existing sidebar sub-sections (`mt-4 pt-3 border-t`, uppercase `--fg-muted` header), then one row per entry: an 18×18 glyph slot + an 11px `--fg-muted` label.

**New — `src/components/shared/lensLegends.tsx`**
Exports `riverLegend`, `pulseLegend`, `fractureLegend`: `LegendEntry[]`. Each glyph is a small inline SVG (≈16px in an 18px slot) using `var(--accent)` / `var(--fg-muted)` (illustrative, not per-speaker color).

**Modified — the three lens sidebars** (append at the very bottom, after existing data):
- `src/components/river-delta/RiverDeltaSidebar.tsx`
- `src/components/pulse/PulseLegend.tsx`
- `src/components/fracture-map/AlignmentMeter.tsx`
Each adds: `<LegendKey entries={…} />`.

## Legend contents (glyph → label)

**River (`riverLegend`)**
- filled dot → "a contribution"
- filled dot inside a faint outer ring → "others built on it (bigger ring = more)"
- faded/outlined grey dot → "ignored — no one built on it"
- short curved line → "builds on an earlier point"
- short dashed line with ↻ → "redirect — changes direction"
- rounded tinted bar → "each lane is one speaker"

**Pulse (`pulseLegend`)**
- two stacked bands of different thickness → "band thickness = share of attention, over time"
- (note in the label, not a separate color row) "colors map to the Topics above"

**Fracture (`fractureLegend`)**
- two split circles with a dashed crack between → "one concept, divergent meanings"
- dashed curve linking two dots → "a bridge drawn between concepts"
- circle with a soft glow → "concept resolved"
- small dot beside a larger dot → "bigger = more mentions"

## Placement details
- River: after the participant bars.
- Pulse: after the existing "Drift" sub-section.
- Fracture: after the existing "Concepts" list.
All three: same `LegendKey` with default title "How to read this", separated by the existing `border-t` pattern, so it reads as one more sidebar sub-section.

## Testing
Presentational/UI — verified by typecheck/build + manual/Playwright smoke (repo convention: no jsdom/RTL unit harness).
- `npm run build` clean.
- Smoke (Scenarios mode, which populates all three lenses): each lens sidebar shows the "How to read this" key; glyphs render (not broken/empty); labels legible in light + dark themes; sidebar scrolls rather than overflows; no layout regression at 1024 and 1920.

## Edge cases
- The sidebars only mount when a lens is active with a source (App's `renderSidebar`), so the key appears alongside live data — acceptable (you see the key when looking at the lens).
- Glyphs are theme-token-colored, so they adapt to all four themes.
- Long labels wrap (`leading-snug`), not truncate.
