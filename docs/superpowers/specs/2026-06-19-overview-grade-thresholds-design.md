# Overview grade + thresholds: principled, centralized, honest — Design

**Date:** 2026-06-19
**Status:** Approved (brainstorm), pending implementation plan
**Issue:** #6 — Overview grade + alert thresholds are uncalibrated magic numbers
**Direction:** Keep the grade qualitative/suppressed offline (no labeled data to calibrate against), centralize every constant with a documented basis, recalibrate the share-based thresholds to be participant-count-aware, and replace the 1-bit `driftScore` with two real measures.

## Problem

Two layers of unsourced constants, verified in code:

**Overview grade** — `src/overview/overviewData.ts` `trustSummary`:
- `composite = alignment − floorPenalty − driftPenalty`, penalties `18/10/10`, grade `A/B/C/D` at `85/70/50`. All eyeballed; the composite is anchored on `alignmentScore` (the fragile Fracture artifact).
- `imbalanceVerdict` calls a `0.34` floor share "dominated". `participation.imbalance` is the top speaker's raw recent-window share (`streamingInfluence.ts` `computeShares`: `imbalance = windowShare[dominantSpeaker]`), **not normalized by participant count**. In a 3-person meeting equal share is `0.33`, so `0.34` "dominated" is provably wrong. The same raw cutoffs (`0.5/0.34`) drive `floorPenalty`.

**`driftScore`** — `src/engine/streamingTopics.ts` `snapshot`: a 1-bit flip (`firstTopic === lastTopic ? 0 : 1`). Not a measure.

**Scattered engine constants** — magic numbers spread across five files:
- `IMBALANCE_THRESHOLD 0.65`, `WINDOW_SEC 120` (`streamingInfluence.ts`)
- `DOMINANT_THRESHOLD 0.70` (`streamingTopics.ts`)
- `ALIGNMENT_ALERT_THRESHOLD 40`, `STATE_WEIGHTS {fractured:10 … unified:100}` (`streamingConcepts.ts`)
- `SUSTAINED_IMBALANCE_SEC 30`, `SUSTAINED_DOMINANT_TOPIC_SEC 180`, `COOLDOWN_MS 60000` (`alerts.ts`)

No labeled-meeting dataset exists in the repo, so calibration to a target is not possible. The honest fixes are: (1) fix what is provably wrong, (2) make the share-based cutoffs principled (n-independent), (3) make `driftScore` a real measure, (4) stop the rest from masquerading as calibrated by centralizing them with a documented basis.

## Goal

- The Overview letter grade + 0–100 alignment stay **suppressed in heuristic mode** (already shipped — `OverviewView` `heuristic = pulseDegraded || fractureDegraded`). This design does not reintroduce them offline.
- `imbalanceVerdict` / `floorPenalty` / the imbalance alert key off a **participant-count-independent** dominance measure, so "dominated" means the same thing for a 2-person and a 6-person meeting.
- `driftScore` is replaced by two genuine measures: **topic concentration** (entropy) and **temporal topic drift** (first-half vs second-half divergence).
- Every magic number lives in one `src/engine/thresholds.ts`, each annotated with **value · units · basis · consumer**.
- The genuinely-new math (entropy, JS divergence, relative dominance) is pure and TDD'd in `src/engine/metrics.ts`.

This is honesty + principled scaling, **not** statistical calibration. The remaining cutoffs are still heuristic — but now on interpretable, n-independent scales, centralized, and documented. A "Honest limitations" comment block says so explicitly so we don't overclaim.

## Mechanism

### 1. `src/engine/metrics.ts` — pure measures (new, TDD'd)

```ts
// Clamp to [0, 1].
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

// Normalized Shannon entropy of a share distribution, in [0, 1].
// 0 = all mass on one bucket (fully concentrated); 1 = perfectly even.
// Returns 0 for 0 or 1 buckets (nothing to spread across).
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
  const norm = (d: Record<string, number>) => {
    const s = Object.values(d).reduce((a, b) => a + b, 0);
    return s > 0 ? s : 0;
  };
  const ps = norm(p), qs = norm(q);
  if (ps === 0 || qs === 0) return 0; // one side empty → no comparison
  const kl = (a: number, b: number) => (a > 0 ? a * Math.log2(a / b) : 0);
  let div = 0;
  for (const k of keys) {
    const a = (p[k] ?? 0) / ps;
    const b = (q[k] ?? 0) / qs;
    const m = (a + b) / 2;
    div += 0.5 * kl(a, m) + 0.5 * kl(b, m);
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
// — no arbitrary window count. Returns 0 with < 2 tokens.
export function temporalTopicDrift(tokens: { topic: string; startSec: number; weight: number }[]): number {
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

### 2. `src/engine/thresholds.ts` — centralized constants (new)

Single home for every tunable. Each constant carries a one-line comment: **basis** is one of `principled` (derived from structure, n-independent), `heuristic-default` (reasonable default, uncalibrated UX/time knob), or `uncalibrated` (arbitrary, kept only because no labeled data exists).

```ts
// === Honest limitations =====================================================
// No labeled-meeting dataset exists, so none of these are statistically
// calibrated. Share-based cutoffs are on normalized, participant-count-
// independent scales (relativeDominance, normalizedEntropy ∈ [0,1]); time and
// weight constants are reasonable defaults. The Overview letter grade is
// suppressed in heuristic mode for this reason (see OverviewView).
// ============================================================================

// --- Floor dominance (normalized: relativeDominance ∈ [0,1]) ---
export const DOMINANCE_FLOOR_VERDICT = 0.34;  // principled-scale: top speaker a third of the way from fair share to monopoly → "dominated"
export const DOMINANCE_FLOOR_HEAVY   = 0.5;   // principled-scale: halfway to monopoly → heavier grade penalty
export const DOMINANCE_FLOOR_ALERT   = 0.5;   // principled-scale: sustained dominance that fires the River alert

// --- Topic concentration (normalized: relativeDominance over topic shares) ---
export const DOMINANCE_TOPIC = 0.55;          // principled-scale: one topic this far past fair share (1/numTopics) → "dominant topic"

// --- Temporal topic drift (JS divergence ∈ [0,1]) ---
export const DRIFT_PENALTY_THRESHOLD = 0.3;   // heuristic-default: half-to-half topic shift large enough to penalize the grade

// --- Concept alignment ---
export const ALIGNMENT_ALERT_THRESHOLD = 40;  // heuristic-default: alignment (0-100) below which the Fracture alert fires
export const STATE_WEIGHTS = {                 // uncalibrated: relative "worth" of each concept state in the 0-100 alignment score
  unified: 100, resolved: 100, merged: 75, absorbed: 60, bridged: 50, fractured: 10,
} as const;

// --- Overview composite grade ---
export const FLOOR_PENALTY_HEAVY = 18;         // heuristic-default: composite points docked for heavy floor dominance
export const FLOOR_PENALTY_SOME  = 10;         // heuristic-default: composite points docked for moderate floor dominance
export const DRIFT_PENALTY       = 10;         // heuristic-default: composite points docked for high topic drift
export const GRADE_A = 85;                      // heuristic-default: composite cutoffs for A/B/C (D below C)
export const GRADE_B = 70;
export const GRADE_C = 50;

// --- Time / debounce knobs (seconds / ms) ---
export const WINDOW_SEC = 120;                 // heuristic-default: recency window for "recent floor share"
export const SUSTAINED_IMBALANCE_SEC = 30;     // heuristic-default: min sustained imbalance before the River alert
export const SUSTAINED_DOMINANT_TOPIC_SEC = 180; // heuristic-default: min sustained topic dominance before the Pulse alert
export const COOLDOWN_MS = 60_000;             // heuristic-default: per-lens alert debounce
```

(Values for `WINDOW_SEC`, `SUSTAINED_*`, `COOLDOWN_MS`, `STATE_WEIGHTS`, `ALIGNMENT_ALERT_THRESHOLD`, and the composite penalties/cutoffs are **unchanged** — moved verbatim. Only the share-based dominance cutoffs move to the normalized scale.)

### 3. `streamingInfluence.ts` — add normalized dominance

Import `WINDOW_SEC` and `DOMINANCE_FLOOR_ALERT` from `thresholds.ts`; import `relativeDominance` from `metrics.ts`. `computeShares` additionally returns `relativeDominance(imbalance, this.participants.length)`. **Keep** the raw `imbalance` field (the River alert message still shows the raw "held the floor for X%"). The imbalance debounce (`imbalanceFirstAboveSec`) now triggers on `relativeDominance >= DOMINANCE_FLOOR_ALERT` instead of raw `>= 0.65`. (`SUSTAINED_IMBALANCE_SEC` is consumed in `alerts.ts`, not here.)

`ParticipationState` (`src/sources/types.ts`) gains `relativeDominance: number`.

### 4. `streamingTopics.ts` — normalized dominance + real drift

Import `DOMINANCE_TOPIC` from `thresholds.ts`; `normalizedEntropy`, `temporalTopicDrift`, `relativeDominance` from `metrics.ts`. The `dominantTopic` decision uses `relativeDominance(leaderShare, this.topics.length) >= DOMINANCE_TOPIC` instead of raw `>= 0.70`.

`snapshot()` replaces `driftScore` with:
- `topicEntropy = normalizedEntropy(Object.values(shares))`
- `topicDrift = temporalTopicDrift(this.tokenBuffer)`

`TopicState` (`src/sources/types.ts`): remove `driftScore: number`; add `topicEntropy: number` and `topicDrift: number`.

### 5. `streamingConcepts.ts` + `alerts.ts` — import, no behavior change

Replace the local `STATE_WEIGHTS` / `ALIGNMENT_ALERT_THRESHOLD` / `SUSTAINED_*` / `COOLDOWN_MS` consts with imports from `thresholds.ts`. Pure centralization; values identical.

### 6. `overviewData.ts` — principled inputs to the verdict + grade

Import the relevant cutoffs/penalties from `thresholds.ts`.

- `imbalanceVerdict`: gate on `participation.relativeDominance < DOMINANCE_FLOOR_VERDICT` → "Floor was fairly balanced." The displayed `%` stays the raw `totalShare` of the dominant speaker (unchanged wording otherwise).
- `trustSummary`:
  - `floorPenalty = relDom > DOMINANCE_FLOOR_HEAVY ? FLOOR_PENALTY_HEAVY : relDom > DOMINANCE_FLOOR_VERDICT ? FLOOR_PENALTY_SOME : 0` (where `relDom = participation.relativeDominance`).
  - `driftPenalty = topicState.topicDrift > DRIFT_PENALTY_THRESHOLD ? DRIFT_PENALTY : 0`.
  - grade cutoffs use `GRADE_A/B/C`.
  - `floorPart` of the verdict gates on `relativeDominance > DOMINANCE_FLOOR_VERDICT` (not raw `imbalance > 0.34`).
  - `topicPart` gates on `topicState.dominantTopic` presence (fixation), not the old `driftScore > 0`.
- `fixationVerdict`: "Attention stayed balanced across topics." when `!topicState.dominantTopic`; else "Attention fixated on {dominantTopic}." (keys off the normalized `dominantTopic`, no fresh entropy cutoff).

`OverviewView.tsx` is otherwise untouched — the heuristic-mode suppression (`≈` badge, `alignWord`, "Directional, not a graded score") already in place still governs offline.

## Tests

**New — `src/engine/metrics.test.ts`** (pure, TDD'd):
- `normalizedEntropy`: `[1]`/`[]` → 0; `[0.5,0.5]` → 1; `[1,0]` → 0 (one positive bucket); `[0.5,0.25,0.25]` ∈ (0,1) and < entropy of `[1/3,1/3,1/3]` (=1); monotonic — even spread > skewed.
- `jsDivergence`: identical dists → 0; disjoint support (`{a:1}` vs `{b:1}`) → 1; symmetric (`jsd(p,q) === jsd(q,p)`); empty side → 0.
- `relativeDominance`: `n<=1` → 0; fair share `topShare=1/n` → 0; monopoly `topShare=1` → 1; n-independence — `relativeDominance(0.34, 3)` ≈ small/0 (34% with 3 people is ~fair) while `relativeDominance(0.34, 6)` is clearly positive.
- `temporalTopicDrift`: `<2` tokens → 0; all one topic across both halves → 0; cleanly switches topic at the midpoint (`A,A` then `B,B`) → 1; partial shift ∈ (0,1).
- `clamp01`: below/above/in-range.

**Rewrite — `src/overview/overviewData.test.ts`**: the fixtures build `ParticipationState`/`TopicState` directly. Update them to the new fields (`relativeDominance` instead of relying on raw `imbalance`; `topicDrift`/`topicEntropy` instead of `driftScore`). New/updated cases:
- `imbalanceVerdict`: a 3-person `{A:0.34,B:0.33,C:0.33}` (relativeDominance ≈ 0.01) → "fairly balanced"; a lopsided `{A:0.8,…}` (high relativeDominance) → "dominated". This is the regression test for the provable bug.
- `trustSummary`: floor penalty tiers off `relativeDominance`; drift penalty off `topicDrift > DRIFT_PENALTY_THRESHOLD`; verdict `topicPart` off `dominantTopic`.
- `fixationVerdict`: `dominantTopic` set → "fixated on X"; unset → "balanced".

**Smoke (manual / Playwright):** `npm run dev` → File mode → load `public/sample-meeting.txt` → confirm Overview renders, verdicts read sensibly, evidence drawer still opens. Scenario verdicts may shift wording (authored data re-scored on the normalized scale) — acceptable and expected; confirm nothing crashes or renders empty.

## Scope guards

- **No new offline grade.** The letter grade + numeric alignment remain suppressed in heuristic mode. This issue does not re-expose them.
- **Composite formula shape is unchanged** (`alignment − floorPenalty − driftPenalty`, A/B/C/D). Redesigning it / de-anchoring from `alignmentScore` is a separate issue; the alignment-anchoring limitation is documented in a comment, not fixed here.
- **`STATE_WEIGHTS` and time/debounce constants keep their values** — recalibrating arbitrary weights to other arbitrary weights without data is not defensible. They are centralized + documented `uncalibrated`/`heuristic-default` only.
- **Only share-based cutoffs are recalibrated** (to the normalized n-independent scale). That is the one place the old values were provably wrong.
- LLM/remote and `ScenarioSource` data paths are untouched; they flow through the same `overviewData` / engine snapshot logic, so they get the principled verdicts for free.

## Files

- Create: `src/engine/metrics.ts` (+ `src/engine/metrics.test.ts`).
- Create: `src/engine/thresholds.ts`.
- Modify: `src/sources/types.ts` (`ParticipationState.relativeDominance`; `TopicState`: −`driftScore`, +`topicEntropy`/`topicDrift`).
- Modify: `src/engine/streamingInfluence.ts`, `src/engine/streamingTopics.ts`, `src/engine/streamingConcepts.ts`, `src/engine/alerts.ts` (import from `thresholds.ts`; normalized dominance; real drift). `alerts.ts` also replaces a hard-coded `40` with `ALIGNMENT_ALERT_THRESHOLD`.
- Modify: `src/overview/overviewData.ts` (+ rewritten `overviewData.test.ts`).
- Modify: `src/store/meetingStore.ts` (`emptyParticipation`/`emptyTopicState` literals) and `src/components/pulse/PulseLegend.tsx` (also reads `driftScore`: its `attentionFlag` keys off `dominantTopic`, its "Drift" readout off `topicDrift`).
- Verify no remaining `driftScore` references (grep) and no remaining inline copies of the moved constants.
