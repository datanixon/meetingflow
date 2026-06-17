# Per-Lens "How to read this" Legend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent "How to read this" key to each lens sidebar that teaches what the visual marks mean.

**Architecture:** One shared presentational `LegendKey` component renders a titled list of {glyph, label} rows styled like the existing sidebar sub-sections. A `lensLegends.tsx` module exports the per-lens entry arrays (each glyph a tiny inline SVG using theme tokens). The three lens sidebars each append `<LegendKey entries={…} />`. No D3, store, or data changes.

**Tech Stack:** React 19 + TypeScript, Tailwind v4 + CSS theme tokens (`var(--accent)`, `var(--fg-muted)`, `var(--border)`). Presentational only — verified by typecheck/build + manual smoke (repo convention: no jsdom/RTL unit harness).

**Spec:** `docs/superpowers/specs/2026-06-17-lens-legend-design.md`

---

## File Structure

**Create**
- `src/components/shared/LegendKey.tsx` — `LegendEntry` type + `LegendKey` renderer.
- `src/components/shared/lensLegends.tsx` — `riverLegend`, `pulseLegend`, `fractureLegend` (`LegendEntry[]`) with inline-SVG glyphs.

**Modify** (append the key at the bottom of each)
- `src/components/river-delta/RiverDeltaSidebar.tsx`
- `src/components/pulse/PulseLegend.tsx`
- `src/components/fracture-map/AlignmentMeter.tsx`

**Unchanged:** D3 renderers, store, engines, data.

---

## Task 1: LegendKey component

**Files:**
- Create: `src/components/shared/LegendKey.tsx`

- [ ] **Step 1: Write the component**

Create `src/components/shared/LegendKey.tsx`:

```tsx
import type { ReactNode } from 'react';

export interface LegendEntry {
  glyph: ReactNode;
  label: string;
}

// A persistent "how to read this" key for a lens. Styled like the existing
// sidebar sub-sections (top border + uppercase muted header); each row pairs a
// small glyph with a plain-language label. Presentational only.
export function LegendKey({ title = 'How to read this', entries }: { title?: string; entries: LegendEntry[] }) {
  return (
    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: 'var(--fg-muted)' }}>
        {title}
      </div>
      <div className="flex flex-col gap-2">
        {entries.map((e, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="flex-shrink-0 flex items-center justify-center" style={{ width: 18, height: 18 }}>
              {e.glyph}
            </span>
            <span className="text-[11px] leading-snug" style={{ color: 'var(--fg-muted)' }}>
              {e.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run build`
Expected: `tsc -b && vite build` completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/LegendKey.tsx
git commit -m "feat: LegendKey component for per-lens legends"
```

---

## Task 2: Per-lens legend data + glyphs

**Files:**
- Create: `src/components/shared/lensLegends.tsx`

- [ ] **Step 1: Write the legend data**

Create `src/components/shared/lensLegends.tsx`:

```tsx
import type { LegendEntry } from './LegendKey';

// Glyphs are illustrative — drawn with theme tokens (--accent / --fg-muted), not
// per-speaker colors — so they teach shape/meaning, not a specific identity.
const A = 'var(--accent)';
const M = 'var(--fg-muted)';

export const riverLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="4" fill={A} /></svg>
    ),
    label: 'a contribution',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill="none" stroke={A} strokeOpacity="0.4" />
        <circle cx="9" cy="9" r="4" fill={A} />
      </svg>
    ),
    label: 'others built on it (bigger ring = more)',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="4" fill={M} fillOpacity="0.3" stroke={M} strokeWidth="1" />
      </svg>
    ),
    label: 'ignored — no one built on it',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M2 13 C 7 13, 7 5, 16 5" fill="none" stroke={A} strokeWidth="1.5" />
      </svg>
    ),
    label: 'builds on an earlier point',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M2 9 H 11" stroke={A} strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="11" y="13" fontSize="10" fill={A}>{'↻'}</text>
      </svg>
    ),
    label: 'redirect — changes direction',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="2" y="6" width="14" height="6" rx="2" fill={A} fillOpacity="0.18" />
      </svg>
    ),
    label: 'each row is one speaker',
  },
];

export const pulseLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="2" y="4" width="14" height="3" rx="1.5" fill={A} />
        <rect x="2" y="10" width="14" height="6" rx="2" fill={M} fillOpacity="0.5" />
      </svg>
    ),
    label: 'band thickness = share of attention, over time',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="3" y="3" width="5" height="5" rx="1" fill={A} />
        <rect x="10" y="3" width="5" height="5" rx="1" fill={M} fillOpacity="0.6" />
        <rect x="3" y="10" width="5" height="5" rx="1" fill={M} fillOpacity="0.4" />
      </svg>
    ),
    label: 'each colour is a topic (see Topics above)',
  },
];

export const fractureLegend: LegendEntry[] = [
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="6" cy="9" r="4" fill="none" stroke={A} strokeWidth="1.5" />
        <circle cx="12" cy="9" r="4" fill="none" stroke={A} strokeWidth="1.5" />
        <line x1="9" y1="4" x2="9" y2="14" stroke={A} strokeWidth="1" strokeDasharray="2 2" strokeOpacity="0.6" />
      </svg>
    ),
    label: 'one concept, divergent meanings',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="3" cy="13" r="2" fill={A} />
        <circle cx="15" cy="13" r="2" fill={A} />
        <path d="M3 13 Q 9 3, 15 13" fill="none" stroke={A} strokeWidth="1.2" strokeDasharray="3 2" />
      </svg>
    ),
    label: 'a bridge drawn between concepts',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill={A} fillOpacity="0.15" />
        <circle cx="9" cy="9" r="4.5" fill="none" stroke={A} strokeWidth="2" />
      </svg>
    ),
    label: 'concept resolved',
  },
  {
    glyph: (
      <svg width="18" height="18" viewBox="0 0 18 18">
        <circle cx="4" cy="9" r="2.5" fill={A} />
        <circle cx="12" cy="9" r="5" fill={A} />
      </svg>
    ),
    label: 'bigger circle = more mentions',
  },
];
```

- [ ] **Step 2: Typecheck**

Run: `npm run build`
Expected: clean (no errors; the file is imported nowhere yet, but `tsc -b` includes the whole `src` tree).

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/lensLegends.tsx
git commit -m "feat: per-lens legend entries + glyphs"
```

---

## Task 3: Wire the legend into the three lens sidebars

**Files:**
- Modify: `src/components/river-delta/RiverDeltaSidebar.tsx`
- Modify: `src/components/pulse/PulseLegend.tsx`
- Modify: `src/components/fracture-map/AlignmentMeter.tsx`

- [ ] **Step 1: River sidebar**

In `src/components/river-delta/RiverDeltaSidebar.tsx`, add these imports at the top (after the existing imports):

```tsx
import { LegendKey } from '../shared/LegendKey';
import { riverLegend } from '../shared/lensLegends';
```

Then find the end of the component — the participant `.map(...)` closes with `})}` immediately followed by the component's closing `</div>`:

```tsx
        );
      })}
    </div>
  );
}
```

Insert `<LegendKey entries={riverLegend} />` before that closing `</div>`:

```tsx
        );
      })}
      <LegendKey entries={riverLegend} />
    </div>
  );
}
```

- [ ] **Step 2: Pulse legend**

In `src/components/pulse/PulseLegend.tsx`, add the imports at the top:

```tsx
import { LegendKey } from '../shared/LegendKey';
import { pulseLegend } from '../shared/lensLegends';
```

Find the bottom "Drift" sub-section and the component's closing `</div>`:

```tsx
        <div className="text-xs" style={{ color: 'var(--fg)' }}>
          {topicState.driftScore === 0 ? 'Stable' : 'Drifted from opening topic'}
        </div>
      </div>
    </div>
  );
}
```

Insert `<LegendKey entries={pulseLegend} />` before the final `</div>` (after the Drift block's closing `</div>`):

```tsx
        <div className="text-xs" style={{ color: 'var(--fg)' }}>
          {topicState.driftScore === 0 ? 'Stable' : 'Drifted from opening topic'}
        </div>
      </div>
      <LegendKey entries={pulseLegend} />
    </div>
  );
}
```

- [ ] **Step 3: Fracture meter**

In `src/components/fracture-map/AlignmentMeter.tsx`, add the imports at the top:

```tsx
import { LegendKey } from '../shared/LegendKey';
import { fractureLegend } from '../shared/lensLegends';
```

Find the bottom "Concepts" sub-section and the component's closing `</div>`:

```tsx
          );
        })}
      </div>
    </div>
  );
}
```

Insert `<LegendKey entries={fractureLegend} />` before the final `</div>` (after the Concepts block's closing `</div>`):

```tsx
          );
        })}
      </div>
      <LegendKey entries={fractureLegend} />
    </div>
  );
}
```

- [ ] **Step 4: Typecheck**

Run: `npm run build`
Expected: clean — no unused-import errors (each import is now used).

- [ ] **Step 5: Commit**

```bash
git add src/components/river-delta/RiverDeltaSidebar.tsx src/components/pulse/PulseLegend.tsx src/components/fracture-map/AlignmentMeter.tsx
git commit -m "feat: show per-lens how-to-read key in each sidebar"
```

---

## Task 4: Verify (suite + build + smoke)

**Files:** none (verification only; commit only if a fix is needed)

- [ ] **Step 1: Full suite + build**

Run: `npm test`
Expected: all tests pass (144).

Run: `npm run build`
Expected: clean.

- [ ] **Step 2: Manual / Playwright smoke**

Start dev (`npm run dev`), open the app at 1920×1080. In **Scenarios** mode pick "The Quarterly Review" or "The Breakthrough" (multi-lens), press Play to completion, then for each lens tab (River Delta / Pulse / Fracture Map) confirm:
- The lens sidebar shows a "HOW TO READ THIS" block at the bottom under the existing data.
- Each glyph renders (filled dot, ring+dot, faded dot, curve, dashed+↻, lane tint for River; band swatch + topic swatch for Pulse; split circles, bridge curve, glow ring, size pair for Fracture).
- Labels are legible. Toggle the theme (light ↔ dark, Truth Layer ↔ Neutral) — glyphs + labels adapt and stay legible.
- Sidebar scrolls if tall; no layout overflow at 1024 and 1920.

- [ ] **Step 3: Commit any fixes**

If smoke surfaced issues, fix and commit:

```bash
git add -A
git commit -m "fix: legend glyph/layout polish from smoke testing"
```

---

## Self-Review Notes

- **Spec coverage:** shared renderer (Task 1) · per-lens entry arrays + glyphs (Task 2) · persistent placement under existing data in all three sidebars (Task 3) · build + multi-theme smoke (Task 4). River/Pulse/Fracture legend contents match the spec's glyph→label lists. Non-color a11y encoding intentionally absent (deferred per spec).
- **Type consistency:** `LegendEntry { glyph: ReactNode; label: string }` defined in Task 1, imported and used unchanged by Task 2 and consumed by `LegendKey` in Task 3. Array names `riverLegend`/`pulseLegend`/`fractureLegend` consistent across Tasks 2–3.
- **No placeholders:** every glyph is concrete inline SVG; every sidebar edit shows the exact anchor + inserted line.
