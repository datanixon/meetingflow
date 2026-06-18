# River Honest Influence (heuristic mode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In heuristic (file) mode, the River lens stops claiming "builds on"/influence — it says "replied after" (turn-adjacency) and shows the "heuristic — no LLM" badge; scenarios (authored builds) are unchanged.

**Architecture:** `extractRiver` flags its tokens `degraded: true` (the heuristic signal). A new pure `riverNodeTooltip` helper renders mode-aware tooltip text (consumed by `d3-river`). A heuristic variant of the River legend + an optional badge slot on `LegendKey` let `RiverDeltaSidebar` swap wording and show the badge when `riverTokens.some(t => t.degraded)`.

**Tech Stack:** React 19 + TypeScript, Vitest (node env) for pure units, Tailwind v4 + CSS theme tokens, D3 (tooltip text only).

**Spec:** `docs/superpowers/specs/2026-06-18-river-honest-influence-design.md`

## Global Constraints
- Scenario (authored) River output must be byte-identical to today: build → `→ builds on {name}`, redirect → `↺ redirect`, new → `● new point`, orphan suffix → ` (no one built on this)`.
- Heuristic (file) wording: build → `↳ replied after {name}`, orphan suffix → ` (no one replied after)`. Redirect/new unchanged.
- Presentational/heuristic-signal change only — no new dependencies; do not touch the floor-share engine (`streamingInfluence.ts`) or its labels; do not change the Overview grade logic.
- Pure functions are TDD'd (Vitest, node env); store/UI/D3 is typecheck + smoke gated.

---

## Task 1: Flag file-mode River tokens as heuristic

**Files:**
- Modify: `src/extraction/extractRiver.ts`
- Test: `src/extraction/extractRiver.test.ts`

**Interfaces:**
- Produces: every `RiverToken` from `extractRiver` carries `degraded: true`. Consumed in Tasks 3 (tooltip) and 4 (sidebar) via `token.degraded`.

- [ ] **Step 1: Add the failing test**

Append this test inside the `describe('extractRiver', ...)` block in `src/extraction/extractRiver.test.ts` (before its closing `});`):

```ts
  it('marks every token degraded (heuristic build typing)', () => {
    const { tokens } = extractRiver(U);
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every(t => t.degraded === true)).toBe(true);
  });
```

- [ ] **Step 2: Run it, expect fail**

Run: `npm test -- src/extraction/extractRiver.test.ts`
Expected: FAIL — `degraded` is currently `undefined`.

- [ ] **Step 3: Set the flag**

In `src/extraction/extractRiver.ts`, in the object returned by `utterances.map(...)`, add `degraded: true` after the `evidence` line:

```ts
      evidence: { sourceIndices: [u.index], quote: u.text },
      degraded: true,
    };
```

- [ ] **Step 4: Run it, expect pass**

Run: `npm test -- src/extraction/extractRiver.test.ts`
Expected: PASS (all cases, including the new one).

- [ ] **Step 5: Commit**

```bash
git add src/extraction/extractRiver.ts src/extraction/extractRiver.test.ts
git commit -m "feat: flag file-mode river tokens degraded (heuristic) (#4)"
```

---

## Task 2: Pure `riverNodeTooltip` helper

**Files:**
- Create: `src/viz/riverTooltip.ts`
- Test: `src/viz/riverTooltip.test.ts`

**Interfaces:**
- Produces: `riverNodeTooltip(i: RiverTooltipInput): string` and `interface RiverTooltipInput { speakerName: string; label: string; type: 'new'|'build'|'redirect'; targetName?: string; orphaned: boolean; heuristic: boolean }`. Consumed by `d3-river.ts` in Task 3.

- [ ] **Step 1: Write the failing test**

Create `src/viz/riverTooltip.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { riverNodeTooltip } from './riverTooltip';

describe('riverNodeTooltip', () => {
  it('authored build says "builds on"', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'adds detail', type: 'build', targetName: 'Alice', orphaned: false, heuristic: false }))
      .toBe('Bob: "adds detail" → builds on Alice');
  });

  it('heuristic build says "replied after"', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'adds detail', type: 'build', targetName: 'Alice', orphaned: false, heuristic: true }))
      .toBe('Bob: "adds detail" ↳ replied after Alice');
  });

  it('build with no target falls back to ?', () => {
    expect(riverNodeTooltip({ speakerName: 'Bob', label: 'x', type: 'build', orphaned: false, heuristic: true }))
      .toBe('Bob: "x" ↳ replied after ?');
  });

  it('redirect and new are mode-independent', () => {
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'redirect', orphaned: false, heuristic: true }))
      .toBe('A: "l" ↺ redirect');
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: false, heuristic: false }))
      .toBe('A: "l" ● new point');
  });

  it('orphan suffix differs by mode', () => {
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: true, heuristic: false }))
      .toBe('A: "l" ● new point (no one built on this)');
    expect(riverNodeTooltip({ speakerName: 'A', label: 'l', type: 'new', orphaned: true, heuristic: true }))
      .toBe('A: "l" ● new point (no one replied after)');
  });
});
```

- [ ] **Step 2: Run it, expect fail**

Run: `npm test -- src/viz/riverTooltip.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/viz/riverTooltip.ts`:

```ts
export interface RiverTooltipInput {
  speakerName: string;
  label: string;
  type: 'new' | 'build' | 'redirect';
  targetName?: string;   // resolved name of the build target, if any
  orphaned: boolean;
  heuristic: boolean;    // token.degraded — file mode classifies "build" as turn-adjacency
}

// Heuristic (file) mode classifies a "build" as turn-adjacency (spoke right
// after someone), so it says "replied after". Authored (scenario) builds are
// real, so they keep "builds on". Redirect/new wording is shared.
export function riverNodeTooltip(i: RiverTooltipInput): string {
  let info: string;
  if (i.type === 'build') {
    const name = i.targetName ?? '?';
    info = i.heuristic ? `↳ replied after ${name}` : `→ builds on ${name}`;
  } else if (i.type === 'redirect') {
    info = '↺ redirect';
  } else {
    info = '● new point';
  }
  const orphan = i.orphaned
    ? (i.heuristic ? ' (no one replied after)' : ' (no one built on this)')
    : '';
  return `${i.speakerName}: "${i.label}" ${info}${orphan}`;
}
```

- [ ] **Step 4: Run it, expect pass**

Run: `npm test -- src/viz/riverTooltip.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/viz/riverTooltip.ts src/viz/riverTooltip.test.ts
git commit -m "feat: pure riverNodeTooltip helper (mode-aware wording) (#4)"
```

---

## Task 3: Use the helper in d3-river

**Files:**
- Modify: `src/viz/d3-river.ts`

**Interfaces:**
- Consumes: `riverNodeTooltip` / `RiverTooltipInput` from Task 2; `token.degraded` from Task 1.

- [ ] **Step 1: Add the import**

At the top of `src/viz/d3-river.ts`, alongside the existing imports, add:

```ts
import { riverNodeTooltip } from './riverTooltip';
```

- [ ] **Step 2: Replace the inline tooltip text**

Find this exact block inside the node `mouseover` handler:

```ts
      if (!tooltip) return;
      let info: string;
      if (tok.type === 'build' && tok.target) {
        const tgt = tokenById.get(tok.target);
        const tgtP = tgt ? pMap.get(tgt.speaker) : null;
        info = `→ builds on ${tgtP?.name || '?'}`;
      } else if (tok.type === 'redirect') {
        info = '↺ redirect';
      } else {
        info = '● new point';
      }
      const orphanInfo = isOrphaned ? ' (no one built on this)' : '';
      tooltip.onHover(`${p?.name}: "${tok.label ?? ''}" ${info}${orphanInfo}`);
```

Replace it with:

```ts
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
```

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: clean (`tsc -b && vite build`).

- [ ] **Step 4: Commit**

```bash
git add src/viz/d3-river.ts
git commit -m "refactor: d3-river uses riverNodeTooltip for mode-aware tooltips (#4)"
```

---

## Task 4: Heuristic legend variant + badge in the sidebar

**Files:**
- Modify: `src/components/shared/lensLegends.tsx`
- Modify: `src/components/shared/LegendKey.tsx`
- Modify: `src/components/river-delta/RiverDeltaSidebar.tsx`

**Interfaces:**
- Consumes: `token.degraded` (Task 1); existing `riverLegend`, `LegendKey`, `DegradedBadge`.
- Produces: `riverLegendHeuristic: LegendEntry[]`; `LegendKey` gains an optional `badge?: ReactNode` prop.

- [ ] **Step 1: Add the heuristic legend variant**

At the END of `src/components/shared/lensLegends.tsx` (after `fractureLegend`), append:

```tsx
// Heuristic (file) mode: same glyphs as riverLegend, but "build" is turn-adjacency,
// so the wording is "replied after" rather than "builds on".
const riverHeuristicLabels = [
  'a contribution',
  'others replied after it (bigger ring = more)',
  'ignored — no one replied after',
  'replied after an earlier point',
  'redirect — changes direction',
  'each row is one speaker',
];

export const riverLegendHeuristic: LegendEntry[] = riverLegend.map((e, i) => ({
  glyph: e.glyph,
  label: riverHeuristicLabels[i],
}));
```

- [ ] **Step 2: Add an optional badge slot to LegendKey**

In `src/components/shared/LegendKey.tsx`, change the import line to also bring in `ReactNode` (it already imports `type { ReactNode }`, so no change needed), then update the signature and the title row.

Replace:

```tsx
export function LegendKey({ title = 'How to read this', entries }: { title?: string; entries: LegendEntry[] }) {
  return (
    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: 'var(--fg-muted)' }}>
        {title}
      </div>
```

With:

```tsx
export function LegendKey({ title = 'How to read this', entries, badge }: { title?: string; entries: LegendEntry[]; badge?: ReactNode }) {
  return (
    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--fg-muted)' }}>
          {title}
        </span>
        {badge}
      </div>
```

(The `entries` map below is unchanged.)

- [ ] **Step 3: Wire the variant + badge in RiverDeltaSidebar**

In `src/components/river-delta/RiverDeltaSidebar.tsx`:

Change the imports block:

```tsx
import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { getPalette } from '../../viz/palettes';
import { LegendKey } from '../shared/LegendKey';
import { riverLegend } from '../shared/lensLegends';
```

to:

```tsx
import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { getPalette } from '../../viz/palettes';
import { LegendKey } from '../shared/LegendKey';
import { riverLegend, riverLegendHeuristic } from '../shared/lensLegends';
import { DegradedBadge } from '../shared/DegradedBadge';
```

Add the heuristic selector after the existing `palette` line:

```tsx
  const themeKey = useThemeKey();
  const palette = getPalette(themeKey);
  const heuristic = useMeetingStore(s => s.riverTokens.some(t => t.degraded));
```

Replace the legend line:

```tsx
      <LegendKey entries={riverLegend} />
```

with:

```tsx
      <LegendKey
        entries={heuristic ? riverLegendHeuristic : riverLegend}
        badge={heuristic ? <DegradedBadge /> : undefined}
      />
```

- [ ] **Step 4: Build**

Run: `npm run build`
Expected: clean — every new import is used.

- [ ] **Step 5: Commit**

```bash
git add src/components/shared/lensLegends.tsx src/components/shared/LegendKey.tsx src/components/river-delta/RiverDeltaSidebar.tsx
git commit -m "feat: heuristic river legend variant + badge in sidebar (#4)"
```

---

## Task 5: Verify (suite + build + smoke both modes)

**Files:** none (verification only; commit only if a fix is needed)

- [ ] **Step 1: Full suite + build**

Run: `npm test`
Expected: all pass (144 prior + the new extractRiver case + 5 riverTooltip = 150).

Run: `npm run build`
Expected: clean.

- [ ] **Step 2: Smoke — file mode (heuristic)**

Start dev (`npm run dev`), open the app. File mode → load `public/sample-meeting.txt` → confirm speakers. On the River Delta lens:
- Hover a node where a different speaker followed → tooltip reads `↳ replied after {name}` (NOT "builds on").
- Hover an orphan (faded) node → suffix reads `(no one replied after)`.
- The sidebar "How to read this" header shows the "heuristic — no LLM" badge; legend rows read the heuristic wording ("replied after an earlier point", etc.).
- The "Total vs. 2-min share" floor-share bars are unchanged and unbadged.

- [ ] **Step 3: Smoke — scenario mode (authored, unchanged)**

Scenarios → "The Usual Suspects" → Play. On River Delta:
- Hover a build node → tooltip reads `→ builds on {name}`.
- No "heuristic" badge on the legend; legend rows read the authored wording ("builds on an earlier point").

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: river honest-mode polish from smoke testing (#4)"
```

---

## Self-Review Notes
- **Spec coverage:** heuristic signal = `extractRiver` degraded (Task 1) · tooltip relabel via pure helper (Tasks 2–3) · legend variant + badge (Task 4) · scenario unchanged + floor-share untouched (Global Constraints + Tasks 3–4 gate on `heuristic`/`degraded`) · verification both modes (Task 5).
- **Type consistency:** `RiverTooltipInput`/`riverNodeTooltip` defined in Task 2, consumed verbatim in Task 3. `riverLegendHeuristic: LegendEntry[]` (Task 4 step 1) consumed in Task 4 step 3. `LegendKey` `badge?: ReactNode` added in step 2, used in step 3.
- **No placeholders:** every code step shows full code; exact anchor block quoted for the d3-river and LegendKey edits.
- **Note:** Task 3 treats `type === 'build'` as a build even without `target` (fallback `?`), where the old code fell through to "new point". File builds always carry a target and scenario builds are authored with targets, so there is no real build-without-target case; behavior is unchanged in practice.
