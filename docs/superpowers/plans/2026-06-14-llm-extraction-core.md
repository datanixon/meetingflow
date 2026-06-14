# LLM Extraction Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the server-side LLM extraction core — a pluggable `ExtractionProvider` interface plus the chunking, evidence validation, cross-chunk dedupe, token→context builders, and an async orchestrator (`extractWithProvider`) — all pure and fully unit-tested with a deterministic `MockProvider`, so the real Claude/Azure/Bedrock provider and the serverless endpoint (next plan) plug straight in.

**Architecture:** Hybrid stays: River is heuristic (reuse `extractRiver`), Pulse + Fracture come from a provider over overlapping utterance windows. The orchestrator chunks the transcript, calls the provider per chunk, validates that every token cites source evidence (dropping hallucinations), dedupes tokens that recur across chunk overlaps, builds the `Topic[]`/`Concept[]` context lists from the surviving tokens, and returns the same `ExtractionResult` shape the offline path already produces. No network, no server, no React — pure functions + one async orchestrator + a mock provider.

**Tech Stack:** TypeScript, Vitest. Builds on `src/extraction` (extractRiver, tokenize, types) and `src/intake` (Utterance) from Plans 1–2.

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md` (the "Pulse + Fracture — LLM via pluggable provider", "Provider interface", chunking + overlap dedupe, and evidence-validation portions).

---

## Interface facts (verified)

- `ExtractionResult = { context: SourceContext; tokens: StreamToken[] }` (`src/extraction/types.ts`).
- `extractRiver(utterances): { participants: Participant[]; tokens: RiverToken[] }` (exported from the extraction barrel) — reused unchanged for the River stream (full-quality heuristic).
- Engine key-matching contracts (must hold in the LLM path too): river `token.speaker` ∈ participant ids; pulse `token.topic` ∈ a `Topic.label`; fracture `token.concept` ∈ a registered `Concept.label` (the Fracture engine no-ops on unregistered concepts). The context builders take labels verbatim from the tokens to guarantee this.
- `tokenize.ts` exports `contentWords` and `cap`; `shortLabel` is currently local to `extractTopics.ts` (this plan promotes it to a shared export).
- Token shapes (`src/sources/types.ts`): `PulseToken { kind:'pulse', topic, weight, startSec, evidence?, degraded? }`; `FractureToken { kind:'fracture', concept, action, fragments?, speaker?, startSec, evidence?, degraded? }`; `TokenEvidence { sourceIndices: number[]; quote: string }`. LLM tokens are high quality — they do NOT set `degraded`.
- The decision to keep River heuristic + Pulse/Fracture via the provider is from the spec's "Hybrid" choice.

---

## File Structure

- Modify: `src/extraction/tokenize.ts` — promote `shortLabel` to an exported helper
- Modify: `src/extraction/extractTopics.ts` — use the shared `shortLabel` (delete the local copy)
- Create: `src/extraction/provider.ts` — `ExtractionProvider` interface + `ProviderKind`
- Create: `src/extraction/chunkUtterances.ts` — overlapping windows
- Create: `src/extraction/validateTokens.ts` — evidence-mandatory filter
- Create: `src/extraction/dedupeTokens.ts` — cross-chunk dedupe + sort
- Create: `src/extraction/contextFromTokens.ts` — `topicsFromTokens` + `conceptsFromTokens`
- Create: `src/extraction/MockProvider.ts` — deterministic reference provider
- Create: `src/extraction/extractWithProvider.ts` — async orchestrator
- Modify: `src/extraction/index.ts` — export the new symbols
- Test: one `*.test.ts` beside each new module + shortLabel cases

---

### Task 1: Promote `shortLabel` to a shared helper

**Files:**
- Modify: `src/extraction/tokenize.ts`
- Modify: `src/extraction/extractTopics.ts`
- Test: `src/extraction/tokenize.test.ts`

- [ ] **Step 1: Add the failing test cases**

In `src/extraction/tokenize.test.ts`, add this import at the top alongside the existing import:
```ts
import { shortLabel } from './tokenize';
```
and add a new describe block at the end of the file:
```ts
describe('shortLabel', () => {
  it('returns the label unchanged when 12 chars or fewer', () => {
    expect(shortLabel('Roadmap')).toBe('Roadmap');
    expect(shortLabel('TwelveChars0')).toBe('TwelveChars0'); // exactly 12
  });

  it('truncates to 10 chars + ".." past 12 chars', () => {
    expect(shortLabel('Infrastructure')).toBe('Infrastruc..');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tokenize`
Expected: FAIL — `shortLabel` is not exported.

- [ ] **Step 3: Add `shortLabel` to tokenize.ts**

In `src/extraction/tokenize.ts`, append after the `cap` function:
```ts
// Truncates a display label to fit compact UI (legends, chips).
export function shortLabel(label: string): string {
  return label.length > 12 ? label.slice(0, 10) + '..' : label;
}
```

- [ ] **Step 4: Use the shared helper in extractTopics.ts**

In `src/extraction/extractTopics.ts`:
- Change the tokenize import line `import { contentWords, cap } from './tokenize';` to:
```ts
import { contentWords, cap, shortLabel } from './tokenize';
```
- Delete the local `function shortLabel(label: string): string { ... }` definition (the function body that returns `label.length > 12 ? label.slice(0, 10) + '..' : label;`).

- [ ] **Step 5: Run tests + typecheck**

Run: `npm test -- tokenize extractTopics`
Expected: PASS — tokenize gains 2 tests, extractTopics's 5 still pass (behavior unchanged).
Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/extraction/tokenize.ts src/extraction/tokenize.test.ts src/extraction/extractTopics.ts
git commit -m "refactor: share shortLabel helper from tokenize"
```

---

### Task 2: `ExtractionProvider` interface

**Files:**
- Create: `src/extraction/provider.ts`

Type-only; verified by `npx tsc -b` and consumed by later tasks. No unit test (an interface has no runtime behavior).

- [ ] **Step 1: Create the provider interface**

Create `src/extraction/provider.ts`:
```ts
import type { StreamToken } from '../sources/types';
import type { Utterance } from '../intake/types';

// The LLM-backed extraction streams. River is heuristic, not LLM, so it is
// never requested from a provider.
export type ProviderKind = 'pulse' | 'fracture';

// Runs a model over a single chunk of utterances and returns the pulse/fracture
// tokens it found. Implementations: a real Claude/Azure/Bedrock/local provider
// (next plan) or the deterministic MockProvider (this plan). Each returned token
// is expected to carry evidence; the orchestrator validates and drops any that
// don't.
export interface ExtractionProvider {
  extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]>;
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add src/extraction/provider.ts
git commit -m "feat: ExtractionProvider interface"
```

---

### Task 3: `chunkUtterances` (overlapping windows)

**Files:**
- Create: `src/extraction/chunkUtterances.ts`
- Test: `src/extraction/chunkUtterances.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/chunkUtterances.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { chunkUtterances } from './chunkUtterances';
import type { Utterance } from '../intake/types';

const U: Utterance[] = Array.from({ length: 10 }, (_, i) => ({
  index: i, speaker: 'A', text: `u${i}`, startSec: i, endSec: i + 1,
}));

describe('chunkUtterances', () => {
  it('produces overlapping windows that cover every utterance', () => {
    const chunks = chunkUtterances(U, 4, 1); // size 4, overlap 1 -> step 3
    expect(chunks.map(c => c.map(u => u.index))).toEqual([
      [0, 1, 2, 3],
      [3, 4, 5, 6],
      [6, 7, 8, 9],
    ]);
  });

  it('returns a single chunk when input is shorter than the window', () => {
    const chunks = chunkUtterances(U.slice(0, 3), 4, 1);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].map(u => u.index)).toEqual([0, 1, 2]);
  });

  it('returns no chunks for empty input', () => {
    expect(chunkUtterances([], 4, 1)).toEqual([]);
  });

  it('throws when overlap is not smaller than chunkSize', () => {
    expect(() => chunkUtterances(U, 2, 2)).toThrow(/overlap/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- chunkUtterances`
Expected: FAIL — `chunkUtterances` not defined.

- [ ] **Step 3: Implement chunkUtterances**

Create `src/extraction/chunkUtterances.ts`:
```ts
import type { Utterance } from '../intake/types';

// Splits utterances into overlapping windows so cross-boundary context (a
// concept introduced near the end of one chunk and diverged at the start of the
// next) survives. Consecutive chunks share `overlap` trailing utterances.
export function chunkUtterances(
  utterances: Utterance[],
  chunkSize: number,
  overlap: number,
): Utterance[][] {
  if (chunkSize <= overlap) {
    throw new Error('chunkSize must be greater than overlap');
  }
  if (utterances.length === 0) return [];

  const step = chunkSize - overlap;
  const chunks: Utterance[][] = [];
  for (let start = 0; start < utterances.length; start += step) {
    chunks.push(utterances.slice(start, start + chunkSize));
    if (start + chunkSize >= utterances.length) break;
  }
  return chunks;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- chunkUtterances`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/chunkUtterances.ts src/extraction/chunkUtterances.test.ts
git commit -m "feat: chunkUtterances overlapping windows"
```

---

### Task 4: `validateTokens` (evidence-mandatory)

**Files:**
- Create: `src/extraction/validateTokens.ts`
- Test: `src/extraction/validateTokens.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/validateTokens.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { validateTokens } from './validateTokens';
import type { StreamToken } from '../sources/types';

const ev = (idx: number[]) => ({ sourceIndices: idx, quote: 'said something' });

describe('validateTokens', () => {
  it('keeps a pulse token with evidence', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([t]);
  });

  it('drops a token with no evidence', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0 };
    expect(validateTokens([t])).toEqual([]);
  });

  it('drops a token whose quote is empty/whitespace', () => {
    const t: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0, evidence: { sourceIndices: [0], quote: '  ' } };
    expect(validateTokens([t])).toEqual([]);
  });

  it('drops a fracture-action token citing fewer than 2 utterances', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([]);
  });

  it('keeps a fracture-action token citing 2+ utterances', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 0, evidence: ev([0, 1]) };
    expect(validateTokens([t])).toEqual([t]);
  });

  it('keeps a fracture use token citing a single utterance', () => {
    const t: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'use', startSec: 0, evidence: ev([0]) };
    expect(validateTokens([t])).toEqual([t]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- validateTokens`
Expected: FAIL — `validateTokens` not defined.

- [ ] **Step 3: Implement validateTokens**

Create `src/extraction/validateTokens.ts`:
```ts
import type { StreamToken } from '../sources/types';

// Enforces the evidence contract on provider output, dropping anything that
// fails it (kills hallucinated / uncited flags):
//  - every token must cite >= 1 source utterance and a non-empty quote;
//  - a 'fracture'-action fracture token must cite >= 2 utterances (the two
//    divergent uses that constitute the fracture).
export function validateTokens(tokens: StreamToken[]): StreamToken[] {
  return tokens.filter(t => {
    const ev = t.evidence;
    if (!ev || ev.sourceIndices.length < 1 || ev.quote.trim() === '') return false;
    if (t.kind === 'fracture' && t.action === 'fracture' && ev.sourceIndices.length < 2) {
      return false;
    }
    return true;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- validateTokens`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/validateTokens.ts src/extraction/validateTokens.test.ts
git commit -m "feat: validateTokens evidence-mandatory filter"
```

---

### Task 5: `dedupeTokens` (cross-chunk dedupe)

**Files:**
- Create: `src/extraction/dedupeTokens.ts`
- Test: `src/extraction/dedupeTokens.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/dedupeTokens.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { dedupeTokens } from './dedupeTokens';
import type { StreamToken } from '../sources/types';

const ev = (idx: number[]) => ({ sourceIndices: idx, quote: 'q' });

describe('dedupeTokens', () => {
  it('collapses identical pulse tokens (same topic + startSec)', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    const b: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    expect(dedupeTokens([a, b])).toEqual([a]);
  });

  it('keeps pulse tokens that differ by startSec', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 5, evidence: ev([2]) };
    const b: StreamToken = { kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 8, evidence: ev([3]) };
    expect(dedupeTokens([a, b])).toHaveLength(2);
  });

  it('collapses identical fracture tokens (same concept + action + indices)', () => {
    const a: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: ev([0, 1]) };
    const b: StreamToken = { kind: 'fracture', concept: 'Velocity', action: 'fracture', startSec: 4, evidence: ev([0, 1]) };
    expect(dedupeTokens([a, b])).toHaveLength(1);
  });

  it('sorts the survivors by startSec', () => {
    const a: StreamToken = { kind: 'pulse', topic: 'B', weight: 1, startSec: 9, evidence: ev([1]) };
    const b: StreamToken = { kind: 'pulse', topic: 'A', weight: 1, startSec: 2, evidence: ev([0]) };
    expect(dedupeTokens([a, b]).map(t => t.startSec)).toEqual([2, 9]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- dedupeTokens`
Expected: FAIL — `dedupeTokens` not defined.

- [ ] **Step 3: Implement dedupeTokens**

Create `src/extraction/dedupeTokens.ts`:
```ts
import type { StreamToken } from '../sources/types';

// Overlapping chunks re-emit tokens for the utterances they share. A logical
// token is keyed by its content + position so the duplicates collapse to one.
function keyOf(t: StreamToken): string {
  if (t.kind === 'pulse') return `pulse|${t.topic}|${t.startSec}`;
  if (t.kind === 'fracture') {
    return `fracture|${t.concept}|${t.action}|${t.evidence?.sourceIndices.join(',') ?? ''}`;
  }
  return `river|${t.speaker}|${t.startSec}`;
}

// Keeps the first occurrence of each logical token, then sorts by startSec.
export function dedupeTokens(tokens: StreamToken[]): StreamToken[] {
  const seen = new Set<string>();
  const out: StreamToken[] = [];
  for (const t of tokens) {
    const k = keyOf(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.sort((a, b) => a.startSec - b.startSec);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- dedupeTokens`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/dedupeTokens.ts src/extraction/dedupeTokens.test.ts
git commit -m "feat: dedupeTokens cross-chunk dedupe"
```

---

### Task 6: `contextFromTokens` (Topic[] + Concept[] builders)

**Files:**
- Create: `src/extraction/contextFromTokens.ts`
- Test: `src/extraction/contextFromTokens.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/contextFromTokens.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { topicsFromTokens, conceptsFromTokens } from './contextFromTokens';
import type { PulseToken, FractureToken } from '../sources/types';

const pulse = (topic: string, startSec: number): PulseToken => ({
  kind: 'pulse', topic, weight: 1, startSec, evidence: { sourceIndices: [0], quote: 'q' },
});
const fracture = (concept: string): FractureToken => ({
  kind: 'fracture', concept, action: 'use', startSec: 0, evidence: { sourceIndices: [0], quote: 'q' },
});

describe('topicsFromTokens', () => {
  it('builds one topic per distinct token topic, label verbatim, in first-appearance order', () => {
    const topics = topicsFromTokens([pulse('Roadmap', 0), pulse('Budget', 1), pulse('Roadmap', 2)]);
    expect(topics.map(t => t.label)).toEqual(['Roadmap', 'Budget']);
    expect(topics[0].id).toBe('Roadmap');
    expect(topics[0].color).toBeTruthy();
  });

  it('truncates shortLabel past 12 chars', () => {
    const topics = topicsFromTokens([pulse('Infrastructure', 0)]);
    expect(topics[0].shortLabel).toBe('Infrastruc..');
  });
});

describe('conceptsFromTokens', () => {
  it('builds one concept per distinct token concept, on the 700x420 grid, unified', () => {
    const concepts = conceptsFromTokens([fracture('Velocity'), fracture('Budget'), fracture('Velocity')]);
    expect(concepts.map(c => c.label)).toEqual(['Velocity', 'Budget']);
    expect(concepts[0]).toMatchObject({ id: 'Velocity', x: 150, y: 100, state: 'unified', mentions: 0 });
    expect(concepts[1].x).toBe(350);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- contextFromTokens`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement contextFromTokens**

Create `src/extraction/contextFromTokens.ts`:
```ts
import type { Topic, Concept } from '../store/types';
import type { PulseToken, FractureToken } from '../sources/types';
import { pulsePalette } from '../viz/palettes';
import { shortLabel } from './tokenize';

const COLS = 3;

function distinctInOrder<T>(items: T[], keyFn: (t: T) => string): string[] {
  const out: string[] = [];
  for (const item of items) {
    const k = keyFn(item);
    if (!out.includes(k)) out.push(k);
  }
  return out;
}

// Builds the Topic[] the Pulse engine needs. Labels are taken verbatim from the
// tokens so every PulseToken.topic matches a Topic.label (engine key contract).
export function topicsFromTokens(pulse: PulseToken[]): Topic[] {
  const labels = distinctInOrder(pulse, t => t.topic);
  return labels.map((label, i) => ({
    id: label,
    label,
    shortLabel: shortLabel(label),
    color: pulsePalette.topics[i % pulsePalette.topics.length],
  }));
}

// Builds the Concept[] the Fracture engine needs (it no-ops on unregistered
// concepts). Labels verbatim so every FractureToken.concept matches a
// Concept.label; positions mirror the scenario 3-column 700x420 grid.
export function conceptsFromTokens(fracture: FractureToken[]): Concept[] {
  const labels = distinctInOrder(fracture, t => t.concept);
  return labels.map((label, i) => ({
    id: label,
    label,
    x: 150 + (i % COLS) * 200,
    y: 100 + Math.floor(i / COLS) * 150,
    state: 'unified',
    fragments: [],
    bridges: [],
    mentions: 0,
  }));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- contextFromTokens`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/contextFromTokens.ts src/extraction/contextFromTokens.test.ts
git commit -m "feat: build Topic/Concept context lists from provider tokens"
```

---

### Task 7: `MockProvider` + `extractWithProvider` orchestrator + barrel

**Files:**
- Create: `src/extraction/MockProvider.ts`
- Create: `src/extraction/extractWithProvider.ts`
- Modify: `src/extraction/index.ts`
- Test: `src/extraction/MockProvider.test.ts`
- Test: `src/extraction/extractWithProvider.test.ts`

- [ ] **Step 1: Write the failing MockProvider test**

Create `src/extraction/MockProvider.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { MockProvider } from './MockProvider';
import type { Utterance } from '../intake/types';

const chunk: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity matters', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity differs', startSec: 2, endSec: 4 },
];

describe('MockProvider', () => {
  it('emits a pulse token per utterance with evidence', async () => {
    const tokens = await new MockProvider().extract(chunk, ['pulse']);
    const pulse = tokens.filter(t => t.kind === 'pulse');
    expect(pulse).toHaveLength(2);
    expect(pulse[0].evidence?.sourceIndices).toEqual([0]);
  });

  it('emits a use then a cross-speaker fracture for a shared concept', async () => {
    const tokens = await new MockProvider().extract(chunk, ['fracture']);
    const frac = tokens.filter(t => t.kind === 'fracture');
    expect(frac.map(t => (t as { action: string }).action)).toEqual(['use', 'fracture']);
    const fracture = frac.find(t => (t as { action: string }).action === 'fracture');
    expect((fracture as { evidence?: { sourceIndices: number[] } }).evidence?.sourceIndices).toEqual([0, 1]);
  });

  it('only emits the kinds it is asked for', async () => {
    const tokens = await new MockProvider().extract(chunk, ['pulse']);
    expect(tokens.every(t => t.kind === 'pulse')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- MockProvider`
Expected: FAIL — `MockProvider` not defined.

- [ ] **Step 3: Implement MockProvider**

Create `src/extraction/MockProvider.ts`:
```ts
import type { ExtractionProvider, ProviderKind } from './provider';
import type { Utterance } from '../intake/types';
import type { StreamToken } from '../sources/types';
import { cap, contentWords } from './tokenize';

// Deterministic, offline stand-in for a real LLM provider. For each utterance it
// emits a pulse token (topic = capitalized first content word); for fracture it
// emits a 'use' on a concept's first mention and a 'fracture' when a later
// utterance by a different speaker reuses that concept. Used for tests and as
// the interface reference. The real Claude/Azure/Bedrock provider lands in the
// next plan.
export class MockProvider implements ExtractionProvider {
  async extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]> {
    const tokens: StreamToken[] = [];
    const firstByConcept = new Map<string, { speaker: string; index: number }>();

    for (const u of chunk) {
      const words = contentWords(u.text);
      if (words.length === 0) continue;
      const concept = cap(words[0]);
      const startSec = u.startSec ?? 0;
      const evidence = { sourceIndices: [u.index], quote: u.text };

      if (kinds.includes('pulse')) {
        tokens.push({ kind: 'pulse', topic: concept, weight: 1, startSec, evidence });
      }

      if (kinds.includes('fracture')) {
        const prev = firstByConcept.get(concept);
        if (prev === undefined) {
          firstByConcept.set(concept, { speaker: u.speaker, index: u.index });
          tokens.push({ kind: 'fracture', concept, action: 'use', speaker: u.speaker, startSec, evidence });
        } else if (prev.speaker !== u.speaker) {
          tokens.push({
            kind: 'fracture',
            concept,
            action: 'fracture',
            fragments: [prev.speaker, u.speaker],
            speaker: u.speaker,
            startSec,
            evidence: { sourceIndices: [prev.index, u.index], quote: u.text },
          });
        }
      }
    }

    return tokens;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- MockProvider`
Expected: PASS, 3 tests.

- [ ] **Step 5: Write the failing orchestrator test**

Create `src/extraction/extractWithProvider.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { extractWithProvider } from './extractWithProvider';
import type { ExtractionProvider, ProviderKind } from './provider';
import type { Utterance } from '../intake/types';
import type { StreamToken } from '../sources/types';
import type { ParsedTranscript } from '../intake/types';

// 50 alternating-speaker utterances -> spans two overlapping chunks (size 40,
// overlap 8), so the 8 shared utterances exercise cross-chunk dedupe.
const utterances: Utterance[] = Array.from({ length: 50 }, (_, i) => ({
  index: i,
  speaker: i % 2 === 0 ? 'A' : 'B',
  text: `word${i} more text`,
  startSec: i,
  endSec: i + 1,
}));
const parsed: ParsedTranscript = { hasRealTiming: true, speakers: ['A', 'B'], utterances };

// Emits one valid pulse per utterance (unique topic per index) plus one
// always-invalid uncited pulse per chunk.
class StubProvider implements ExtractionProvider {
  async extract(chunk: Utterance[], _kinds: ProviderKind[]): Promise<StreamToken[]> {
    const out: StreamToken[] = chunk.map(u => ({
      kind: 'pulse',
      topic: `Topic${u.index}`,
      weight: 1,
      startSec: u.startSec ?? 0,
      evidence: { sourceIndices: [u.index], quote: u.text },
    }));
    out.push({ kind: 'pulse', topic: 'Uncited', weight: 1, startSec: 0 }); // dropped by validation
    return out;
  }
}

describe('extractWithProvider', () => {
  it('validates (drops uncited) and dedupes across chunk overlap', async () => {
    const { tokens } = await extractWithProvider(parsed, new StubProvider());
    const pulse = tokens.filter(t => t.kind === 'pulse');
    // 50 distinct utterances -> 50 pulse tokens (8 overlap dups collapsed,
    // 'Uncited' dropped), not 58.
    expect(pulse).toHaveLength(50);
    expect(pulse.some(t => (t as { topic: string }).topic === 'Uncited')).toBe(false);
  });

  it('holds the engine key contracts (river speaker in ids, pulse topic in labels)', async () => {
    const { context, tokens } = await extractWithProvider(parsed, new StubProvider());
    const ids = new Set(context.participants.map(p => p.id));
    tokens.filter(t => t.kind === 'river').forEach(t => {
      expect(ids.has((t as { speaker: string }).speaker)).toBe(true);
    });
    const labels = new Set(context.topics.map(t => t.label));
    tokens.filter(t => t.kind === 'pulse').forEach(t => {
      expect(labels.has((t as { topic: string }).topic)).toBe(true);
    });
  });

  it('returns tokens sorted by startSec and sets sessionDurationSec + metaphor', async () => {
    const { context, tokens } = await extractWithProvider(parsed, new StubProvider());
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(context.sessionDurationSec).toBe(50);
    expect(context.scenarioMetaphor).toBe('combined');
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test -- extractWithProvider`
Expected: FAIL — `extractWithProvider` not defined.

- [ ] **Step 7: Implement extractWithProvider**

Create `src/extraction/extractWithProvider.ts`:
```ts
import type { ParsedTranscript } from '../intake/types';
import type { SourceContext, StreamToken, PulseToken, FractureToken } from '../sources/types';
import type { ExtractionResult } from './types';
import type { ExtractionProvider } from './provider';
import { extractRiver } from './extractRiver';
import { chunkUtterances } from './chunkUtterances';
import { validateTokens } from './validateTokens';
import { dedupeTokens } from './dedupeTokens';
import { topicsFromTokens, conceptsFromTokens } from './contextFromTokens';

const CHUNK_SIZE = 40;
const OVERLAP = 8;

// Async, LLM-backed counterpart of HeuristicExtractor: River stays heuristic
// (full quality), Pulse + Fracture come from the provider over overlapping
// chunks, validated (evidence mandatory) and deduped across overlaps. Produces
// the same ExtractionResult shape the offline path returns.
export async function extractWithProvider(
  parsed: ParsedTranscript,
  provider: ExtractionProvider,
): Promise<ExtractionResult> {
  const { participants, tokens: river } = extractRiver(parsed.utterances);

  const chunks = chunkUtterances(parsed.utterances, CHUNK_SIZE, OVERLAP);
  const perChunk = await Promise.all(
    chunks.map(c => provider.extract(c, ['pulse', 'fracture'])),
  );
  const llm = dedupeTokens(validateTokens(perChunk.flat()));

  const pulse = llm.filter((t): t is PulseToken => t.kind === 'pulse');
  const fracture = llm.filter((t): t is FractureToken => t.kind === 'fracture');

  const topics = topicsFromTokens(pulse);
  const concepts = conceptsFromTokens(fracture);

  const tokens: StreamToken[] = [...river, ...pulse, ...fracture].sort(
    (a, b) => a.startSec - b.startSec,
  );

  const sessionDurationSec = parsed.utterances.reduce(
    (max, u) => Math.max(max, u.endSec ?? u.startSec ?? 0),
    0,
  );

  const context: SourceContext = {
    participants,
    topics,
    concepts,
    sessionDurationSec,
    scenarioMetaphor: 'combined',
  };

  return { context, tokens };
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test -- extractWithProvider`
Expected: PASS, 3 tests.

- [ ] **Step 9: Export the new symbols from the barrel**

Replace `src/extraction/index.ts` with:
```ts
export type { ExtractionResult, TranscriptExtractor } from './types';
export type { ExtractionProvider, ProviderKind } from './provider';
export { HeuristicExtractor } from './HeuristicExtractor';
export { extractWithProvider } from './extractWithProvider';
export { MockProvider } from './MockProvider';
export { chunkUtterances } from './chunkUtterances';
export { validateTokens } from './validateTokens';
export { dedupeTokens } from './dedupeTokens';
export { topicsFromTokens, conceptsFromTokens } from './contextFromTokens';
export { extractRiver } from './extractRiver';
export { extractTopics } from './extractTopics';
export { extractConcepts } from './extractConcepts';
export { contentWords, cap, shortLabel } from './tokenize';
```

- [ ] **Step 10: Run full suite + typecheck**

Run: `npm test`
Expected: PASS — all suites green (intake + extraction + sources).
Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 11: Commit**

```bash
git add src/extraction/MockProvider.ts src/extraction/MockProvider.test.ts src/extraction/extractWithProvider.ts src/extraction/extractWithProvider.test.ts src/extraction/index.ts
git commit -m "feat: extractWithProvider orchestrator + MockProvider + barrel exports"
```

---

## Self-Review Notes

- **Spec coverage:** Implements the provider interface, chunking with overlap, mandatory evidence validation (drop uncited; fracture needs ≥2 indices), cross-chunk dedupe, and the async orchestrator that keeps River heuristic while routing Pulse + Fracture through the provider — all from the spec's LLM-extraction section. The token→context builders satisfy the three engine key-matching contracts (asserted in the orchestrator test). Deferred to the next plan: the real Claude/Azure/Bedrock/local provider, the serverless endpoint, env-based provider selection, and the client `BackendExtractor` that POSTs to it and falls back to `HeuristicExtractor` when no backend is configured. The Trust UI (overview, evidence drawer, degraded badge, speaker review) remains the final plan.
- **Placeholder scan:** No TBD/TODO; every code step is concrete.
- **Type consistency:** `ExtractionProvider`/`ProviderKind` (Task 2) are consumed by `MockProvider` and `extractWithProvider` (Task 7); `chunkUtterances`/`validateTokens`/`dedupeTokens`/`topicsFromTokens`/`conceptsFromTokens` signatures match their call sites in the orchestrator; `shortLabel` (Task 1) is used by `contextFromTokens` (Task 6); the orchestrator returns `ExtractionResult` (same shape as `HeuristicExtractor`), so a future `BackendExtractor` is a drop-in for `loadFile`.
- **Note on engine non-degraded path:** LLM/provider tokens deliberately omit `degraded` (high quality), unlike the heuristic Pulse/Fracture — this is correct per the spec's tiering.

## Next Plans (roadmap)

5. **Claude provider + serverless endpoint + client wiring** — real `ExtractionProvider` implementations (Claude via the Anthropic SDK with structured/tool output, plus Azure/Bedrock/local), a thin serverless `POST /api/extract` handler (chunk → provider → validate → dedupe → respond), env-based provider selection, and a client `BackendExtractor` (TranscriptExtractor) that calls the endpoint and falls back to `HeuristicExtractor` when the backend is absent — wired into `buildFileResult`/`loadFile`. (Consult the claude-api reference before writing the Claude provider.)
6. **Trust UI** — static overview view, evidence drawer (click any flag → cited transcript lines), per-flag degraded badge, speaker-review/alias UI.
