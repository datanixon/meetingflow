# Overview Grade + Thresholds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Overview's uncalibrated magic numbers with centralized, documented constants; make floor/topic dominance participant-count-independent; and turn the 1-bit `driftScore` into two real measures.

**Architecture:** New pure `src/engine/metrics.ts` (entropy, JS divergence, relative dominance, temporal drift) is TDD'd. New `src/engine/thresholds.ts` holds every tunable with a documented basis. The streaming engines, store, overview, and Pulse legend consume both. The Overview letter grade stays suppressed in heuristic mode (already shipped) — this plan only changes the inputs feeding it.

**Tech Stack:** TypeScript, Vitest (node env), React 19. Pure logic is TDD'd; engine/store/UI code is `tsc`-gated (no jsdom/RTL harness in the repo).

## Global Constraints

- No labeled-meeting dataset exists. Share-based cutoffs must be on normalized, participant-count-independent scales (`relativeDominance`, `normalizedEntropy`, `jsDivergence` ∈ `[0,1]`). Time/weight constants keep their current values.
- The Overview letter grade + 0–100 alignment number stay suppressed in heuristic mode. Do not re-expose them.
- The composite grade *formula* shape (`alignment − floorPenalty − driftPenalty`, A/B/C/D) is unchanged. Only its inputs become principled.
- `STATE_WEIGHTS`, `WINDOW_SEC`, `SUSTAINED_*`, `COOLDOWN_MS`, `ALIGNMENT_ALERT_THRESHOLD`, and the composite penalties/cutoffs move verbatim — values identical.
- Every extracted token's `evidence` contract and the `degraded` badge logic are untouched.
- Model id, if referenced anywhere, is `claude-opus-4-8` verbatim (not relevant to these files, but do not introduce date suffixes).

---

### Task 1: Pure measures — `metrics.ts`

**Files:**
- Create: `src/engine/metrics.ts`
- Test: `src/engine/metrics.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `clamp01(x: number): number`
  - `normalizedEntropy(shares: number[]): number` — `[0,1]`, 0 = concentrated, 1 = even.
  - `jsDivergence(p: Record<string, number>, q: Record<string, number>): number` — `[0,1]`, symmetric.
  - `relativeDominance(topShare: number, n: number): number` — `[0,1]`, n-independent.
  - `temporalTopicDrift(tokens: { topic: string; startSec: number; weight: number }[]): number` — `[0,1]`.

- [ ] **Step 1: Write the failing test**

Create `src/engine/metrics.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { clamp01, normalizedEntropy, jsDivergence, relativeDominance, temporalTopicDrift } from './metrics';

describe('clamp01', () => {
  it('clamps below, above, and within', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(clamp01(0.3)).toBe(0.3);
  });
});

describe('normalizedEntropy', () => {
  it('returns 0 for 0 or 1 effective buckets', () => {
    expect(normalizedEntropy([])).toBe(0);
    expect(normalizedEntropy([1])).toBe(0);
    expect(normalizedEntropy([1, 0])).toBe(0);
  });
  it('returns 1 for a perfectly even two-way split', () => {
    expect(normalizedEntropy([0.5, 0.5])).toBeCloseTo(1, 10);
  });
  it('is higher for even spread than skewed, both in range', () => {
    const even = normalizedEntropy([1 / 3, 1 / 3, 1 / 3]);
    const skewed = normalizedEntropy([0.5, 0.25, 0.25]);
    expect(even).toBeCloseTo(1, 10);
    expect(skewed).toBeGreaterThan(0);
    expect(skewed).toBeLessThan(even);
  });
});

describe('jsDivergence', () => {
  it('is 0 for identical distributions', () => {
    expect(jsDivergence({ a: 0.5, b: 0.5 }, { a: 0.5, b: 0.5 })).toBeCloseTo(0, 10);
  });
  it('is 1 for disjoint support', () => {
    expect(jsDivergence({ a: 1 }, { b: 1 })).toBeCloseTo(1, 10);
  });
  it('is symmetric', () => {
    const p = { a: 0.7, b: 0.3 };
    const q = { a: 0.2, b: 0.8 };
    expect(jsDivergence(p, q)).toBeCloseTo(jsDivergence(q, p), 10);
  });
  it('returns 0 when one side is empty', () => {
    expect(jsDivergence({}, { a: 1 })).toBe(0);
  });
});

describe('relativeDominance', () => {
  it('returns 0 for n <= 1', () => {
    expect(relativeDominance(1, 1)).toBe(0);
    expect(relativeDominance(0.5, 0)).toBe(0);
  });
  it('is 0 at fair share and 1 at monopoly', () => {
    expect(relativeDominance(1 / 3, 3)).toBeCloseTo(0, 10);
    expect(relativeDominance(1, 3)).toBeCloseTo(1, 10);
  });
  it('is participant-count independent (34% ~fair for 3, dominant for 6)', () => {
    expect(relativeDominance(0.34, 3)).toBeLessThan(0.05);
    expect(relativeDominance(0.34, 6)).toBeGreaterThan(0.15);
  });
});

describe('temporalTopicDrift', () => {
  const tok = (topic: string, startSec: number, weight = 1) => ({ topic, startSec, weight });
  it('returns 0 for fewer than 2 tokens', () => {
    expect(temporalTopicDrift([])).toBe(0);
    expect(temporalTopicDrift([tok('A', 0)])).toBe(0);
  });
  it('returns 0 when the same topic spans both halves', () => {
    expect(temporalTopicDrift([tok('A', 0), tok('A', 10)])).toBeCloseTo(0, 10);
  });
  it('returns 1 when the topic switches cleanly at the midpoint', () => {
    expect(temporalTopicDrift([tok('A', 0), tok('A', 1), tok('B', 9), tok('B', 10)])).toBeCloseTo(1, 10);
  });
  it('is between 0 and 1 for a partial shift', () => {
    const d = temporalTopicDrift([tok('A', 0), tok('A', 1), tok('A', 9), tok('B', 10)]);
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/metrics.test.ts`
Expected: FAIL — `Failed to resolve import "./metrics"`.

- [ ] **Step 3: Write minimal implementation**

Create `src/engine/metrics.ts`:

```ts
// Clamp to [0, 1].
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

// Normalized Shannon entropy of a share distribution, in [0, 1].
// 0 = all mass on one bucket (fully concentrated); 1 = perfectly even.
// Returns 0 for 0 or 1 positive buckets (nothing to spread across).
export function normalizedEntropy(shares: number[]): number {
  const pos = shares.filter(s => s > 0);
  const k = pos.length;
  if (k <= 1) return 0;
  const sum = pos.reduce((a, b) => a + b, 0);
  if (sum === 0) return 0;
  const h = -pos.reduce((acc, s) => {
    const p = s / sum;
    return acc + p * Math.log2(p);
  }, 0);
  return clamp01(h / Math.log2(k)); // log2(k) = max entropy over k buckets
}

// Jensen–Shannon divergence (base 2) between two distributions over the same
// keys, in [0, 1]. 0 = identical; 1 = disjoint support. Symmetric.
export function jsDivergence(p: Record<string, number>, q: Record<string, number>): number {
  const keys = new Set([...Object.keys(p), ...Object.keys(q)]);
  const total = (d: Record<string, number>) => Object.values(d).reduce((a, b) => a + b, 0);
  const ps = total(p), qs = total(q);
  if (ps <= 0 || qs <= 0) return 0; // one side empty → no comparison
  const term = (a: number, b: number) => (a > 0 ? a * Math.log2(a / b) : 0);
  let div = 0;
  for (const k of keys) {
    const a = (p[k] ?? 0) / ps;
    const b = (q[k] ?? 0) / qs;
    const m = (a + b) / 2;
    div += 0.5 * term(a, m) + 0.5 * term(b, m);
  }
  return clamp01(div); // JSD base-2 is bounded by 1
}

// Top speaker's floor share, normalized against fair share (1/n) so it is
// participant-count-independent. 0 = exactly fair; 1 = one speaker holds the
// entire floor. Returns 0 for n <= 1 (no one to dominate over).
export function relativeDominance(topShare: number, n: number): number {
  if (n <= 1) return 0;
  const fair = 1 / n;
  return clamp01((topShare - fair) / (1 - fair));
}

// Temporal topic drift: split tokens at the time midpoint and compare each
// half's topic-share distribution via JS divergence. In [0, 1]. The 2-way
// split is the principled generalization of the old first-vs-last-token flip
// — no arbitrary window count. Returns 0 with fewer than 2 tokens.
export function temporalTopicDrift(
  tokens: { topic: string; startSec: number; weight: number }[],
): number {
  if (tokens.length < 2) return 0;
  const times = tokens.map(t => t.startSec);
  const mid = (Math.min(...times) + Math.max(...times)) / 2;
  const first: Record<string, number> = {};
  const second: Record<string, number> = {};
  for (const t of tokens) {
    const bucket = t.startSec < mid ? first : second;
    bucket[t.topic] = (bucket[t.topic] ?? 0) + t.weight;
  }
  return jsDivergence(first, second);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/metrics.test.ts`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```bash
git add src/engine/metrics.ts src/engine/metrics.test.ts
git commit -m "feat: pure metrics — entropy, JS divergence, relative dominance, topic drift (#6)"
```

---

### Task 2: Centralized constants — `thresholds.ts`

**Files:**
- Create: `src/engine/thresholds.ts`

**Interfaces:**
- Consumes: `Concept` type from `../store/types` (for `STATE_WEIGHTS` typing).
- Produces: the named constants below. Consumed by Tasks 3, 4, 5.

- [ ] **Step 1: Create the constants module**

Create `src/engine/thresholds.ts`:

```ts
import type { Concept } from '../store/types';

// === Honest limitations =====================================================
// No labeled-meeting dataset exists, so none of these are statistically
// calibrated. Share-based cutoffs are on normalized, participant-count-
// independent scales (relativeDominance, normalizedEntropy ∈ [0,1]); time and
// weight constants are reasonable defaults. The Overview letter grade is
// suppressed in heuristic mode for this reason (see OverviewView).
// Basis tags: `principled` (derived from structure), `heuristic-default`
// (reasonable uncalibrated default), `uncalibrated` (arbitrary, no data).
// ============================================================================

// --- Floor dominance (normalized: relativeDominance ∈ [0,1]) ---
export const DOMINANCE_FLOOR_VERDICT = 0.34; // principled-scale: top speaker a third of the way from fair share to monopoly → "dominated"; consumer overviewData
export const DOMINANCE_FLOOR_HEAVY = 0.5;    // principled-scale: halfway to monopoly → heavier grade penalty; consumer overviewData
export const DOMINANCE_FLOOR_ALERT = 0.5;    // principled-scale: sustained dominance that fires the River alert; consumer streamingInfluence

// --- Topic concentration (normalized: relativeDominance over topic shares) ---
export const DOMINANCE_TOPIC = 0.55;         // principled-scale: one topic this far past fair share (1/numTopics) → "dominant topic"; consumer streamingTopics

// --- Temporal topic drift (JS divergence ∈ [0,1]) ---
export const DRIFT_PENALTY_THRESHOLD = 0.3;  // heuristic-default: half-to-half topic shift large enough to flag drift; consumers overviewData, PulseLegend

// --- Concept alignment ---
export const ALIGNMENT_ALERT_THRESHOLD = 40; // heuristic-default: alignment (0-100) below which the Fracture alert fires; consumers streamingConcepts, alerts
export const STATE_WEIGHTS: Record<Concept['state'], number> = { // uncalibrated: relative "worth" of each concept state in the 0-100 alignment score; consumer streamingConcepts
  unified: 100,
  resolved: 100,
  merged: 75,
  absorbed: 60,
  bridged: 50,
  fractured: 10,
};

// --- Overview composite grade ---
export const FLOOR_PENALTY_HEAVY = 18; // heuristic-default: composite points docked for heavy floor dominance; consumer overviewData
export const FLOOR_PENALTY_SOME = 10;  // heuristic-default: composite points docked for moderate floor dominance; consumer overviewData
export const DRIFT_PENALTY = 10;       // heuristic-default: composite points docked for high topic drift; consumer overviewData
export const GRADE_A = 85;             // heuristic-default: composite cutoff for grade A; consumer overviewData
export const GRADE_B = 70;             // heuristic-default: composite cutoff for grade B; consumer overviewData
export const GRADE_C = 50;             // heuristic-default: composite cutoff for grade C (D below); consumer overviewData

// --- Time / debounce knobs (seconds / ms) ---
export const WINDOW_SEC = 120;                   // heuristic-default: recency window for "recent floor share"; consumer streamingInfluence
export const SUSTAINED_IMBALANCE_SEC = 30;       // heuristic-default: min sustained imbalance before the River alert; consumer alerts
export const SUSTAINED_DOMINANT_TOPIC_SEC = 180; // heuristic-default: min sustained topic dominance before the Pulse alert; consumer alerts
export const COOLDOWN_MS = 60_000;               // heuristic-default: per-lens alert debounce; consumer alerts
```

- [ ] **Step 2: Verify it typechecks**

Run: `npx tsc -b`
Expected: exit 0 (no errors).

- [ ] **Step 3: Commit**

```bash
git add src/engine/thresholds.ts
git commit -m "feat: central thresholds module with documented basis (#6)"
```

---

### Task 3: Centralize concept + alert constants (no behavior change)

**Files:**
- Modify: `src/engine/streamingConcepts.ts`
- Modify: `src/engine/alerts.ts`

**Interfaces:**
- Consumes: `ALIGNMENT_ALERT_THRESHOLD`, `STATE_WEIGHTS`, `SUSTAINED_IMBALANCE_SEC`, `SUSTAINED_DOMINANT_TOPIC_SEC`, `COOLDOWN_MS` from `./thresholds`.
- Produces: no signature changes. Values identical — pure centralization.

- [ ] **Step 1: Swap `streamingConcepts.ts` local consts for imports**

In `src/engine/streamingConcepts.ts`, delete the two local declarations:

```ts
const ALIGNMENT_ALERT_THRESHOLD = 40;

const STATE_WEIGHTS: Record<Concept['state'], number> = {
  unified: 100,
  resolved: 100,
  merged: 75,
  bridged: 50,
  absorbed: 60,
  fractured: 10,
};
```

and replace them with an import at the top (after the existing imports):

```ts
import { ALIGNMENT_ALERT_THRESHOLD, STATE_WEIGHTS } from './thresholds';
```

The existing `Concept` import (`import type { Concept } from '../store/types';`) stays — it is still used by `setConcepts`.

- [ ] **Step 2: Swap `alerts.ts` local consts for imports, and fix the literal 40**

In `src/engine/alerts.ts`, delete the three local declarations:

```ts
const SUSTAINED_IMBALANCE_SEC = 30;
const SUSTAINED_DOMINANT_TOPIC_SEC = 180;
const COOLDOWN_MS = 60_000;
```

Add an import at the top (after the existing imports):

```ts
import {
  SUSTAINED_IMBALANCE_SEC,
  SUSTAINED_DOMINANT_TOPIC_SEC,
  COOLDOWN_MS,
  ALIGNMENT_ALERT_THRESHOLD,
} from './thresholds';
```

Then replace the hard-coded `40` in `evaluateFracture`:

```ts
    if (state.alignmentScore >= 40) return null;
```

with:

```ts
    if (state.alignmentScore >= ALIGNMENT_ALERT_THRESHOLD) return null;
```

- [ ] **Step 3: Verify typecheck + existing tests still pass**

Run: `npx tsc -b && npx vitest run`
Expected: exit 0; all existing tests pass (no behavior changed).

- [ ] **Step 4: Commit**

```bash
git add src/engine/streamingConcepts.ts src/engine/alerts.ts
git commit -m "refactor: source concept + alert constants from thresholds (#6)"
```

---

### Task 4: Normalized dominance + real drift fields (additive — keep driftScore)

**Files:**
- Modify: `src/sources/types.ts` (`ParticipationState`, `TopicState`)
- Modify: `src/engine/streamingInfluence.ts`
- Modify: `src/engine/streamingTopics.ts`
- Modify: `src/store/meetingStore.ts` (the empty-state literals)

**Interfaces:**
- Consumes: `relativeDominance`, `normalizedEntropy`, `temporalTopicDrift` from `./metrics`; `WINDOW_SEC`, `DOMINANCE_FLOOR_ALERT`, `DOMINANCE_TOPIC` from `./thresholds`.
- Produces:
  - `ParticipationState.relativeDominance: number`
  - `TopicState.topicEntropy: number`, `TopicState.topicDrift: number`
  - `driftScore` is **kept** this task (still computed/populated) so existing consumers (`overviewData`, `PulseLegend`) keep compiling; it is removed in Task 5.

- [ ] **Step 1: Extend the types (additive)**

In `src/sources/types.ts`, change `ParticipationState`:

```ts
export interface ParticipationState {
  totalShare: Record<string, number>;
  windowShare: Record<string, number>;
  dominantSpeaker?: string;
  imbalance: number;
  relativeDominance: number;
  imbalanceAboveThresholdSec: number;
}
```

and `TopicState` (add the two new fields; keep `driftScore` for now):

```ts
export interface TopicState {
  shares: Record<string, number>;
  durations: Record<string, { firstSec: number; lastSec: number }>;
  driftScore: number;
  topicEntropy: number;
  topicDrift: number;
  dominantTopic?: string;
  dominantSinceSec?: number;
}
```

- [ ] **Step 2: `streamingInfluence.ts` — compute relativeDominance, normalize the alert**

In `src/engine/streamingInfluence.ts`, replace the two local consts:

```ts
const WINDOW_SEC = 120;
const IMBALANCE_THRESHOLD = 0.65;
```

with an import block at the top (after the existing imports):

```ts
import { WINDOW_SEC, DOMINANCE_FLOOR_ALERT } from './thresholds';
import { relativeDominance } from './metrics';
```

Change `computeShares` to also return `relativeDominance`. Its final lines become:

```ts
    const dominantSpeaker = Object.entries(windowShare)
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    const imbalance = dominantSpeaker ? windowShare[dominantSpeaker] : 0;
    const relDom = relativeDominance(imbalance, this.participants.length);

    return { totalShare, windowShare, dominantSpeaker, imbalance, relativeDominance: relDom };
```

Change `updateImbalance` to trigger on the normalized value:

```ts
  private updateImbalance() {
    const relDom = this.computeShares().relativeDominance;
    if (relDom >= DOMINANCE_FLOOR_ALERT) {
      if (this.imbalanceFirstAboveSec === null) {
        this.imbalanceFirstAboveSec = this.lastSeenSec;
      }
    } else {
      this.imbalanceFirstAboveSec = null;
    }
  }
```

Change `snapshot` to spread the computed shares (avoids re-listing fields and the name clash with the imported function):

```ts
  snapshot(): ParticipationState {
    const base = this.computeShares();
    const sustainedSec = this.imbalanceFirstAboveSec !== null
      ? Math.max(0, this.lastSeenSec - this.imbalanceFirstAboveSec)
      : 0;
    return { ...base, imbalanceAboveThresholdSec: sustainedSec };
  }
```

- [ ] **Step 3: `streamingTopics.ts` — normalize dominance, add real measures, keep driftScore**

In `src/engine/streamingTopics.ts`, replace the local const:

```ts
const DOMINANT_THRESHOLD = 0.70;
```

with an import block at the top (after the existing imports):

```ts
import { DOMINANCE_TOPIC } from './thresholds';
import { normalizedEntropy, temporalTopicDrift, relativeDominance } from './metrics';
```

In `ingest`, change the dominance test to use the normalized measure:

```ts
    const shares = this.computeShares();
    const leader = Object.entries(shares).sort((a, b) => b[1] - a[1])[0];
    if (leader && relativeDominance(leader[1], this.topics.length) >= DOMINANCE_TOPIC) {
      if (this.dominantTopic !== leader[0]) {
        this.dominantTopic = leader[0];
        this.dominantSinceSec = this.latestSec;
      }
    } else {
      this.dominantTopic = undefined;
      this.dominantSinceSec = undefined;
    }
```

In `snapshot`, keep the existing `driftScore` block and add the two new measures to the return. The return object becomes:

```ts
    let driftScore = 0;
    if (this.tokenBuffer.length >= 2) {
      const first = this.tokenBuffer[0].topic;
      const last = this.tokenBuffer[this.tokenBuffer.length - 1].topic;
      driftScore = first === last ? 0 : 1;
    }

    return {
      shares,
      durations,
      driftScore,
      topicEntropy: normalizedEntropy(Object.values(shares)),
      topicDrift: temporalTopicDrift(this.tokenBuffer),
      dominantTopic: this.dominantTopic,
      dominantSinceSec: this.dominantSinceSec,
    };
```

- [ ] **Step 4: `meetingStore.ts` — extend the empty-state literals**

In `src/store/meetingStore.ts`, update `emptyParticipation`:

```ts
const emptyParticipation: ParticipationState = {
  totalShare: {},
  windowShare: {},
  imbalance: 0,
  relativeDominance: 0,
  imbalanceAboveThresholdSec: 0,
};
```

and `emptyTopicState` (keep `driftScore`, add the two new fields):

```ts
const emptyTopicState: TopicState = {
  shares: {},
  durations: {},
  driftScore: 0,
  topicEntropy: 0,
  topicDrift: 0,
};
```

- [ ] **Step 5: Verify typecheck + full suite**

Run: `npx tsc -b && npx vitest run`
Expected: exit 0; all tests pass. (`overviewData` + `PulseLegend` still read `driftScore`, which is still present — no behavior regression yet.)

- [ ] **Step 6: Commit**

```bash
git add src/sources/types.ts src/engine/streamingInfluence.ts src/engine/streamingTopics.ts src/store/meetingStore.ts
git commit -m "feat: normalized dominance + real topic measures on engine snapshots (#6)"
```

---

### Task 5: Migrate Overview + Pulse legend to the new measures, remove driftScore

**Files:**
- Modify: `src/overview/overviewData.ts`
- Modify: `src/overview/overviewData.test.ts`
- Modify: `src/components/pulse/PulseLegend.tsx`
- Modify: `src/sources/types.ts` (remove `driftScore`)
- Modify: `src/engine/streamingTopics.ts` (remove `driftScore`)
- Modify: `src/store/meetingStore.ts` (remove `driftScore`)

**Interfaces:**
- Consumes: `participation.relativeDominance`, `topicState.topicDrift`, `topicState.dominantTopic`; constants `DOMINANCE_FLOOR_VERDICT`, `DOMINANCE_FLOOR_HEAVY`, `FLOOR_PENALTY_HEAVY`, `FLOOR_PENALTY_SOME`, `DRIFT_PENALTY`, `DRIFT_PENALTY_THRESHOLD`, `GRADE_A`, `GRADE_B`, `GRADE_C` from `../engine/thresholds`.
- Produces: same public function signatures in `overviewData.ts` (behavior changes only). `driftScore` no longer exists on `TopicState`.

- [ ] **Step 1: Rewrite the overview tests for the new behavior (failing)**

In `src/overview/overviewData.test.ts`, update the shared fixtures and the affected cases. Replace the `participation` fixture (lines 22-28) with:

```ts
const participation: ParticipationState = {
  totalShare: { Alice: 0.75, Bob: 0.25 },
  windowShare: {},
  dominantSpeaker: 'Alice',
  imbalance: 0.75,
  relativeDominance: 0.5,
  imbalanceAboveThresholdSec: 40,
};
```

Replace the `topicState` fixture (lines 34-39) with:

```ts
const topicState: TopicState = {
  shares: { Roadmap: 0.8, Hiring: 0.2 },
  durations: { Roadmap: { firstSec: 0, lastSec: 200 }, Hiring: { firstSec: 50, lastSec: 60 } },
  topicEntropy: 0.72,
  topicDrift: 0.6,
  dominantTopic: 'Roadmap',
};
```

In the `imbalanceVerdict` "balanced" case, key off `relativeDominance` instead of `imbalance`:

```ts
  it('reports a balanced floor when dominance is low', () => {
    const balanced = { ...participation, relativeDominance: 0.0, dominantSpeaker: undefined };
    expect(imbalanceVerdict(participants, balanced)).toMatch(/balanced/i);
  });
```

In the `fixationVerdict` "no drift" case, key off `dominantTopic`:

```ts
  it('reports balanced attention when no dominant topic', () => {
    expect(fixationVerdict(topics, { ...topicState, dominantTopic: undefined })).toMatch(/balanced|stable/i);
  });
```

In the three `trustSummary` cases, replace each inline `balanced`/`stable` literal so they carry the new fields. The `balanced` participation literal (appears at the old lines 150 and 167) becomes:

```ts
    const balanced: ParticipationState = { totalShare: { Alice: 0.5, Bob: 0.5 }, windowShare: {}, imbalance: 0, relativeDominance: 0, imbalanceAboveThresholdSec: 0 };
```

and the `stable` topic literal (old lines 151 and 168) becomes:

```ts
    const stable: TopicState = { shares: { Roadmap: 0.5, Hiring: 0.5 }, durations: {}, topicEntropy: 1, topicDrift: 0 };
```

The "lopsided, fixated, fractured" case keeps using the shared `participation` + `topicState` fixtures (now `relativeDominance: 0.5`, `topicDrift: 0.6`) and still expects grade `D` and `/Alice/` in the verdict — no change to its assertions.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/overview/overviewData.test.ts`
Expected: FAIL — type errors / assertion failures (`overviewData.ts` still reads `driftScore`; fixtures no longer provide it).

- [ ] **Step 3: Rewrite `overviewData.ts` to consume the new measures**

In `src/overview/overviewData.ts`, add the imports (after the existing `import type` lines):

```ts
import {
  DOMINANCE_FLOOR_VERDICT, DOMINANCE_FLOOR_HEAVY,
  FLOOR_PENALTY_HEAVY, FLOOR_PENALTY_SOME, DRIFT_PENALTY, DRIFT_PENALTY_THRESHOLD,
  GRADE_A, GRADE_B, GRADE_C,
} from '../engine/thresholds';
```

Rewrite `imbalanceVerdict` to gate on `relativeDominance`:

```ts
// One-line floor verdict: names the dominant speaker when one speaker holds
// meaningfully more than their fair share (relativeDominance, n-independent).
export function imbalanceVerdict(participants: Participant[], participation: ParticipationState): string {
  if (participation.relativeDominance < DOMINANCE_FLOOR_VERDICT || !participation.dominantSpeaker) {
    return 'Floor was fairly balanced.';
  }
  const dom = participants.find(p => p.id === participation.dominantSpeaker);
  const name = dom?.name ?? participation.dominantSpeaker;
  return `${name} dominated the floor (${pct(participation.totalShare[participation.dominantSpeaker] ?? 0)}%).`;
}
```

Rewrite `fixationVerdict` to key off `dominantTopic`:

```ts
// One-line topic verdict: flags fixation when one topic held dominant share.
export function fixationVerdict(_topics: Topic[], topicState: TopicState): string {
  if (!topicState.dominantTopic) {
    return 'Attention stayed balanced across topics.';
  }
  return `Attention fixated on ${topicState.dominantTopic}.`;
}
```

In `trustSummary`, replace the penalty/grade/verdict-part lines. The penalties and composite become:

```ts
  const relDom = participation.relativeDominance;
  const floorPenalty = relDom > DOMINANCE_FLOOR_HEAVY ? FLOOR_PENALTY_HEAVY
    : relDom > DOMINANCE_FLOOR_VERDICT ? FLOOR_PENALTY_SOME : 0;
  const driftPenalty = topicState.topicDrift > DRIFT_PENALTY_THRESHOLD ? DRIFT_PENALTY : 0;
  const composite = Math.max(0, Math.min(100, alignment - floorPenalty - driftPenalty));

  const { grade, tone }: { grade: TrustGrade; tone: TrustTone } =
    composite >= GRADE_A ? { grade: 'A', tone: 'healthy' }
    : composite >= GRADE_B ? { grade: 'B', tone: 'healthy' }
    : composite >= GRADE_C ? { grade: 'C', tone: 'degraded' }
    : { grade: 'D', tone: 'critical' };
```

and the two verdict parts:

```ts
  const dom = participants.find(p => p.id === participation.dominantSpeaker);
  const floorPart = relDom > DOMINANCE_FLOOR_VERDICT && dom
    ? `${dom.name} carried the floor`
    : 'the floor stayed balanced';
  const topicPart = topicState.dominantTopic
    ? `attention fixated on ${topicState.dominantTopic}`
    : 'attention stayed spread';
```

(`alignPart`, the `verdict` assembly, the rows/`flagCount`/`droppedCount`, and the return object are unchanged.)

- [ ] **Step 4: Migrate `PulseLegend.tsx` off driftScore**

In `src/components/pulse/PulseLegend.tsx`, add the import (after the existing imports):

```ts
import { DRIFT_PENALTY_THRESHOLD } from '../../engine/thresholds';
```

Change `attentionFlag` to key off `dominantTopic` (fixation) only:

```ts
// Per-scenario attention flag: fixation when one topic held dominant share.
function attentionFlag(dominantTopic?: string): {
  label: string;
  fg: string;
  bg: string;
  ring: string;
} {
  if (dominantTopic) {
    return {
      label: 'fixation',
      fg: 'var(--tl-status-degraded-fg)',
      bg: 'var(--tl-status-degraded-bg)',
      ring: 'var(--tl-status-degraded-ring)',
    };
  }
  return {
    label: 'balanced',
    fg: 'var(--tl-status-healthy-fg)',
    bg: 'var(--tl-status-healthy-bg)',
    ring: 'var(--tl-status-healthy-ring)',
  };
}
```

Update the caller (was `attentionFlag(topicState.driftScore, topicState.dominantTopic)`):

```ts
  const flag = attentionFlag(topicState.dominantTopic);
```

Update the bottom "Drift" readout (was `topicState.driftScore === 0 ? 'Stable' : 'Drifted from opening topic'`) to use the real measure:

```ts
          {topicState.topicDrift > DRIFT_PENALTY_THRESHOLD ? 'Drifted across the session' : 'Stable'}
```

- [ ] **Step 5: Remove `driftScore` now that no one reads it**

Remove `driftScore: number;` from `TopicState` in `src/sources/types.ts`.

Remove the `driftScore` computation and field from `streamingTopics.ts` `snapshot` — delete:

```ts
    let driftScore = 0;
    if (this.tokenBuffer.length >= 2) {
      const first = this.tokenBuffer[0].topic;
      const last = this.tokenBuffer[this.tokenBuffer.length - 1].topic;
      driftScore = first === last ? 0 : 1;
    }
```

and drop `driftScore,` from its return object.

Remove `driftScore: 0,` from `emptyTopicState` in `src/store/meetingStore.ts`.

- [ ] **Step 6: Verify the full suite, typecheck, server typecheck, and build**

Run: `npx vitest run && npx tsc -b && npm run typecheck:server && npm run build`
Expected: all green. Confirm there are no remaining `driftScore` references:

Run: `git grep -n driftScore -- 'src/*'`
Expected: no output.

- [ ] **Step 7: Commit**

```bash
git add src/overview/overviewData.ts src/overview/overviewData.test.ts src/components/pulse/PulseLegend.tsx src/sources/types.ts src/engine/streamingTopics.ts src/store/meetingStore.ts
git commit -m "feat: overview + pulse legend use normalized dominance and real drift (#6)"
```

---

## Final Verification

- [ ] `npx vitest run` — all tests pass (existing suite + new `metrics.test.ts` + rewritten `overviewData.test.ts`).
- [ ] `npx tsc -b` — exit 0.
- [ ] `npm run typecheck:server` — exit 0.
- [ ] `npm run build` — exit 0.
- [ ] `git grep -n driftScore -- 'src/*'` — no matches.
- [ ] Smoke (`npm run dev` → File mode → load `public/sample-meeting.txt` → confirm speakers):
  - Overview renders; floor / topic / alignment verdicts read sensibly.
  - Evidence drawer still opens on a flag click.
  - Pulse legend shows a sensible "fixation"/"balanced" badge + "Stable"/"Drifted across the session".
  - Scenario verdict *wording* may shift (authored data re-scored on the normalized scale) — acceptable; confirm nothing crashes or renders empty.

## Notes for the implementer

- The grade letter + numeric alignment stay suppressed offline via `OverviewView`'s existing `heuristic = pulseDegraded || fractureDegraded` gate — do not touch that logic.
- `temporalTopicDrift` takes the engine's `PulseToken[]` directly (it has `topic`, `startSec`, `weight`); the structural-typed parameter accepts the extra token fields.
- The whole point of the normalized scale is that behavior *changes* vs. the old raw cutoffs (that was the bug). Do not try to preserve old scenario verdicts — verify they still render, not that they read identically.
