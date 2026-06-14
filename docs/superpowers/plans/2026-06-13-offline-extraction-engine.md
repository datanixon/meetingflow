# Offline Extraction Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn a parsed transcript (`ParsedTranscript` from the intake module) into an `ExtractionResult` — a `SourceContext` (participants, topics, concepts) plus an ordered `StreamToken[]` — using deterministic, offline heuristics, so all three lenses can render a real transcript with no LLM and no network.

**Architecture:** Pure functions + one aggregator class implementing a `TranscriptExtractor` interface. River uses turn-taking/cue heuristics (full quality). Pulse uses term-frequency topic clustering and Fracture uses cross-speaker term reuse (both flagged `degraded: true`). Every emitted token carries `evidence` (source utterance index + quote). No React/DOM. This is Plan 2 of 5; it produces a tested library, not yet wired into the app (FileSource + UI wiring is Plan 3).

**Tech Stack:** TypeScript, Vitest. Imports existing `src/intake` (Utterance/ParsedTranscript), `src/store/types` (Participant/Topic/Concept), `src/sources/types` (token + SourceContext types), `src/viz/palettes` (colors).

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`

---

## Critical interface constraints (verified against the engines)

The downstream streaming engines impose exact key-matching rules. The extractor MUST honor them or lenses silently render nothing:

- **River** (`StreamingInfluence.ingest`): keys by `token.speaker`. So each `RiverToken.speaker` MUST equal a `Participant.id` in the context. We set `Participant.id = speaker string`.
- **Pulse** (`StreamingTopics.computeShares`): keys by `token.topic` against `Topic.label`. So each `PulseToken.topic` MUST equal a context `Topic.label`.
- **Fracture** (`StreamingConcepts.ingest`): looks up `this.snapshots.get(token.concept)` where snapshots are keyed by `Concept.label`, and **returns early (no-op) if the concept was not pre-registered** via `setConcepts`. So each `FractureToken.concept` MUST equal a `Concept.label` that is present in `context.concepts`.
- Concept `x,y` are pixel coordinates inside a 700×420 viewBox; scenarios lay them out on a 3-column grid (`x = 150 + (i%3)*200`, `y = 100 + floor(i/3)*150`). We mirror this.

---

## File Structure

- Modify: `src/sources/types.ts` — add optional `evidence` + `degraded` to the three token interfaces
- Create: `src/extraction/tokenize.ts` — content-word tokenizer + stopword list
- Create: `src/extraction/extractRiver.ts` — participants + river tokens
- Create: `src/extraction/extractTopics.ts` — topics + pulse tokens
- Create: `src/extraction/extractConcepts.ts` — concepts + fracture tokens
- Create: `src/extraction/types.ts` — `ExtractionResult`, `TranscriptExtractor`
- Create: `src/extraction/HeuristicExtractor.ts` — aggregator implementing `TranscriptExtractor`
- Create: `src/extraction/index.ts` — barrel
- Test: one `*.test.ts` beside each new module

---

### Task 1: Token schema additions (evidence + degraded)

**Files:**
- Modify: `src/sources/types.ts`

- [ ] **Step 1: Add the shared evidence type and optional fields**

In `src/sources/types.ts`, add this interface just above the `RiverToken` interface (after the `// --- Tokens emitted on the three streams ---` comment):
```ts
export interface TokenEvidence {
  sourceIndices: number[];
  quote: string;
}
```

Then add these two optional fields to EACH of the three token interfaces (`RiverToken`, `PulseToken`, `FractureToken`), immediately before each interface's closing `}`:
```ts
  evidence?: TokenEvidence;
  degraded?: boolean;
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b`
Expected: exits 0. These are additive optional fields; nothing else needs to change. (`ScenarioSource` / `LiveAudioSource` simply won't set them.)

- [ ] **Step 3: Commit**

```bash
git add src/sources/types.ts
git commit -m "feat: add optional evidence + degraded fields to stream tokens"
```

---

### Task 2: Content-word tokenizer

**Files:**
- Create: `src/extraction/tokenize.ts`
- Test: `src/extraction/tokenize.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/tokenize.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { contentWords } from './tokenize';

describe('contentWords', () => {
  it('lowercases and keeps words of length >= 4', () => {
    expect(contentWords('We should Ship the Feature')).toEqual(['should', 'ship', 'feature']);
  });

  it('drops stopwords even when long', () => {
    expect(contentWords('that should because their')).toEqual(['should']);
  });

  it('strips punctuation and digits', () => {
    expect(contentWords('roadmap, roadmap! 2026 plan-v2')).toEqual(['roadmap', 'roadmap', 'plan']);
  });

  it('returns empty array for empty input', () => {
    expect(contentWords('')).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tokenize`
Expected: FAIL — `contentWords` not defined.

- [ ] **Step 3: Implement tokenize**

Create `src/extraction/tokenize.ts`. This exact STOPWORDS set satisfies the tests: it contains `that`, `because`, `their` (dropped by test 2) and deliberately does NOT contain `should`, `ship`, `feature`, `roadmap`, or `plan` (which must survive in tests 1 and 3). Do not add `should` to this set.
```ts
// Common words (and filler) that would otherwise dominate topic/concept extraction.
const STOPWORDS = new Set([
  'that', 'this', 'with', 'have', 'from', 'they', 'your', 'will', 'what', 'when',
  'then', 'than', 'were', 'been', 'their', 'would', 'there', 'about', 'which',
  'could', 'these', 'those', 'here', 'just', 'like', 'some', 'more', 'means',
  'very', 'also', 'into', 'over', 'only', 'well', 'them', 'because', 'really',
  'okay', 'yeah', 'going', 'want', 'need', 'think', 'know', 'right', 'sure',
  'gonna', 'kind', 'sort', 'thing', 'stuff', 'much', 'many', 'good', 'great',
]);

// Splits text into lowercased alphabetic words of length >= 4 that are not stopwords.
export function contentWords(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return matches.filter(w => w.length >= 4 && !STOPWORDS.has(w));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tokenize`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/tokenize.ts src/extraction/tokenize.test.ts
git commit -m "feat: content-word tokenizer for extraction"
```

---

### Task 3: River extractor

**Files:**
- Create: `src/extraction/extractRiver.ts`
- Test: `src/extraction/extractRiver.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/extractRiver.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { extractRiver } from './extractRiver';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'we should ship the feature', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'building on that idea', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Bob', text: 'actually no let us reconsider', startSec: 4, endSec: 6 },
  { index: 3, speaker: 'Bob', text: 'and another point here', startSec: 6, endSec: 8 },
];

describe('extractRiver', () => {
  it('builds one participant per distinct speaker, id = speaker', () => {
    const { participants } = extractRiver(U);
    expect(participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(participants[0].name).toBe('Alice');
    expect(participants[0].color).toBeTruthy();
  });

  it('classifies first utterance as new', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].type).toBe('new');
    expect(tokens[0].target).toBeUndefined();
  });

  it('classifies a cross-speaker non-cue utterance as build, targeting prev speaker', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[1].type).toBe('build');
    expect(tokens[1].target).toBe('Alice');
  });

  it('classifies a redirect cue as redirect, targeting prev speaker', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[2].type).toBe('redirect');
    expect(tokens[2].target).toBe('Bob');
  });

  it('classifies same-speaker continuation with no cue as new', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[3].type).toBe('new');
  });

  it('attaches evidence with the source index and full quote', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].evidence).toEqual({ sourceIndices: [0], quote: 'we should ship the feature' });
  });

  it('uses utterance timing and a short label', () => {
    const { tokens } = extractRiver(U);
    expect(tokens[0].startSec).toBe(0);
    expect(tokens[0].endSec).toBe(2);
    expect(tokens[0].label).toBe('we should ship the feature');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractRiver`
Expected: FAIL — `extractRiver` not defined.

- [ ] **Step 3: Implement extractRiver**

Create `src/extraction/extractRiver.ts`:
```ts
import type { Participant } from '../store/types';
import type { RiverToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { riverPalette } from '../viz/palettes';

// Cue phrases that signal a speaker is steering the conversation elsewhere.
const REDIRECT =
  /\b(actually|but wait|wait,|no |hold on|let'?s switch|moving on|different (?:topic|direction|approach)|disagree|instead|push(?:ing)? back)\b/i;

export function extractRiver(
  utterances: Utterance[],
): { participants: Participant[]; tokens: RiverToken[] } {
  const participants: Participant[] = [];
  const seen = new Set<string>();
  for (const u of utterances) {
    if (seen.has(u.speaker)) continue;
    seen.add(u.speaker);
    participants.push({
      id: u.speaker,
      name: u.speaker,
      color: riverPalette.participants[participants.length % riverPalette.participants.length],
    });
  }

  const tokens: RiverToken[] = utterances.map((u, i) => {
    const prev = i > 0 ? utterances[i - 1] : null;
    let type: RiverToken['type'] = 'new';
    let target: string | undefined;

    if (i === 0) {
      type = 'new';
    } else if (REDIRECT.test(u.text)) {
      type = 'redirect';
      target = prev!.speaker;
    } else if (prev && prev.speaker !== u.speaker) {
      type = 'build';
      target = prev.speaker;
    } else {
      type = 'new';
    }

    const startSec = u.startSec ?? 0;
    const endSec = u.endSec ?? startSec + 1;

    return {
      kind: 'river',
      speaker: u.speaker,
      type,
      target,
      label: u.text.split(/\s+/).slice(0, 6).join(' '),
      startSec,
      endSec,
      isFinal: true,
      evidence: { sourceIndices: [u.index], quote: u.text },
    };
  });

  return { participants, tokens };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- extractRiver`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/extractRiver.ts src/extraction/extractRiver.test.ts
git commit -m "feat: heuristic river (participation) extractor"
```

---

### Task 4: Topics extractor

**Files:**
- Create: `src/extraction/extractTopics.ts`
- Test: `src/extraction/extractTopics.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/extractTopics.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { extractTopics } from './extractTopics';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'A', text: 'roadmap roadmap planning', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'B', text: 'budget budget concerns', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'A', text: 'roadmap timeline', startSec: 4, endSec: 6 },
];

describe('extractTopics', () => {
  it('derives topics from repeated content words, label-cased', () => {
    const { topics } = extractTopics(U);
    const labels = topics.map(t => t.label);
    expect(labels).toContain('Roadmap');
    expect(labels).toContain('Budget');
  });

  it('emits a pulse token per utterance that mentions a topic, topic = a Topic.label', () => {
    const { topics, tokens } = extractTopics(U);
    const labels = new Set(topics.map(t => t.label));
    expect(tokens.length).toBeGreaterThan(0);
    tokens.forEach(t => expect(labels.has(t.topic)).toBe(true));
  });

  it('weights by in-utterance mention count, clamped to 1..3', () => {
    const { tokens } = extractTopics(U);
    const first = tokens.find(t => t.topic === 'Roadmap' && t.startSec === 0);
    expect(first?.weight).toBe(2); // 'roadmap' appears twice in utterance 0
  });

  it('flags every token as degraded and attaches evidence', () => {
    const { tokens } = extractTopics(U);
    tokens.forEach(t => {
      expect(t.degraded).toBe(true);
      expect(t.evidence?.sourceIndices.length).toBeGreaterThan(0);
      expect(typeof t.evidence?.quote).toBe('string');
    });
  });

  it('builds shortLabel truncated past 12 chars', () => {
    const long: Utterance[] = [
      { index: 0, speaker: 'A', text: 'infrastructure infrastructure', startSec: 0, endSec: 2 },
      { index: 1, speaker: 'B', text: 'infrastructure migration', startSec: 2, endSec: 4 },
    ];
    const { topics } = extractTopics(long);
    const infra = topics.find(t => t.label === 'Infrastructure');
    expect(infra?.shortLabel).toBe('Infrastruc..');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractTopics`
Expected: FAIL — `extractTopics` not defined.

- [ ] **Step 3: Implement extractTopics**

Create `src/extraction/extractTopics.ts`:
```ts
import type { Topic, PulseWeight } from '../store/types';
import type { PulseToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { pulsePalette } from '../viz/palettes';
import { contentWords } from './tokenize';

const MAX_TOPICS = 5;

function cap(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function shortLabel(label: string): string {
  return label.length > 12 ? label.slice(0, 10) + '..' : label;
}

export function extractTopics(
  utterances: Utterance[],
): { topics: Topic[]; tokens: PulseToken[] } {
  const freq = new Map<string, number>();
  const firstSeen = new Map<string, number>();
  utterances.forEach((u, i) => {
    contentWords(u.text).forEach(w => {
      freq.set(w, (freq.get(w) ?? 0) + 1);
      if (!firstSeen.has(w)) firstSeen.set(w, i);
    });
  });

  const topTerms = [...freq.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1] || firstSeen.get(a[0])! - firstSeen.get(b[0])!)
    .slice(0, MAX_TOPICS)
    .map(([w]) => w);

  const topics: Topic[] = topTerms.map((w, i) => ({
    id: w,
    label: cap(w),
    shortLabel: shortLabel(cap(w)),
    color: pulsePalette.topics[i % pulsePalette.topics.length],
  }));
  const termToLabel = new Map(topTerms.map(w => [w, cap(w)]));

  const tokens: PulseToken[] = [];
  utterances.forEach(u => {
    const words = contentWords(u.text);
    let best: string | null = null;
    let bestCount = 0;
    for (const term of topTerms) {
      const c = words.filter(w => w === term).length;
      if (c > bestCount) {
        bestCount = c;
        best = term;
      }
    }
    if (best && bestCount > 0) {
      const weight = Math.min(3, Math.max(1, bestCount)) as PulseWeight;
      tokens.push({
        kind: 'pulse',
        topic: termToLabel.get(best)!,
        weight,
        startSec: u.startSec ?? 0,
        evidence: { sourceIndices: [u.index], quote: u.text },
        degraded: true,
      });
    }
  });

  return { topics, tokens };
}
```

- [ ] **Step 4: Add the `PulseWeight` type alias (referenced above)**

In `src/store/types.ts`, find the `PulseEvent` interface. Directly above it, add:
```ts
export type PulseWeight = 1 | 2 | 3;
```
Then change `PulseEvent`'s `weight: 1 | 2 | 3;` to `weight: PulseWeight;` (keep behavior identical; this gives the extractor a named type to cast to). Also update `src/sources/types.ts` `PulseToken.weight: 1 | 2 | 3;` to import and use `PulseWeight` — at the top of `src/sources/types.ts` the existing import line is:
```ts
import type { Participant, Topic, Concept, TabId } from '../store/types';
```
change it to:
```ts
import type { Participant, Topic, Concept, TabId, PulseWeight } from '../store/types';
```
and change `PulseToken`'s `weight: 1 | 2 | 3;` to `weight: PulseWeight;`.

- [ ] **Step 5: Run test to verify it passes + typecheck**

Run: `npm test -- extractTopics`
Expected: PASS, 5 tests.
Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/extraction/extractTopics.ts src/extraction/extractTopics.test.ts src/store/types.ts src/sources/types.ts
git commit -m "feat: heuristic topic (pulse) extractor + PulseWeight alias"
```

---

### Task 5: Concepts extractor

**Files:**
- Create: `src/extraction/extractConcepts.ts`
- Test: `src/extraction/extractConcepts.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/extraction/extractConcepts.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { extractConcepts } from './extractConcepts';
import type { Utterance } from '../intake/types';

const U: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity means shipping fast', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity means code quality', startSec: 2, endSec: 4 },
  { index: 2, speaker: 'Alice', text: 'unrelated chatter here today', startSec: 4, endSec: 6 },
];

describe('extractConcepts', () => {
  it('finds concepts used by >= 2 distinct speakers, label-cased', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).toContain('Velocity');
  });

  it('does not flag a single-speaker term as a concept', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts.map(c => c.label)).not.toContain('Chatter');
  });

  it('lays concepts out on the 700x420 grid', () => {
    const { concepts } = extractConcepts(U);
    expect(concepts[0].x).toBe(150);
    expect(concepts[0].y).toBe(100);
    expect(concepts[0].state).toBe('unified');
  });

  it('emits a use token then a fracture token for the cross-speaker concept', () => {
    const { tokens } = extractConcepts(U);
    const velocity = tokens.filter(t => t.concept === 'Velocity');
    expect(velocity.map(t => t.action)).toEqual(['use', 'fracture']);
  });

  it('fracture token records both speakers as fragments and is degraded with evidence', () => {
    const { tokens } = extractConcepts(U);
    const frac = tokens.find(t => t.concept === 'Velocity' && t.action === 'fracture');
    expect(frac?.fragments).toEqual(['Alice', 'Bob']);
    expect(frac?.degraded).toBe(true);
    expect(frac?.evidence?.sourceIndices).toEqual([0, 1]);
  });

  it('orders tokens by startSec', () => {
    const { tokens } = extractConcepts(U);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractConcepts`
Expected: FAIL — `extractConcepts` not defined.

- [ ] **Step 3: Implement extractConcepts**

Create `src/extraction/extractConcepts.ts`:
```ts
import type { Concept } from '../store/types';
import type { FractureToken } from '../sources/types';
import type { Utterance } from '../intake/types';
import { contentWords } from './tokenize';

const MAX_CONCEPTS = 6;
const COLS = 3;

function cap(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

export function extractConcepts(
  utterances: Utterance[],
): { concepts: Concept[]; tokens: FractureToken[] } {
  const speakersOf = new Map<string, Set<string>>();
  const freq = new Map<string, number>();
  const firstSeen = new Map<string, number>();

  utterances.forEach((u, i) => {
    contentWords(u.text).forEach(w => {
      freq.set(w, (freq.get(w) ?? 0) + 1);
      if (!firstSeen.has(w)) firstSeen.set(w, i);
      if (!speakersOf.has(w)) speakersOf.set(w, new Set());
      speakersOf.get(w)!.add(u.speaker);
    });
  });

  const candidates = [...freq.keys()]
    .filter(w => (speakersOf.get(w)?.size ?? 0) >= 2 && (freq.get(w) ?? 0) >= 2)
    .sort((a, b) => firstSeen.get(a)! - firstSeen.get(b)!)
    .slice(0, MAX_CONCEPTS);

  const concepts: Concept[] = candidates.map((w, i) => ({
    id: w,
    label: cap(w),
    x: 150 + (i % COLS) * 200,
    y: 100 + Math.floor(i / COLS) * 150,
    state: 'unified',
    fragments: [],
    bridges: [],
    mentions: 0,
  }));

  const tokens: FractureToken[] = [];
  for (const w of candidates) {
    const label = cap(w);
    const mentions = utterances.filter(u => contentWords(u.text).includes(w));
    if (mentions.length === 0) continue;

    const first = mentions[0];
    tokens.push({
      kind: 'fracture',
      concept: label,
      action: 'use',
      speaker: first.speaker,
      startSec: first.startSec ?? 0,
      evidence: { sourceIndices: [first.index], quote: first.text },
      degraded: true,
    });

    const second = mentions.find(u => u.speaker !== first.speaker);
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
  }

  tokens.sort((a, b) => a.startSec - b.startSec);
  return { concepts, tokens };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- extractConcepts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/extraction/extractConcepts.ts src/extraction/extractConcepts.test.ts
git commit -m "feat: heuristic concept-divergence (fracture) extractor"
```

---

### Task 6: HeuristicExtractor aggregator + types + barrel

**Files:**
- Create: `src/extraction/types.ts`
- Create: `src/extraction/HeuristicExtractor.ts`
- Create: `src/extraction/index.ts`
- Test: `src/extraction/HeuristicExtractor.test.ts`

- [ ] **Step 1: Write the extraction interface types**

Create `src/extraction/types.ts`:
```ts
import type { SourceContext, StreamToken } from '../sources/types';
import type { ParsedTranscript } from '../intake/types';

export interface ExtractionResult {
  context: SourceContext;
  tokens: StreamToken[];
}

export interface TranscriptExtractor {
  extract(parsed: ParsedTranscript): ExtractionResult;
}
```

- [ ] **Step 2: Write the failing test**

Create `src/extraction/HeuristicExtractor.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { HeuristicExtractor } from './HeuristicExtractor';
import type { ParsedTranscript } from '../intake/types';

const parsed: ParsedTranscript = {
  hasRealTiming: true,
  speakers: ['Alice', 'Bob'],
  utterances: [
    { index: 0, speaker: 'Alice', text: 'velocity means shipping the roadmap', startSec: 0, endSec: 3 },
    { index: 1, speaker: 'Bob', text: 'velocity means roadmap quality instead', startSec: 3, endSec: 6 },
  ],
};

describe('HeuristicExtractor', () => {
  it('produces a context whose participant ids match river token speakers', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const ids = new Set(context.participants.map(p => p.id));
    tokens.filter(t => t.kind === 'river').forEach(t => {
      expect(ids.has((t as { speaker: string }).speaker)).toBe(true);
    });
  });

  it('produces fracture tokens whose concept matches a registered concept label', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const labels = new Set(context.concepts.map(c => c.label));
    const frac = tokens.filter(t => t.kind === 'fracture');
    expect(frac.length).toBeGreaterThan(0);
    frac.forEach(t => expect(labels.has((t as { concept: string }).concept)).toBe(true));
  });

  it('produces pulse tokens whose topic matches a registered topic label', () => {
    const { context, tokens } = new HeuristicExtractor().extract(parsed);
    const labels = new Set(context.topics.map(t => t.label));
    const pulse = tokens.filter(t => t.kind === 'pulse');
    pulse.forEach(t => expect(labels.has((t as { topic: string }).topic)).toBe(true));
  });

  it('returns tokens ordered by startSec', () => {
    const { tokens } = new HeuristicExtractor().extract(parsed);
    const times = tokens.map(t => t.startSec);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('sets sessionDurationSec to the last utterance end and metaphor combined', () => {
    const { context } = new HeuristicExtractor().extract(parsed);
    expect(context.sessionDurationSec).toBe(6);
    expect(context.scenarioMetaphor).toBe('combined');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- HeuristicExtractor`
Expected: FAIL — `HeuristicExtractor` not defined.

- [ ] **Step 4: Implement HeuristicExtractor**

Create `src/extraction/HeuristicExtractor.ts`:
```ts
import type { ParsedTranscript } from '../intake/types';
import type { SourceContext, StreamToken } from '../sources/types';
import type { TranscriptExtractor, ExtractionResult } from './types';
import { extractRiver } from './extractRiver';
import { extractTopics } from './extractTopics';
import { extractConcepts } from './extractConcepts';

// Fully offline extractor: River is full-quality heuristic; Pulse + Fracture
// are degraded heuristics (flagged on each token). No network, no LLM.
export class HeuristicExtractor implements TranscriptExtractor {
  extract(parsed: ParsedTranscript): ExtractionResult {
    const { participants, tokens: river } = extractRiver(parsed.utterances);
    const { topics, tokens: pulse } = extractTopics(parsed.utterances);
    const { concepts, tokens: fracture } = extractConcepts(parsed.utterances);

    const sessionDurationSec = parsed.utterances.reduce(
      (max, u) => Math.max(max, u.endSec ?? u.startSec ?? 0),
      0,
    );

    const tokens: StreamToken[] = [...river, ...pulse, ...fracture].sort(
      (a, b) => a.startSec - b.startSec,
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
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- HeuristicExtractor`
Expected: PASS, 5 tests.

- [ ] **Step 6: Write the barrel**

Create `src/extraction/index.ts`:
```ts
export type { ExtractionResult, TranscriptExtractor } from './types';
export { HeuristicExtractor } from './HeuristicExtractor';
export { extractRiver } from './extractRiver';
export { extractTopics } from './extractTopics';
export { extractConcepts } from './extractConcepts';
export { contentWords } from './tokenize';
```

- [ ] **Step 7: Run full suite + typecheck**

Run: `npm test`
Expected: PASS — all suites green (intake + extraction).
Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 8: Commit**

```bash
git add src/extraction/types.ts src/extraction/HeuristicExtractor.ts src/extraction/index.ts src/extraction/HeuristicExtractor.test.ts
git commit -m "feat: HeuristicExtractor aggregating river/pulse/fracture into ExtractionResult"
```

---

## Self-Review Notes

- **Spec coverage:** Implements the spec's "No-LLM offline fallback" and the River/Pulse/Fracture heuristic descriptions, plus the additive `evidence`/`degraded` token-schema fields. River is full-quality (no `degraded`); Pulse + Fracture set `degraded: true`. Every token carries evidence (`sourceIndices` + `quote`). The `TranscriptExtractor`/`ExtractionResult` interface is the offline counterpart of the spec's `ExtractionProvider`; the spec's async chunk-level provider + the "degraded badge" UI come in later plans (LLM upgrade = Plan 4, Trust UI = Plan 5). FileSource + app wiring (`'file'` mode, FilePicker) is Plan 3.
- **Interface-constraint coverage:** The HeuristicExtractor integration test explicitly asserts the three key-matching rules (river speaker↔participant id, pulse topic↔Topic.label, fracture concept↔registered Concept.label) that the engines require — the highest-risk failure mode.
- **Placeholder scan:** No TBD/TODO. One in-task correction note exists in Task 2 (the `should` stopword) — it is an explicit instruction to the implementer to match the test, not a placeholder; the test is the source of truth.
- **Type consistency:** `ExtractionResult`/`TranscriptExtractor` defined in Task 6 `types.ts`; `PulseWeight` added in Task 4 and used by both `PulseEvent` and `PulseToken`; extractor return shapes (`{participants, tokens}`, `{topics, tokens}`, `{concepts, tokens}`) are consumed unchanged by the aggregator.

## Next Plans (renumbered roadmap)

3. **File source + app wiring** — `FileSource` (TokenSource replaying an `ExtractionResult` by `startSec`), `'file'` SourceMode, store `loadFile` action, `TranscriptPicker` component + mode toggle. Makes the offline pipeline run end-to-end in the app.
4. **LLM upgrade** — thin serverless extraction endpoint, pluggable providers (Claude/Azure/Bedrock/local), chunking + overlap dedupe, mandatory evidence validation; `HeuristicExtractor` stays as the offline fallback.
5. **Trust UI** — static overview view, evidence drawer (click flag → quote), degraded badge, speaker-review/alias UI.
