# Audit slice: speaker-discipline overlay — Design

**Date:** 2026-06-20
**Status:** Approved (brainstorm), pending implementation plan
**Origin:** Issue #8 "what's next" — the audit slice, scoped to the honest, demonstrable core.
**Direction:** Tag each speaker by discipline (product / engineering / design / leadership) and overlay that function onto the existing lenses, so "who holds the floor / where divergence is" reads as "which discipline dominates / which disciplines diverge." Ground-truth tags, not inferred — so this is an assertive (non-degraded) signal.

## Problem

The lenses show per-*speaker* dynamics, but the product insight from the #8 discussion is per-*discipline*: in a cross-functional meeting, the dysfunction is which function's worldview wins (engineering holding the floor on a product decision; design and product diverging on a concept). The data to express this is missing: `Participant` carries no discipline, nothing in the UI captures it, and no view aggregates by function. (`Participant.role?` exists in the type but is never written.)

## Goal

- Capture a discipline per speaker — in `SpeakerReview` (File mode) and authored on scenario participants (Scenario mode).
- Overlay it, reading discipline at render time (the data needed — `participation.totalShare` and fracture `fragments` = speaker names — already exists):
  - **River sidebar** — floor share aggregated by function.
  - **Fracture sidebar** — each fractured concept annotated with the disciplines on each side.
  - **Overview** — a one-line floor-by-function read in the floor section.
- Discipline is user-set / authored ground truth, never inferred → **not** a heuristic/degraded signal (no badge). It is the one place the tool can be assertive.

Out of scope (deferred): any "goal-concept" taxonomy or false-consensus-on-the-goal detector (identifying "the goal" offline would be a fragile keyword heuristic — the class of thing #4–#7 removed); LLM/server changes; a new lens; any new color palette (discipline identity is the text label, consistent with the #7 non-color-encoding ethos).

## Mechanism

### 1. Data model — `src/store/types.ts`

```ts
export type Discipline = 'product' | 'engineering' | 'design' | 'leadership';
```

Add `discipline?: Discipline` to `Participant` (untagged is allowed everywhere). Leave the legacy `role?` field untouched.

### 2. Capture — File mode (`SpeakerReview` + plan + store)

- `src/intake/types.ts` — extend `NormalizationPlan` with `disciplines?: Record<string, Discipline>` (keyed by canonical speaker name; optional, back-compatible).
- `src/components/shared/SpeakerReview.tsx` — `EditGroup` gains `discipline?: Discipline`; each group row gets a small `<select>` (Product / Engineering / Design / Leadership / "—" = unset). `derivePlan` emits `disciplines` keyed by each non-excluded group's `canonical`.
- `src/store/meetingStore.ts` `confirmExtraction` — after `buildFileResult`, before the engines/`set`, apply the plan's disciplines onto the built participants (file-mode `Participant.id === name === canonical`):

```ts
if (plan?.disciplines) {
  ctx.participants = ctx.participants.map(p => ({ ...p, discipline: plan.disciplines![p.name] }));
}
```

This is client-side only — no server change. (The overlay reads `Participant.discipline` at render; offline and remote return the same `participants`, which the client augments from the plan it holds.)

### 3. Capture — Scenario mode (`src/engine/scenarios.ts`)

Author `discipline` on the shared participant pools (`riverParticipants`, and `combinedParticipants` if distinct) so the overlay is visible in the primary demo. A sensible spread across the 6–8 demo speakers (mix of product/engineering/design/leadership) so The Quarterly Review demonstrates cross-function dynamics.

### 4. Pure helpers — `src/overview/disciplines.ts` (new, TDD'd)

Shared by all three surfaces (DRY):

```ts
import type { Participant, Discipline } from '../store/types';

export const DISCIPLINES: Discipline[] = ['product', 'engineering', 'design', 'leadership'];
export const disciplineLabel = (d: Discipline): string =>
  ({ product: 'Product', engineering: 'Engineering', design: 'Design', leadership: 'Leadership' })[d];

export interface DisciplineShare { discipline: Discipline | 'untagged'; pct: number; }

// Floor share aggregated by discipline, descending, omitting zero buckets.
// Untagged participants roll into an 'untagged' bucket (shown only if non-zero).
export function disciplineShares(
  participants: Participant[],
  totalShare: Record<string, number>,
): DisciplineShare[];

// For a fractured concept: the diverging speakers grouped by discipline.
// `fragments` are speaker names (id===name in file mode; scenario names match).
export function conceptDisciplines(
  fragments: string[],
  participants: Participant[],
): { discipline: Discipline | 'untagged'; names: string[] }[];
```

`disciplineShares` sums `totalShare[p.id]` (participation share is id-keyed) into each participant's discipline bucket (or `'untagged'`), converts to rounded percent, sorts descending, drops zero buckets. `conceptDisciplines` maps each fragment to its discipline by matching it against participant **id OR name** (file mode: `id===name`; scenario fragments may be either), unknown → `'untagged'`, then groups preserving the speaker names per bucket.

### 5. Overlay — River sidebar (`RiverDeltaSidebar.tsx`)

Below the existing per-speaker bars, add a "Floor by function" rollup rendering `disciplineShares(participants, participation.totalShare)` as `Engineering 58% · Product 31% · Design 11%` (label + percent, text only). Shown only when at least one participant is tagged.

### 6. Overlay — Fracture sidebar (`AlignmentMeter.tsx`)

In the existing Concepts list, for each `fractured` concept replace the bare "N frags" with the `conceptDisciplines(c.fragments, participants)` breakdown — `product (Alice, Dana) · engineering (Bob)` (label + names, text only). Non-fractured concepts unchanged. Needs `participants` from the store (add the selector). **Graceful untagged fallback:** if no participant carries a discipline (e.g. the standalone Fracture scenarios author `participants: []`), keep the original "N frags" display rather than rendering an all-`untagged` breakdown — the discipline split shows only when disciplines exist.

### 7. Overlay — Overview (`OverviewView.tsx`)

In the floor section (under `imbalanceVerdict`), add a one-line floor-by-function read from `disciplineShares`, same text format as the River rollup. Shown only when a discipline is present.

## Tests

**New pure (TDD) — `src/overview/disciplines.test.ts`:**
- `disciplineShares`: aggregates two speakers of the same discipline into one bucket; sorts descending; rounds percent; routes untagged into an `'untagged'` bucket; omits zero buckets; empty participants → `[]`.
- `conceptDisciplines`: groups fragment speakers by discipline; an unknown speaker name → `'untagged'`; preserves names per bucket; empty fragments → `[]`.
- `disciplineLabel`: each discipline → its capitalized label.

**UI (tsc + build + Playwright smoke):**
- File mode: load `public/sample-meeting.txt`, assign disciplines in SpeakerReview, confirm → River sidebar shows the function rollup; a fractured concept shows its discipline split; Overview shows the floor-by-function line.
- Scenario mode: The Quarterly Review shows the function rollup (authored disciplines) without any review step.
- Untagged path: a transcript left fully untagged still renders (rollup hidden / `untagged` only), no crash.

No server change; existing suite stays green.

## Scope guards

- Discipline is ground-truth (set/authored), never inferred — no degraded badge, no extraction/LLM/server change.
- No goal-concept taxonomy / false-consensus detector (deferred).
- No new lens; overlay on River sidebar + Fracture sidebar + Overview only.
- No new color palette — discipline identity is the text label (consistent with #7).
- `disciplineShares`/`conceptDisciplines` are the only new logic; sidebars/overview are thin renderers.

## Files

- Modify: `src/store/types.ts` (`Discipline` type; `Participant.discipline`).
- Modify: `src/intake/types.ts` (`NormalizationPlan.disciplines`).
- Modify: `src/components/shared/SpeakerReview.tsx` (discipline picker; `derivePlan`).
- Modify: `src/store/meetingStore.ts` (apply `plan.disciplines` in `confirmExtraction`).
- Modify: `src/engine/scenarios.ts` (author disciplines on the participant pools).
- Create: `src/overview/disciplines.ts` (+ `disciplines.test.ts`).
- Modify: `src/components/river-delta/RiverDeltaSidebar.tsx` (function rollup).
- Modify: `src/components/fracture-map/AlignmentMeter.tsx` (per-concept discipline split).
- Modify: `src/components/overview/OverviewView.tsx` (floor-by-function line).
