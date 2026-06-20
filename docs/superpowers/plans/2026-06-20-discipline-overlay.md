# Speaker-Discipline Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tag each speaker by discipline (product / engineering / design / leadership) and overlay that function onto the River sidebar, Fracture sidebar, and Overview.

**Architecture:** A `discipline?` field on `Participant`, captured in `SpeakerReview` (File mode) and authored on scenario participants (Scenario mode), applied client-side in `confirmExtraction`. Two pure, TDD'd helpers (`disciplineShares`, `conceptDisciplines`) derive the function rollups; three sidebars/overview render them. Ground-truth tags, not inferred — no degraded badge, no LLM/server change.

**Tech Stack:** React 19, TypeScript, Zustand, Vitest (node env). Pure helpers TDD'd; UI is tsc + build + Playwright-smoke gated.

## Global Constraints

- Discipline set is exactly `'product' | 'engineering' | 'design' | 'leadership'`. Untagged speakers are allowed everywhere and handled gracefully (rollups hide when nothing is tagged).
- Discipline is ground-truth (set in review / authored in scenarios), never inferred → not a heuristic; no degraded badge.
- No LLM/server change, no new lens, no new color palette — discipline identity is the text label (consistent with the #7 non-color-encoding ethos).
- Overlay surfaces: River sidebar (floor by function), Fracture sidebar (per-concept discipline split), Overview (one-line floor-by-function). Nothing else.
- Spec: `docs/superpowers/specs/2026-06-20-discipline-overlay-design.md`.

---

### Task 1: Types + pure helpers

**Files:**
- Modify: `src/store/types.ts` (`Discipline` type; `Participant.discipline?`)
- Modify: `src/intake/types.ts` (`NormalizationPlan.disciplines?`)
- Create: `src/overview/disciplines.ts`
- Test: `src/overview/disciplines.test.ts`

**Interfaces:**
- Consumes: `Participant`, `Discipline` from `../store/types`.
- Produces:
  - `Discipline = 'product' | 'engineering' | 'design' | 'leadership'`; `Participant.discipline?: Discipline`
  - `NormalizationPlan.disciplines?: Record<string, Discipline>`
  - `DISCIPLINES: Discipline[]`; `disciplineLabel(d: Discipline): string`
  - `DisciplineShare { discipline: Discipline | 'untagged'; pct: number }`; `disciplineShares(participants, totalShare): DisciplineShare[]`
  - `conceptDisciplines(fragments: string[], participants): { discipline: Discipline | 'untagged'; names: string[] }[]`

- [ ] **Step 1: Add the types**

In `src/store/types.ts`, add the `Discipline` type (near the `Participant` interface) and the field. The current interface is `export interface Participant { id: string; name: string; color: string; role?: string; }`. Add:

```ts
export type Discipline = 'product' | 'engineering' | 'design' | 'leadership';
```

and add `discipline?: Discipline;` to `Participant` (leave `role?` as-is):

```ts
export interface Participant {
  id: string;
  name: string;
  color: string;
  role?: string;
  discipline?: Discipline;
}
```

In `src/intake/types.ts`, extend `NormalizationPlan` (import the type):

```ts
import type { Discipline } from '../store/types';

// ... existing SpeakerGroup ...

export interface NormalizationPlan {
  canonicalOf: Record<string, string>;
  excluded: string[];
  disciplines?: Record<string, Discipline>;
}
```

- [ ] **Step 2: Write the failing test**

Create `src/overview/disciplines.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { DISCIPLINES, disciplineLabel, disciplineShares, conceptDisciplines } from './disciplines';
import type { Participant, Discipline } from '../store/types';

const P = (id: string, name: string, discipline?: Discipline): Participant => ({ id, name, color: '#000', discipline });

describe('disciplineLabel', () => {
  it('capitalizes each discipline', () => {
    expect(DISCIPLINES.map(disciplineLabel)).toEqual(['Product', 'Engineering', 'Design', 'Leadership']);
  });
});

describe('disciplineShares', () => {
  it('aggregates same-discipline speakers, sorts desc, rounds percent', () => {
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'engineering'), P('c', 'Carol', 'product')];
    const share = { a: 0.3, b: 0.4, c: 0.3 };
    expect(disciplineShares(ps, share)).toEqual([
      { discipline: 'product', pct: 60 },
      { discipline: 'engineering', pct: 40 },
    ]);
  });
  it('routes untagged speakers into an untagged bucket', () => {
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob')];
    expect(disciplineShares(ps, { a: 0.4, b: 0.6 })).toEqual([
      { discipline: 'untagged', pct: 60 },
      { discipline: 'product', pct: 40 },
    ]);
  });
  it('omits zero buckets and handles empty', () => {
    expect(disciplineShares([], {})).toEqual([]);
    const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'design')];
    expect(disciplineShares(ps, { a: 1 })).toEqual([{ discipline: 'product', pct: 100 }]);
  });
});

describe('conceptDisciplines', () => {
  const ps = [P('a', 'Alice', 'product'), P('b', 'Bob', 'engineering'), P('d', 'Dana', 'product')];
  it('groups fragment speakers by discipline in canonical order, preserving names', () => {
    expect(conceptDisciplines(['Alice', 'Bob', 'Dana'], ps)).toEqual([
      { discipline: 'product', names: ['Alice', 'Dana'] },
      { discipline: 'engineering', names: ['Bob'] },
    ]);
  });
  it('routes unknown speakers to untagged and handles empty', () => {
    expect(conceptDisciplines(['Ghost'], ps)).toEqual([{ discipline: 'untagged', names: ['Ghost'] }]);
    expect(conceptDisciplines([], ps)).toEqual([]);
  });
  it('matches a fragment by id or name', () => {
    expect(conceptDisciplines(['a'], ps)).toEqual([{ discipline: 'product', names: ['Alice'] }]);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/overview/disciplines.test.ts`
Expected: FAIL — `Failed to resolve import "./disciplines"`.

- [ ] **Step 4: Write the implementation**

Create `src/overview/disciplines.ts`:

```ts
import type { Participant, Discipline } from '../store/types';

export const DISCIPLINES: Discipline[] = ['product', 'engineering', 'design', 'leadership'];

const LABELS: Record<Discipline, string> = {
  product: 'Product',
  engineering: 'Engineering',
  design: 'Design',
  leadership: 'Leadership',
};
export const disciplineLabel = (d: Discipline): string => LABELS[d];

export interface DisciplineShare {
  discipline: Discipline | 'untagged';
  pct: number;
}

// Floor share aggregated by discipline, descending, omitting zero buckets.
// Untagged participants roll into an 'untagged' bucket. Share is id-keyed.
export function disciplineShares(
  participants: Participant[],
  totalShare: Record<string, number>,
): DisciplineShare[] {
  const buckets = new Map<Discipline | 'untagged', number>();
  for (const p of participants) {
    const key: Discipline | 'untagged' = p.discipline ?? 'untagged';
    buckets.set(key, (buckets.get(key) ?? 0) + (totalShare[p.id] ?? 0));
  }
  return [...buckets.entries()]
    .map(([discipline, share]) => ({ discipline, pct: Math.round(share * 100) }))
    .filter(d => d.pct > 0)
    .sort((a, b) => b.pct - a.pct);
}

// For a fractured concept: the diverging speakers grouped by discipline, in
// canonical discipline order then 'untagged'. A fragment matches a participant
// by id OR name (file mode: id===name; scenario fragments may be either).
export function conceptDisciplines(
  fragments: string[],
  participants: Participant[],
): { discipline: Discipline | 'untagged'; names: string[] }[] {
  const buckets = new Map<Discipline | 'untagged', string[]>();
  for (const frag of fragments) {
    const p = participants.find(pp => pp.id === frag || pp.name === frag);
    const key: Discipline | 'untagged' = p?.discipline ?? 'untagged';
    const arr = buckets.get(key) ?? [];
    arr.push(p?.name ?? frag);
    buckets.set(key, arr);
  }
  const order: (Discipline | 'untagged')[] = [...DISCIPLINES, 'untagged'];
  return order.filter(k => buckets.has(k)).map(discipline => ({ discipline, names: buckets.get(discipline)! }));
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/overview/disciplines.test.ts`
Expected: PASS (all cases).

- [ ] **Step 6: Verify typecheck**

Run: `npx tsc -b`
Expected: exit 0.

- [ ] **Step 7: Commit**

```bash
git add src/store/types.ts src/intake/types.ts src/overview/disciplines.ts src/overview/disciplines.test.ts
git commit -m "feat: Discipline type + disciplineShares/conceptDisciplines helpers (#8)"
```

---

### Task 2: Capture discipline (review picker, store threading, scenario authoring)

**Files:**
- Modify: `src/components/shared/SpeakerReview.tsx`
- Modify: `src/store/meetingStore.ts`
- Modify: `src/engine/scenarios.ts`

**Interfaces:**
- Consumes: `Discipline` from `../../store/types`; `NormalizationPlan.disciplines` from `../../intake/types`.
- Produces: a discipline assigned on each `Participant` after review (File) or by authoring (Scenario).

- [ ] **Step 1: SpeakerReview — capture discipline per group**

In `src/components/shared/SpeakerReview.tsx`:

Add `Discipline` to the import from store types (the file imports `SpeakerGroup, NormalizationPlan` from `../../intake/types`; add a separate import):

```ts
import type { Discipline } from '../../store/types';
```

Extend `EditGroup` (currently `{ id, canonical, members, excluded, selected }`) with `discipline?: Discipline;`:

```ts
interface EditGroup {
  id: number;
  canonical: string;
  members: string[];
  excluded: boolean;
  selected: boolean;
  discipline?: Discipline;
}
```

`toEditGroups` and `mergeSelected`/`splitMember` construct `EditGroup` objects — leaving `discipline` off is fine (it stays `undefined`); no change needed there since the field is optional.

Update `derivePlan` to emit disciplines (keyed by canonical, only for non-excluded tagged groups):

```ts
function derivePlan(groups: EditGroup[]): NormalizationPlan {
  const canonicalOf: Record<string, string> = {};
  const excluded: string[] = [];
  const disciplines: Record<string, Discipline> = {};
  for (const g of groups) {
    if (g.excluded) excluded.push(...g.members);
    else {
      for (const m of g.members) canonicalOf[m] = g.canonical;
      if (g.discipline) disciplines[g.canonical] = g.discipline;
    }
  }
  return { canonicalOf, excluded, disciplines };
}
```

Add the picker to each group row. Find the members `<div className="flex flex-wrap gap-1 flex-1">…</div>` block; immediately after its closing `</div>` and before the exclude `<button onClick={() => update(g.id, { excluded: !g.excluded })} …>`, insert:

```tsx
            <select
              value={g.discipline ?? ''}
              onChange={e => update(g.id, { discipline: (e.target.value || undefined) as Discipline | undefined })}
              disabled={g.excluded}
              className="text-[11px] rounded px-1 py-1 bg-transparent outline-none border"
              style={{ color: 'var(--fg-muted)', borderColor: 'var(--border)' }}
            >
              <option value="">— function</option>
              <option value="product">Product</option>
              <option value="engineering">Engineering</option>
              <option value="design">Design</option>
              <option value="leadership">Leadership</option>
            </select>
```

- [ ] **Step 2: Store — apply disciplines onto participants**

In `src/store/meetingStore.ts` `confirmExtraction`, find:

```ts
    const ctx = result.context;
    influence.setParticipants(ctx.participants);
```

Insert between those two lines:

```ts
    const ctx = result.context;
    if (plan?.disciplines) {
      ctx.participants = ctx.participants.map(p => ({ ...p, discipline: plan.disciplines![p.name] }));
    }
    influence.setParticipants(ctx.participants);
```

(File-mode participants have `id === name === canonical`, so keying disciplines by `p.name` matches. The later `set({ … participants: ctx.participants … })` then stores the disciplined participants. No server change — both offline and remote return `participants`, augmented here from the plan the client holds.)

- [ ] **Step 3: Scenarios — author disciplines on the participant pools**

In `src/engine/scenarios.ts`, add `discipline` to each entry of `riverParticipants` (lines ~5–14) using this mapping:

```ts
const riverParticipants: Participant[] = [
  { id: 'A', name: 'Alex',   color: riverPalette.participants[0], discipline: 'product' },
  { id: 'B', name: 'Blake',  color: riverPalette.participants[1], discipline: 'engineering' },
  { id: 'C', name: 'Casey',  color: riverPalette.participants[2], discipline: 'design' },
  { id: 'D', name: 'Dana',   color: riverPalette.participants[3], discipline: 'product' },
  { id: 'E', name: 'Ellis',  color: riverPalette.participants[4], discipline: 'engineering' },
  { id: 'F', name: 'Finley', color: riverPalette.participants[5], discipline: 'design' },
  { id: 'G', name: 'Gray',   color: riverPalette.participants[6], discipline: 'leadership' },
  { id: 'H', name: 'Harper', color: riverPalette.participants[7], discipline: 'leadership' },
];
```

Then locate `combinedParticipants` (around line 451) and add the matching `discipline` to each of its entries using the same name→discipline mapping (Alex=product, Blake=engineering, Casey=design, Dana=product, Ellis=engineering, Finley=design, Gray=leadership, Harper=leadership). Only add the field to entries whose name is in the mapping; leave any others untouched.

- [ ] **Step 4: Verify typecheck + build + existing tests**

Run: `npx tsc -b && npm run build && npx vitest run`
Expected: tsc 0; build ok; all tests pass (Task 1 helper tests included).

- [ ] **Step 5: Commit**

```bash
git add src/components/shared/SpeakerReview.tsx src/store/meetingStore.ts src/engine/scenarios.ts
git commit -m "feat: capture speaker discipline (review picker + scenario authoring) (#8)"
```

---

### Task 3: Overlay discipline (River sidebar, Fracture sidebar, Overview)

**Files:**
- Modify: `src/components/river-delta/RiverDeltaSidebar.tsx`
- Modify: `src/components/fracture-map/AlignmentMeter.tsx`
- Modify: `src/components/overview/OverviewView.tsx`

**Interfaces:**
- Consumes: `disciplineShares`, `disciplineLabel`, `conceptDisciplines` from `../../overview/disciplines`; `participants` / `participation` / `conceptsState` from the store.
- Produces: no new exports — display only.

- [ ] **Step 1: River sidebar — "Floor by function" rollup**

In `src/components/river-delta/RiverDeltaSidebar.tsx`, add the import:

```ts
import { disciplineShares, disciplineLabel } from '../../overview/disciplines';
```

The component already selects `participants` and `participation`. Immediately before the `<LegendKey … />` element (the last child), insert:

```tsx
      {(() => {
        const byFn = disciplineShares(participants, participation.totalShare);
        if (!byFn.some(d => d.discipline !== 'untagged')) return null;
        return (
          <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[10px] uppercase tracking-wider font-semibold mb-1.5" style={{ color: 'var(--fg-muted)' }}>
              Floor by function
            </div>
            <div className="text-xs" style={{ color: 'var(--fg)' }}>
              {byFn.map(d => `${d.discipline === 'untagged' ? 'Untagged' : disciplineLabel(d.discipline)} ${d.pct}%`).join('  ·  ')}
            </div>
          </div>
        );
      })()}
```

- [ ] **Step 2: Fracture sidebar — per-concept discipline split**

In `src/components/fracture-map/AlignmentMeter.tsx`, add the import and a `participants` selector:

```ts
import { conceptDisciplines, disciplineLabel } from '../../overview/disciplines';
```

Add to the component body (with the other `useMeetingStore` selectors):

```ts
  const participants = useMeetingStore(s => s.participants);
  const anyTagged = participants.some(p => p.discipline);
```

Replace the entire concepts `snapshots.map(c => { … })` block (the one rendering each concept row with `{c.fragments.length} frags`) with:

```tsx
        {snapshots.map(c => {
          const stateColor = states[c.state as keyof typeof states]?.stroke ?? 'var(--fg-muted)';
          const split = c.state === 'fractured' && anyTagged ? conceptDisciplines(c.fragments, participants) : null;
          return (
            <div key={c.id} className="mb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: stateColor }} />
                <span className="text-xs flex-1" style={{ color: 'var(--fg)' }}>{c.label}</span>
                {!split && c.fragments.length > 0 && (
                  <span className="text-[9px]" style={{ color: 'var(--fg-muted)' }}>
                    {c.fragments.length} frags
                  </span>
                )}
              </div>
              {split && split.length > 0 && (
                <div className="text-[10px] mt-0.5 pl-3.5" style={{ color: 'var(--fg-muted)' }}>
                  {split
                    .map(d => `${d.discipline === 'untagged' ? 'untagged' : disciplineLabel(d.discipline).toLowerCase()} (${d.names.join(', ')})`)
                    .join('  ·  ')}
                </div>
              )}
            </div>
          );
        })}
```

(When no participant is tagged, `anyTagged` is false → every concept keeps the original "N frags" display — the graceful fallback.)

- [ ] **Step 3: Overview — one-line floor-by-function**

In `src/components/overview/OverviewView.tsx`, add the import:

```ts
import { disciplineShares, disciplineLabel } from '../../overview/disciplines';
```

The component already has `participants` and `participation` in scope. In the Floor section, find the verdict line:

```tsx
          <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>{imbalanceVerdict(participants, participation)}</p>
```

Insert immediately after it:

```tsx
          {(() => {
            const byFn = disciplineShares(participants, participation.totalShare);
            if (!byFn.some(d => d.discipline !== 'untagged')) return null;
            return (
              <p className="text-[12px] mb-3" style={{ color: 'var(--fg-muted)' }}>
                By function: {byFn.map(d => `${d.discipline === 'untagged' ? 'Untagged' : disciplineLabel(d.discipline)} ${d.pct}%`).join('  ·  ')}
              </p>
            );
          })()}
```

- [ ] **Step 4: Verify typecheck + build + tests**

Run: `npx tsc -b && npm run build && npx vitest run`
Expected: tsc 0; build ok; tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/river-delta/RiverDeltaSidebar.tsx src/components/fracture-map/AlignmentMeter.tsx src/components/overview/OverviewView.tsx
git commit -m "feat: overlay discipline on River/Fracture sidebars + Overview (#8)"
```

---

## Final Verification

- [ ] `npx vitest run` — all pass (new `disciplines.test.ts` + existing).
- [ ] `npx tsc -b` — exit 0.
- [ ] `npm run typecheck:server` — exit 0 (no server change; sanity).
- [ ] `npm run build` — exit 0.
- [ ] Playwright smoke (`npm run dev`):
  - Scenarios → The Quarterly Review: River sidebar shows "Floor by function" (Product/Engineering/Design split); a fractured concept in the Fracture sidebar shows its discipline split; Overview shows the "By function" line.
  - File mode → load `public/sample-meeting.txt` → assign disciplines in the review → confirm: the same three overlays reflect the chosen disciplines.
  - Untagged path: confirm a transcript left fully untagged still renders (rollups hidden, concepts show "N frags"), no crash.
  - Spot-check one dark theme for legibility.

## Notes for the implementer

- Discipline is ground-truth — do not add a degraded/heuristic badge to any of these overlays.
- `disciplineShares` is id-keyed (participation share is id-keyed); `conceptDisciplines` matches a fragment by id OR name. Do not change those key rules.
- The rollups intentionally hide when nothing is tagged (`!byFn.some(d => d.discipline !== 'untagged')`) and the Fracture split falls back to "N frags" when `!anyTagged` — keep these guards so untagged transcripts look unchanged.
- No server/extraction/LLM changes anywhere in this plan.
