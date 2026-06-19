# Fracture Disagreement-Cue Precision Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline Fracture emits a `fracture` only when a different speaker's mention of a shared concept carries a disagreement/redefinition cue — not for mere shared vocabulary.

**Architecture:** A new pure `hasDisagreementCue` helper gates the divergent-mention selection in `extractConcepts`. The `use` token (concept discussed by ≥2 speakers) is unchanged; only the `fracture` emission becomes conditional, and its evidence quote points at the divergent utterance. Extraction-layer only.

**Tech Stack:** TypeScript, Vitest (node env). Pure functions, TDD.

**Spec:** `docs/superpowers/specs/2026-06-18-fracture-disagreement-cue-design.md`

## Global Constraints
- Extraction-layer only — no UI, store, engine, or D3 changes.
- A concept fractures offline ONLY when the cross-speaker mention satisfies `hasDisagreementCue`. The `use` token still always emits for a ≥2-speaker concept. Fracture tokens stay `degraded: true`.
- `DISAGREEMENT_CUES` is exactly: `but, however, actually, instead, rather, disagree, differ, different, differently, versus, vs, contrary, contradict, conflicting, whereas, misunderstand`.
- `ScenarioSource` (authored fractures) and `extractRemote`/LLM are untouched.
- Pure functions are TDD'd (Vitest, node env).

---

## Task 1: `hasDisagreementCue` helper

**Files:**
- Create: `src/extraction/disagreementCue.ts`
- Test: `src/extraction/disagreementCue.test.ts`

**Interfaces:**
- Produces: `hasDisagreementCue(text: string): boolean` and `const DISAGREEMENT_CUES: ReadonlySet<string>`. Consumed by `extractConcepts.ts` in Task 2.

- [ ] **Step 1: Write the failing test**

Create `src/extraction/disagreementCue.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { hasDisagreementCue } from './disagreementCue';

describe('hasDisagreementCue', () => {
  it('detects a cue word', () => {
    expect(hasDisagreementCue('but velocity favors code quality')).toBe(true);
  });

  it('returns false with no cue', () => {
    expect(hasDisagreementCue('velocity means shipping fast')).toBe(false);
  });

  it('is case-insensitive and word-bounded', () => {
    expect(hasDisagreementCue('BUT we disagree here')).toBe(true);
    expect(hasDisagreementCue('rebutted the claim')).toBe(false); // "rebutted" !== "but"
  });
});
```

- [ ] **Step 2: Run it, expect fail**

Run: `npm test -- src/extraction/disagreementCue.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/extraction/disagreementCue.ts`:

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

- [ ] **Step 4: Run it, expect pass**

Run: `npm test -- src/extraction/disagreementCue.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/extraction/disagreementCue.ts src/extraction/disagreementCue.test.ts
git commit -m "feat: hasDisagreementCue helper for fracture precision (#5)"
```

---

## Task 2: Gate fracture emission on a cue

**Files:**
- Modify: `src/extraction/extractConcepts.ts`
- Test: `src/extraction/extractConcepts.test.ts` (rewrite fixture + fracture cases)

**Interfaces:**
- Consumes: `hasDisagreementCue` from Task 1.

- [ ] **Step 1: Rewrite the test file**

Replace the entire contents of `src/extraction/extractConcepts.test.ts` with:

```ts
import { describe, it, expect } from 'vitest';
import { extractConcepts } from './extractConcepts';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity means shipping fast', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob',   text: 'but velocity favors code quality', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Alice', text: 'roadmap timeline discussion', startSec: 4, endSec: 6 },
  { index: 3, speaker: 'Bob',   text: 'roadmap planning session', startSec: 6, endSec: 8 },
];

describe('extractConcepts', () => {
  it('finds concepts used by >= 2 distinct speakers, label-cased', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).toContain('Velocity');
    expect(concepts.map(c => c.label)).toContain('Roadmap');
  });

  it('does not flag a single-speaker term as a concept', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).not.toContain('Shipping');
  });

  it('lays concepts out on the 700x420 grid', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts[0].x).toBe(150);
    expect(concepts[0].y).toBe(100);
    expect(concepts[0].state).toBe('unified');
  });

  it('fractures a cross-speaker concept only when the second mention has a disagreement cue', () => {
    const { tokens } = extractConcepts(U);
    const velocity = tokens.filter(t => t.concept === 'Velocity');
    expect(velocity.map(t => t.action)).toEqual(['use', 'fracture']);
  });

  it('does not fracture a shared concept with no disagreement cue', () => {
    const { tokens } = extractConcepts(U);
    const roadmap = tokens.filter(t => t.concept === 'Roadmap');
    expect(roadmap.map(t => t.action)).toEqual(['use']);
  });

  it('fracture records both speakers, is degraded, and quotes the divergent mention', () => {
    const { tokens } = extractConcepts(U);
    const frac = tokens.find(t => t.concept === 'Velocity' && t.action === 'fracture');
    expect(frac?.fragments).toEqual(['Alice', 'Bob']);
    expect(frac?.degraded).toBe(true);
    expect(frac?.evidence?.sourceIndices).toEqual([0, 1]);
    expect(frac?.evidence?.quote).toBe('but velocity favors code quality');
  });

  it('orders tokens by startSec', () => {
    const { tokens } = extractConcepts(U);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
```

- [ ] **Step 2: Run it, expect fail**

Run: `npm test -- src/extraction/extractConcepts.test.ts`
Expected: FAIL — `Roadmap` currently fractures (no-cue case), and the velocity fracture quote is currently `first.text` not the divergent mention.

- [ ] **Step 3: Implement the gate**

In `src/extraction/extractConcepts.ts`, add the import after the existing `tokenize` import:

```ts
import { contentWords, cap } from './tokenize';
import { hasDisagreementCue } from './disagreementCue';
```

Then replace this block:

```ts
    const second = mentions.find(u => u.speaker !== first.speaker);
    if (second) {
      tokens.push({
        kind: 'fracture',
        concept: label,
        action: 'fracture',
        fragments: [first.speaker, second.speaker],
        speaker: second.speaker,
        startSec: second.startSec ?? 0,
        evidence: { sourceIndices: [first.index, second.index], quote: first.text },
        degraded: true,
      });
    }
```

with:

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

- [ ] **Step 4: Run it, expect pass**

Run: `npm test -- src/extraction/extractConcepts.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/extraction/extractConcepts.ts src/extraction/extractConcepts.test.ts
git commit -m "feat: fracture only on a cross-speaker disagreement cue (#5)"
```

---

## Task 3: Verify (suite + build + smoke)

**Files:** none (verification only; commit only if a fix is needed)

- [ ] **Step 1: Full suite + build**

Run: `npm test`
Expected: all pass (150 prior − 2 replaced extractConcepts cases + 3 new disagreementCue + 2 new extractConcepts = 153 total; the key is 0 failures).

Run: `npm run build`
Expected: clean.

- [ ] **Step 2: Smoke (file mode)**

Start dev (`npm run dev`), File mode → load `public/sample-meeting.txt` → confirm speakers → Fracture Map lens. Expect: concepts where two people merely share a word (e.g. a benign shared term) no longer all show as fractured — the "Shared Understanding" meter shows fewer (often zero) fractures than before, and any fracture that does appear traces (via click-to-evidence) to an utterance containing a disagreement cue ("but", "actually", etc.). The "heuristic — no LLM" badge is still present.

- [ ] **Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: fracture-cue polish from smoke testing (#5)"
```

---

## Self-Review Notes
- **Spec coverage:** cue helper (Task 1) · gate + divergent-quote in `extractConcepts` (Task 2) · `use` always emitted (unchanged code path, preserved in Task 2) · rewritten tests for no-cue/with-cue (Task 2) · verification incl. file-mode smoke (Task 3). Out-of-scope items (recovery, UI) intentionally absent.
- **Type consistency:** `hasDisagreementCue(text: string): boolean` defined in Task 1, imported and called verbatim in Task 2. No other signatures introduced.
- **No placeholders:** every code step shows full code; the `extractConcepts` edit quotes the exact block to replace; the test file is given in full.
