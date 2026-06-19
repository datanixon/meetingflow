# Fracture: require a disagreement cue (heuristic precision) — Design

**Date:** 2026-06-18
**Status:** Approved (brainstorm), pending implementation plan
**Issue:** #5 — Fracture: offline heuristic flags shared vocabulary as "divergence"
**Direction:** Improve offline precision with a disagreement-cue gate (not a gate-behind-LLM rewrite).

## Problem

`extractConcepts.ts` treats any content word used by `>= 2` speakers as a concept and emits a `fracture` whenever a *different* speaker also used it (`mentions.find(u => u.speaker !== first.speaker)`). So shared vocabulary — "roadmap" said by two people — is flagged as a fractured concept. Always `degraded: true`. This is co-occurrence, not divergence, and it drags the alignment score down on benign meetings.

## Goal

A concept fractures offline only when a *different speaker's* mention carries a disagreement/redefinition cue. The `use` token (the concept was discussed by ≥2 people) still always emits, so the shared-concept signal survives; far fewer false fractures. Still heuristic (stays `degraded`). Scenario (authored) and remote/LLM paths are untouched.

This trades false positives for some false negatives (a redefinition with no cue word is missed) — an accepted limitation of a lexical heuristic.

## Mechanism

### New pure helper — `src/extraction/disagreementCue.ts`
```ts
export const DISAGREEMENT_CUES: ReadonlySet<string> = new Set([
  'but', 'however', 'actually', 'instead', 'rather',
  'disagree', 'differ', 'different', 'differently',
  'versus', 'vs', 'contrary', 'contradict', 'conflicting',
  'whereas', 'misunderstand',
]);

// True when the text contains any disagreement / redefinition cue word.
export function hasDisagreementCue(text: string): boolean {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .some(w => DISAGREEMENT_CUES.has(w));
}
```

### `extractConcepts.ts`
Import the helper. Change the divergent-mention selection so the cross-speaker mention must carry a cue, and point the evidence quote at that (divergent) utterance:

```ts
const second = mentions.find(u => u.speaker !== first.speaker && hasDisagreementCue(u.text));
if (second) {
  tokens.push({
    kind: 'fracture',
    concept: label,
    action: 'fracture',
    fragments: [first.speaker, second.speaker],
    speaker: second.speaker,
    startSec: second.startSec ?? 0,
    evidence: { sourceIndices: [first.index, second.index], quote: second.text },
    degraded: true,
  });
}
```
The `use` token is unchanged (still always emitted for a ≥2-speaker concept).

## Tests

**New — `src/extraction/disagreementCue.test.ts`:**
- cue present → true (`'but velocity favors quality'`).
- no cue → false (`'velocity means shipping fast'`).
- case-insensitive (`'BUT we disagree'` → true).

**Rewrite the two fracture cases in `src/extraction/extractConcepts.test.ts`** (the existing data has a real divergence with no cue word, which by design no longer fractures). New fixture:
```ts
const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity means shipping fast', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob',   text: 'but velocity favors code quality', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Alice', text: 'roadmap timeline discussion', startSec: 4, endSec: 6 },
  { index: 3, speaker: 'Bob',   text: 'roadmap planning session', startSec: 6, endSec: 8 },
];
```
- `velocity` (cross-speaker mention has cue "but") → actions `['use', 'fracture']`; fracture `fragments` `['Alice','Bob']`, `degraded: true`, `evidence.sourceIndices` `[0, 1]`, `quote` `'but velocity favors code quality'`.
- `roadmap` (shared, no cue) → actions `['use']` only.
- Keep/adjust the unchanged tests: concept list contains `Velocity` (and `Roadmap`); single-speaker term (e.g. `Shipping`) not a concept; grid layout of `concepts[0]`; tokens ordered by `startSec`.

## Scope guards
- Extraction-layer only. No UI changes — fewer fractures flow through the existing (already degraded-badged) Fracture UI honestly.
- Offline `bridge/merge/resolve` ("can't recover") is **out of scope** — a separate enhancement. B targets the false positives (the main harm); the down-bias is mitigated because far fewer fractures fire.
- Cue is checked in the divergent mention only. A first-mention redefinition with no cue word is an accepted miss.
- `ScenarioSource` (authored fractures) and `extractRemote`/LLM (genuine meaning divergence) are untouched.

## Files
- Create: `src/extraction/disagreementCue.ts` (+ `disagreementCue.test.ts`).
- Modify: `src/extraction/extractConcepts.ts` (+ rewritten cases in `extractConcepts.test.ts`).
