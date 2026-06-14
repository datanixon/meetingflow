# Speaker Review / Alias Implementation Plan (Plan 8)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Insert a pre-extraction review step that lets the user merge duplicate speaker labels ("John"/"John Smith"), rename the canonical, and exclude noise speakers, so River share, turn-taking, and Fracture fragments run on clean identities — on both the offline and remote paths.

**Architecture:** Split the atomic `load → extract` into `parseFile` (local parse + auto-suggested groups; review when ≥2 speakers) and `confirmExtraction(plan)` (apply the plan, then extract). Two pure `src/intake` helpers — `suggestAliases` (heuristic grouping) and `normalizeUtterances` (rename/exclude/re-index) — are shared by the offline path and the server (the normalization plan rides along in the `/api/extract` body, applied server-side). A `SpeakerReview` component occupies the viz area during review. Pure helpers are TDD'd; store/UI/server wiring is typecheck + Playwright-smoke gated.

**Tech Stack:** React 19, TypeScript, Vitest, Zustand, Tailwind v4 + `var(--shell-*)`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-06-14-speaker-review-design.md`. Depends on Plan 6 (`extractRemote`, async `buildFileResult`) and Plan 7 (`ExtractionResult.utterances`, store review of trust state).

**Key facts (verified against the repo):**
- `parseTranscript(filename, content)` returns `{ utterances: Utterance[]; speakers: string[]; hasRealTiming }`; `speakers` are distinct in first-appearance order. `Utterance = { index; speaker; text; startSec?; endSec? }`.
- `extractRiver` builds one `Participant` per distinct `Utterance.speaker`; participant `id` = the speaker string. No alias collapsing exists today.
- `HeuristicExtractor.extract(parsed)` and `extractWithProvider(parsed, provider)` both return `{ context, tokens, utterances: parsed.utterances }`.
- Current `buildFileResult(filename, content)` branches on `import.meta.env.VITE_EXTRACT_URL` (remote `extractRemote` vs offline `HeuristicExtractor`); `extractRemote(filename, content, url)` POSTs `{ filename, content }` and validates the envelope (`context` + `Array.isArray(tokens)` + `Array.isArray(utterances)`).
- Server `handleExtract(req, provider)` parses `req.content` then runs `extractWithProvider`; the response is `{ ok, result } | { ok, error }`. It imports from `../src/intake`.
- Store `loadFile(filename, content)` (async) is called only by `TranscriptPicker`. The store imports token/intake types and `buildFileResult`.

---

## File Structure

- Modify: `src/intake/types.ts` — `SpeakerGroup`, `NormalizationPlan`
- Create: `src/intake/suggestAliases.ts` (+ test) — heuristic grouping
- Create: `src/intake/normalizeUtterances.ts` (+ test) — rename / exclude / re-index
- Modify: `src/intake/index.ts` — export the two helpers + types
- Modify: `src/sources/buildFileResult.ts` (+ test) — optional `plan`
- Modify: `src/sources/extractRemote.ts` (+ test) — optional `plan` in the body
- Modify: `server/extractHandler.ts` (+ test) — optional `normalization`
- Modify: `src/store/meetingStore.ts` — review state + `parseFile`/`confirmExtraction`/`cancelReview` (replaces `loadFile`)
- Create: `src/components/shared/SpeakerReview.tsx`
- Modify: `src/components/shared/TranscriptPicker.tsx` — call `parseFile`
- Modify: `src/app/App.tsx` — render `SpeakerReview` during review

---

### Task 1: Types + `suggestAliases`

**Files:**
- Modify: `src/intake/types.ts`
- Create: `src/intake/suggestAliases.ts`
- Test: `src/intake/suggestAliases.test.ts`
- Modify: `src/intake/index.ts`

- [ ] **Step 1: Write the failing test**

Create `src/intake/suggestAliases.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { suggestAliases } from './suggestAliases';

describe('suggestAliases', () => {
  it('merges a word-boundary prefix into one group with the longest canonical', () => {
    expect(suggestAliases(['John Smith', 'John'])).toEqual([
      { canonical: 'John Smith', members: ['John Smith', 'John'] },
    ]);
  });

  it('is case-insensitive and keeps the longest label as canonical', () => {
    expect(suggestAliases(['ALICE', 'alice smith'])).toEqual([
      { canonical: 'alice smith', members: ['ALICE', 'alice smith'] },
    ]);
  });

  it('does not merge distinct people who only share a first name', () => {
    expect(suggestAliases(['Bob Lee', 'Bob Chen'])).toEqual([
      { canonical: 'Bob Lee', members: ['Bob Lee'] },
      { canonical: 'Bob Chen', members: ['Bob Chen'] },
    ]);
  });

  it('does not merge on a partial-word prefix (Jo vs John)', () => {
    expect(suggestAliases(['Jo', 'John'])).toEqual([
      { canonical: 'Jo', members: ['Jo'] },
      { canonical: 'John', members: ['John'] },
    ]);
  });

  it('returns singleton groups, in input order, when nothing matches', () => {
    expect(suggestAliases(['Alice', 'Bob', 'Carol'])).toEqual([
      { canonical: 'Alice', members: ['Alice'] },
      { canonical: 'Bob', members: ['Bob'] },
      { canonical: 'Carol', members: ['Carol'] },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- suggestAliases`
Expected: FAIL — module not defined.

- [ ] **Step 3: Add the types and implement**

In `src/intake/types.ts`, append:
```ts
// A set of raw speaker labels judged to be the same person, resolving to one
// canonical display name. Produced by suggestAliases, edited in the review UI.
export interface SpeakerGroup {
  canonical: string;
  members: string[];
}

// The user's confirmed speaker decisions, applied by normalizeUtterances before
// extraction. `canonicalOf` renames raw labels; `excluded` drops them entirely.
export interface NormalizationPlan {
  canonicalOf: Record<string, string>;
  excluded: string[];
}
```

Create `src/intake/suggestAliases.ts`:
```ts
import type { SpeakerGroup } from './types';

const norm = (s: string) => s.trim().toLowerCase();

// True when `a` is a whole-word prefix of `b` (or equal): "john" matches
// "john smith" (next char is a space) but "jo" does not match "john".
function isWordPrefix(a: string, b: string): boolean {
  if (a === b) return true;
  if (!b.startsWith(a)) return false;
  return b[a.length] === ' ';
}

// Two labels likely name the same person when one's normalized form is a
// word-boundary prefix of the other. Conservative on purpose — false merges are
// worse than misses (the user can still merge by hand in the review).
function likelySame(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  return na.length <= nb.length ? isWordPrefix(na, nb) : isWordPrefix(nb, na);
}

// Groups likely-duplicate speaker labels. Greedy, order-stable: each speaker
// joins the first existing group it matches, else starts its own. Canonical =
// the longest member (ties keep the earliest).
export function suggestAliases(speakers: string[]): SpeakerGroup[] {
  const groups: SpeakerGroup[] = [];

  for (const speaker of speakers) {
    const group = groups.find(g => g.members.some(m => likelySame(m, speaker)));
    if (group) {
      group.members.push(speaker);
      if (speaker.length > group.canonical.length) group.canonical = speaker;
    } else {
      groups.push({ canonical: speaker, members: [speaker] });
    }
  }

  return groups;
}
```

In `src/intake/index.ts`, add:
```ts
export { suggestAliases } from './suggestAliases';
export type { SpeakerGroup, NormalizationPlan } from './types';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- suggestAliases`
Expected: PASS, 5 tests.
Run: `npx tsc -b; echo EXIT:$?`
Expected: exit 0 (capture tsc's own exit, not a piped tail's).

- [ ] **Step 5: Commit**

```bash
git add src/intake/types.ts src/intake/suggestAliases.ts src/intake/suggestAliases.test.ts src/intake/index.ts
git commit -m "feat: suggestAliases — heuristic speaker-merge grouping"
```

---

### Task 2: `normalizeUtterances`

**Files:**
- Create: `src/intake/normalizeUtterances.ts`
- Test: `src/intake/normalizeUtterances.test.ts`
- Modify: `src/intake/index.ts`

- [ ] **Step 1: Write the failing test**

Create `src/intake/normalizeUtterances.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { normalizeUtterances } from './normalizeUtterances';
import type { Utterance } from './types';

const utterances: Utterance[] = [
  { index: 0, speaker: 'John', text: 'a', startSec: 0, endSec: 1 },
  { index: 1, speaker: 'Bot', text: 'recording started', startSec: 1, endSec: 2 },
  { index: 2, speaker: 'John Smith', text: 'b', startSec: 2, endSec: 3 },
  { index: 3, speaker: 'Mary', text: 'c', startSec: 3, endSec: 4 },
];

describe('normalizeUtterances', () => {
  it('renames speakers to their canonical label', () => {
    const out = normalizeUtterances(utterances, {
      canonicalOf: { John: 'John Smith', 'John Smith': 'John Smith' },
      excluded: [],
    });
    expect(out.map(u => u.speaker)).toEqual(['John Smith', 'Bot', 'John Smith', 'Mary']);
  });

  it('drops excluded speakers and re-indexes the survivors 0..n-1', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: {}, excluded: ['Bot'] });
    expect(out.map(u => u.speaker)).toEqual(['John', 'John Smith', 'Mary']);
    expect(out.map(u => u.index)).toEqual([0, 1, 2]);
  });

  it('preserves timing and text while re-indexing', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: {}, excluded: ['Bot'] });
    expect(out[1]).toEqual({ index: 1, speaker: 'John Smith', text: 'b', startSec: 2, endSec: 3 });
  });

  it('leaves a speaker unchanged when not in canonicalOf', () => {
    const out = normalizeUtterances(utterances, { canonicalOf: { John: 'John Smith' }, excluded: [] });
    expect(out.find(u => u.text === 'c')!.speaker).toBe('Mary');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- normalizeUtterances`
Expected: FAIL — module not defined.

- [ ] **Step 3: Implement**

Create `src/intake/normalizeUtterances.ts`:
```ts
import type { Utterance, NormalizationPlan } from './types';

// Applies the user's speaker decisions before extraction: drops excluded
// speakers, renames the rest to their canonical label, and re-indexes the
// survivors 0..n-1 so evidence sourceIndices and River targets stay consistent
// with the array the store keeps for the evidence drawer.
export function normalizeUtterances(utterances: Utterance[], plan: NormalizationPlan): Utterance[] {
  const excluded = new Set(plan.excluded);
  return utterances
    .filter(u => !excluded.has(u.speaker))
    .map((u, i) => ({ ...u, speaker: plan.canonicalOf[u.speaker] ?? u.speaker, index: i }));
}
```

In `src/intake/index.ts`, add:
```ts
export { normalizeUtterances } from './normalizeUtterances';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- normalizeUtterances`
Expected: PASS, 4 tests.
Run: `npx tsc -b; echo EXIT:$?`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/intake/normalizeUtterances.ts src/intake/normalizeUtterances.test.ts src/intake/index.ts
git commit -m "feat: normalizeUtterances — apply alias/exclude plan, re-index"
```

---

### Task 3: `buildFileResult` + `extractRemote` accept a plan

**Files:**
- Modify: `src/sources/buildFileResult.ts`
- Modify: `src/sources/buildFileResult.test.ts`
- Modify: `src/sources/extractRemote.ts`
- Modify: `src/sources/extractRemote.test.ts`

- [ ] **Step 1: Extend the tests (offline plan applied; remote sends it)**

In `src/sources/extractRemote.test.ts`, add a test inside the top-level `describe('extractRemote', ...)` block (the helpers `makeResult`/`mockFetch` already exist there):
```ts
  it('includes the normalization plan in the POST body when given', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const plan = { canonicalOf: { John: 'John Smith' }, excluded: ['Bot'] };
    await extractRemote('a.txt', 'x', '/api/extract', plan);
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      body: JSON.stringify({ filename: 'a.txt', content: 'x', normalization: plan }),
    }));
  });

  it('omits normalization from the body when no plan is given', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    await extractRemote('a.txt', 'x', '/api/extract');
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      body: JSON.stringify({ filename: 'a.txt', content: 'x' }),
    }));
  });
```

In `src/sources/buildFileResult.test.ts`, add a test inside the offline `describe('buildFileResult (offline heuristic — no VITE_EXTRACT_URL)', ...)` block:
```ts
  it('applies a normalization plan offline (merge + exclude) before extraction', async () => {
    const result = await buildFileResult(
      'm.txt',
      'John: velocity is the roadmap\nBot: recording started\nJohn Smith: velocity is quality',
      { canonicalOf: { John: 'John Smith', 'John Smith': 'John Smith' }, excluded: ['Bot'] },
    );
    const ids = result.context.participants.map(p => p.id);
    expect(ids).toEqual(['John Smith']);          // John merged in, Bot excluded
    expect(result.utterances.map(u => u.speaker)).toEqual(['John Smith', 'John Smith']);
    expect(result.utterances.map(u => u.index)).toEqual([0, 1]);
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- extractRemote buildFileResult`
Expected: FAIL — `extractRemote`/`buildFileResult` don't accept a 4th/3rd arg / don't apply it.

- [ ] **Step 3: Implement**

In `src/sources/extractRemote.ts`, add the import and the `plan` parameter:
```ts
import type { ExtractionResult } from '../extraction/types';
import type { NormalizationPlan } from '../intake/types';
```
Change the signature + body construction:
```ts
export async function extractRemote(
  filename: string,
  content: string,
  url: string,
  plan?: NormalizationPlan,
): Promise<ExtractionResult> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(plan ? { filename, content, normalization: plan } : { filename, content }),
  });
```
(Leave the rest of the function unchanged.)

In `src/sources/buildFileResult.ts`, add the imports and apply the plan offline:
```ts
import { parseTranscript, normalizeUtterances } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';
import type { NormalizationPlan } from '../intake/types';
import { extractRemote } from './extractRemote';
```
Change the signature and the offline branch:
```ts
export async function buildFileResult(
  filename: string,
  content: string,
  plan?: NormalizationPlan,
): Promise<ExtractionResult> {
  if (!content?.trim()) {
    throw new Error(NO_CONTENT_MSG);
  }

  const url = import.meta.env.VITE_EXTRACT_URL;
  if (url) {
    return extractRemote(filename, content, url, plan);
  }

  const parsed = parseTranscript(filename, content);
  const utterances = plan ? normalizeUtterances(parsed.utterances, plan) : parsed.utterances;
  if (utterances.length === 0) {
    throw new Error(NO_CONTENT_MSG);
  }

  const result = new HeuristicExtractor().extract({ ...parsed, utterances });
  result.context.scenarioTitle = filename;
  result.context.scenarioInsight =
    'Offline heuristic extraction — Pulse and Fracture are approximate (no LLM).';
  return result;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- extractRemote buildFileResult`
Expected: PASS (the new tests plus the existing ones).
Run: `npx tsc -b; echo EXIT:$?`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/sources/buildFileResult.ts src/sources/buildFileResult.test.ts src/sources/extractRemote.ts src/sources/extractRemote.test.ts
git commit -m "feat: buildFileResult + extractRemote carry an optional normalization plan"
```

---

### Task 4: Server applies the normalization plan

**Files:**
- Modify: `server/extractHandler.ts`
- Modify: `server/extractHandler.test.ts`

- [ ] **Step 1: Write the failing test**

In `server/extractHandler.test.ts`, add a test inside the `describe('handleExtract', ...)` block:
```ts
  it('applies the normalization plan (merge + exclude) before extracting', async () => {
    const res = await handleExtract(
      {
        filename: 'm.txt',
        content: 'John: velocity roadmap\nBot: recording started\nJohn Smith: velocity quality',
        normalization: { canonicalOf: { John: 'John Smith', 'John Smith': 'John Smith' }, excluded: ['Bot'] },
      },
      new MockProvider(),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.context.participants.map(p => p.id)).toEqual(['John Smith']);
      expect(res.result.utterances.map(u => u.speaker)).toEqual(['John Smith', 'John Smith']);
    }
  });

  it('returns an error when normalization excludes every speaker', async () => {
    const res = await handleExtract(
      { filename: 'm.txt', content: 'Bot: only the bot', normalization: { canonicalOf: {}, excluded: ['Bot'] } },
      new MockProvider(),
    );
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractHandler`
Expected: FAIL — `normalization` isn't applied (participants still include John/Bot).

- [ ] **Step 3: Implement**

In `server/extractHandler.ts`, add the import, the request field, and apply the plan:
```ts
import { parseTranscript, normalizeUtterances } from '../src/intake';
import { extractWithProvider, type ExtractionProvider, type ExtractionResult } from '../src/extraction';
import type { NormalizationPlan } from '../src/intake/types';

export interface ExtractRequest {
  filename?: string;
  content?: string;
  normalization?: NormalizationPlan;
}
```
Change the body of `handleExtract` after the content guard:
```ts
  const parsed = parseTranscript(req.filename ?? 'transcript.txt', req.content);
  const utterances = req.normalization
    ? normalizeUtterances(parsed.utterances, req.normalization)
    : parsed.utterances;
  if (utterances.length === 0) return { ok: false, error: NO_CONTENT };

  const result = await extractWithProvider({ ...parsed, utterances }, provider);
  return { ok: true, result };
```

- [ ] **Step 4: Run test + typechecks**

Run: `npm test -- extractHandler`
Expected: PASS (new tests + existing).
Run: `npm run typecheck:server; echo EXIT:$?` and `npx tsc -b; echo EXIT:$?`
Expected: both exit 0.

- [ ] **Step 5: Commit**

```bash
git add server/extractHandler.ts server/extractHandler.test.ts
git commit -m "feat: server applies the normalization plan before extraction"
```

---

### Task 5: Store — review flow (`parseFile` / `confirmExtraction` / `cancelReview`)

**Files:**
- Modify: `src/store/meetingStore.ts`

Store wiring. No unit test — verified by `npx tsc -b` and the Task 8 smoke.

- [ ] **Step 1: Imports**

In `src/store/meetingStore.ts`, add to the intake import and a `SpeakerGroup` type:
```ts
import type { Utterance, SpeakerGroup, NormalizationPlan } from '../intake/types';
import { parseTranscript, suggestAliases } from '../intake';
```
(`buildFileResult` is already imported.)

- [ ] **Step 2: Replace the `loadFile` interface entry with the review actions**

In the `MeetingStore` interface, after `completed: boolean;` (and the existing Trust-UI block), add review state:
```ts
  // Speaker review
  reviewing: boolean;
  pendingFilename: string | null;
  pendingContent: string | null;
  speakerGroups: SpeakerGroup[];
```
In the Actions block, REMOVE the line `loadFile: (filename: string, content: string) => Promise<void>;` and add:
```ts
  parseFile: (filename: string, content: string) => Promise<void>;
  confirmExtraction: (plan?: NormalizationPlan) => Promise<void>;
  cancelReview: () => void;
```

- [ ] **Step 3: Initialize the new state**

In the `create(...)` initial object, after the Trust-UI initializers (`evidenceFor: null,`), add:
```ts
    reviewing: false,
    pendingFilename: null,
    pendingContent: null,
    speakerGroups: [],
```

- [ ] **Step 4: Replace the `loadFile` action with the three review actions**

Replace the entire `loadFile: async (filename, content) => { ... },` action with:
```ts
  parseFile: async (filename, content) => {
    if (!content?.trim()) {
      throw new Error('No transcript content found — the file may be empty or contain no recognisable speaker lines.');
    }
    const parsed = parseTranscript(filename, content);
    if (parsed.utterances.length === 0) {
      throw new Error('No transcript content found — the file may be empty or contain no recognisable speaker lines.');
    }
    set({ pendingFilename: filename, pendingContent: content });

    if (parsed.speakers.length < 2) {
      await get().confirmExtraction(); // nothing to review — extract straight away
      return;
    }
    set({ reviewing: true, speakerGroups: suggestAliases(parsed.speakers) });
  },

  confirmExtraction: async (plan) => {
    const { pendingFilename, pendingContent } = get();
    if (pendingFilename === null || pendingContent === null) return;

    const result = await buildFileResult(pendingFilename, pendingContent, plan);
    const src = new FileSource(result);
    get().attachSource(src);
    set({
      activeScenario: null,
      scenarioDescription: null,
      utterances: result.utterances,
      viewMode: 'replay',
      evidenceFor: null,
      reviewing: false,
      pendingFilename: null,
      pendingContent: null,
      speakerGroups: [],
    });
  },

  cancelReview: () => set({
    reviewing: false,
    pendingFilename: null,
    pendingContent: null,
    speakerGroups: [],
  }),
```

- [ ] **Step 5: Reset review state on mode change**

In `setMode`'s reset `set({ ... })` object, add:
```ts
      reviewing: false,
      pendingFilename: null,
      pendingContent: null,
      speakerGroups: [],
```

- [ ] **Step 6: Typecheck**

Run: `npx tsc -b; echo EXIT:$?`
Expected: FAILS in `TranscriptPicker.tsx` (still calls `loadFile`). That's expected — Task 7 fixes the picker. Confirm the ONLY errors are `loadFile` references in `TranscriptPicker.tsx`; the store itself must be otherwise clean. (Do not commit yet if other errors appear — investigate them.)

- [ ] **Step 7: Commit**

```bash
git add src/store/meetingStore.ts
git commit -m "feat: store parse/review/confirm flow replacing atomic loadFile"
```

---

### Task 6: `SpeakerReview` component

**Files:**
- Create: `src/components/shared/SpeakerReview.tsx`

React/UI. No unit test — typecheck + Task 8 smoke (the plan-deriving logic mirrors the TDD'd helpers).

- [ ] **Step 1: Create the component**

Create `src/components/shared/SpeakerReview.tsx`:
```tsx
import { useState } from 'react';
import { useMeetingStore } from '../../store/meetingStore';
import type { SpeakerGroup, NormalizationPlan } from '../../intake/types';

interface EditGroup {
  id: number;
  canonical: string;
  members: string[];
  excluded: boolean;
  selected: boolean;
}

function toEditGroups(groups: SpeakerGroup[]): EditGroup[] {
  return groups.map((g, id) => ({ id, canonical: g.canonical, members: g.members, excluded: false, selected: false }));
}

function derivePlan(groups: EditGroup[]): NormalizationPlan {
  const canonicalOf: Record<string, string> = {};
  const excluded: string[] = [];
  for (const g of groups) {
    if (g.excluded) excluded.push(...g.members);
    else for (const m of g.members) canonicalOf[m] = g.canonical;
  }
  return { canonicalOf, excluded };
}

// Pre-extraction review: merge duplicate speaker labels, rename the canonical,
// and exclude noise speakers. Confirm runs extraction on the normalized speakers.
export function SpeakerReview() {
  const initial = useMeetingStore(s => s.speakerGroups);
  const confirmExtraction = useMeetingStore(s => s.confirmExtraction);
  const cancelReview = useMeetingStore(s => s.cancelReview);

  const [groups, setGroups] = useState<EditGroup[]>(() => toEditGroups(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (id: number, patch: Partial<EditGroup>) =>
    setGroups(gs => gs.map(g => (g.id === id ? { ...g, ...patch } : g)));

  const mergeSelected = () => {
    const sel = groups.filter(g => g.selected);
    if (sel.length < 2) return;
    const canonical = sel.reduce((a, b) => (b.canonical.length > a.canonical.length ? b : a)).canonical;
    const members = sel.flatMap(g => g.members);
    const merged: EditGroup = { id: sel[0].id, canonical, members, excluded: false, selected: false };
    setGroups(gs => [merged, ...gs.filter(g => !g.selected)].sort((a, b) => a.id - b.id));
  };

  const splitMember = (member: string) =>
    setGroups(gs => {
      const next = gs
        .map(g => (g.members.includes(member) ? { ...g, members: g.members.filter(m => m !== member) } : g))
        .filter(g => g.members.length > 0);
      const newId = Math.max(0, ...gs.map(g => g.id)) + 1;
      next.push({ id: newId, canonical: member, members: [member], excluded: false, selected: false });
      return next;
    });

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await confirmExtraction(derivePlan(groups));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.');
      setBusy(false);
    }
  };

  const selectedCount = groups.filter(g => g.selected).length;

  return (
    <div className="h-full overflow-y-auto rounded-lg p-6" style={{ background: 'var(--shell-surface)' }}>
      <h2 className="text-lg mb-1" style={{ fontFamily: 'var(--font-display)', color: 'var(--shell-text)' }}>
        Review speakers
      </h2>
      <p className="text-[13px] mb-4" style={{ color: 'var(--shell-muted)' }}>
        Merge duplicate labels, rename, or exclude noise speakers before analysis.
      </p>

      <div className="flex flex-col gap-2 mb-4">
        {groups.map(g => (
          <div
            key={g.id}
            className="flex items-center gap-3 rounded-md px-3 py-2"
            style={{ background: 'var(--shell-bg)', border: '1px solid var(--shell-border)', opacity: g.excluded ? 0.55 : 1 }}
          >
            <input type="checkbox" checked={g.selected} onChange={e => update(g.id, { selected: e.target.checked })} />
            <input
              value={g.canonical}
              onChange={e => update(g.id, { canonical: e.target.value })}
              disabled={g.excluded}
              className="text-[13px] font-medium bg-transparent outline-none border-b"
              style={{ color: 'var(--shell-text)', borderColor: 'var(--shell-border)' }}
            />
            <div className="flex flex-wrap gap-1 flex-1">
              {g.members.map(m => (
                <button
                  key={m}
                  onClick={() => splitMember(m)}
                  title="Split out"
                  className="text-[10px] px-1.5 py-0.5 rounded"
                  style={{ background: 'var(--shell-surface)', color: 'var(--shell-muted)' }}
                >
                  {m} {g.members.length > 1 ? '×' : ''}
                </button>
              ))}
            </div>
            <button
              onClick={() => update(g.id, { excluded: !g.excluded })}
              className="text-[11px] px-2 py-1 rounded"
              style={{ color: g.excluded ? 'var(--shell-accent)' : 'var(--shell-muted)' }}
            >
              {g.excluded ? 'excluded' : 'exclude'}
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={mergeSelected}
          disabled={selectedCount < 2}
          className="px-3 py-1.5 rounded-md text-[13px] font-medium border disabled:opacity-50"
          style={{ background: 'var(--shell-bg)', borderColor: 'var(--shell-border)', color: 'var(--shell-text)' }}
        >
          Merge selected ({selectedCount})
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={cancelReview} className="px-3 py-1.5 rounded-md text-[13px]" style={{ color: 'var(--shell-muted)' }}>
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={busy}
            className="px-4 py-1.5 rounded-md text-[13px] font-semibold disabled:opacity-60"
            style={{ background: 'var(--shell-accent)', color: '#fff' }}
          >
            {busy ? 'Analyzing…' : 'Confirm & analyze'}
          </button>
        </div>
      </div>
      {error && <p className="text-xs mt-3" style={{ color: 'var(--shell-accent)' }}>{error}</p>}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b; echo EXIT:$?`
Expected: still fails ONLY on `TranscriptPicker.tsx`'s `loadFile` (Task 7). The new component itself must typecheck.

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/SpeakerReview.tsx
git commit -m "feat: SpeakerReview — merge/rename/exclude speakers before analysis"
```

---

### Task 7: Wire `TranscriptPicker` → `parseFile` and render `SpeakerReview`

**Files:**
- Modify: `src/components/shared/TranscriptPicker.tsx`
- Modify: `src/app/App.tsx`

- [ ] **Step 1: Point the picker at `parseFile`**

In `src/components/shared/TranscriptPicker.tsx`, change the store hook and the call:
```tsx
  const parseFile = useMeetingStore(s => s.parseFile);
```
and replace `await loadFile(file.name, text);` with:
```tsx
      await parseFile(file.name, text);
```
(The `busy`/`Extracting…` state still covers the single-speaker auto-extract path, where `parseFile` awaits `confirmExtraction`. When a review opens, `parseFile` resolves quickly and the review UI takes over.)

- [ ] **Step 2: Render `SpeakerReview` in the viz area during review**

In `src/app/App.tsx`, add the import:
```tsx
import { SpeakerReview } from '../components/shared/SpeakerReview';
```
Add a store read near the other `useMeetingStore` calls:
```tsx
  const reviewing = useMeetingStore(s => s.reviewing);
```
At the very top of `renderViz()` (before the `if (!source)` block), add:
```tsx
    if (reviewing) {
      return <SpeakerReview />;
    }
```

- [ ] **Step 3: Typecheck + full suite**

Run: `npx tsc -b; echo EXIT:$?`
Expected: exit 0 (the `loadFile` references are gone).
Run: `npm test`
Expected: PASS — all suites green.

- [ ] **Step 4: Commit**

```bash
git add src/components/shared/TranscriptPicker.tsx src/app/App.tsx
git commit -m "feat: TranscriptPicker uses parseFile; App renders SpeakerReview during review"
```

---

### Task 8: Full verification + Playwright smoke

**Files:** none (verification only)

- [ ] **Step 1: Full verification**

Run: `npm test`
Expected: PASS — all suites green (intake helpers + sources + server + existing).
Run: `npx tsc -b; echo EXIT:$?` and `npm run typecheck:server; echo EXIT:$?`
Expected: both exit 0.
Run: `npm run build`
Expected: exit 0.

- [ ] **Step 2: Prepare a review fixture**

Create `public/sample-dupe-speakers.txt` with a duplicate label and a bot line:
```
Alice: Let's start with the roadmap for next quarter.
Bot: Recording started.
Alice Chen: I think velocity should mean sustainable pace.
Bob: For me velocity is shipping features faster.
Alice: But the budget caps how much we can do.
Bob: Right, and hiring drives velocity more than budget.
```

- [ ] **Step 3: Manual smoke — offline (no server, no env)**

Run `npm run dev`. File mode → load `public/sample-dupe-speakers.txt`. Expected:
- The **Review speakers** step appears (≥2 speakers), with "Alice" and "Alice Chen" auto-grouped (canonical "Alice Chen").
- Select + Merge any stragglers if needed; rename a canonical; toggle **exclude** on "Bot".
- Click **Confirm & analyze** → the three lenses render. Toggle **Overview** → the Floor share leaderboard shows the merged "Alice Chen" (not separate Alice/Alice Chen) and no "Bot". Click a flag → the evidence drawer shows the normalized speaker labels.
- Also verify a single-speaker file skips the review (load any transcript with one speaker → extraction runs immediately, no review step).
Stop the dev server.

- [ ] **Step 4: Manual smoke — remote (Plan-6 path)**

In one shell `npm run server`; in another, write `.env.local` with `VITE_EXTRACT_URL=/api/extract` (a file, not a shell env assignment) and `npm run dev`. Load the dupe-speaker file, do the same merge + exclude, Confirm. In DevTools → Network, confirm the `POST /api/extract` request body includes a `normalization` object. The overview reflects the merged/excluded speakers. Remove the `VITE_EXTRACT_URL` line and stop both servers afterward.

- [ ] **Step 5: Commit (sample fixture + any verification fixes)**

```bash
git add public/sample-dupe-speakers.txt
git commit -m "test: dupe-speaker fixture + verify speaker review end-to-end"
```

---

## Self-Review Notes

- **Spec coverage:** parse→review→confirm flow split (Tasks 5, 7) ✅; auto-suggested merges (`suggestAliases`, Task 1) ✅; review only when ≥2 speakers (Task 5 `parseFile`) ✅; merge + rename + exclude (`SpeakerReview`, Task 6) ✅; plan applied before extraction on both paths (`normalizeUtterances` in Task 3 offline + Task 4 server) ✅; normalized utterances flow to the Plan-7 evidence drawer (re-index in Task 2) ✅.
- **Testability:** the two pieces with real logic — `suggestAliases` and `normalizeUtterances` — are TDD'd; their use in `buildFileResult`/`extractRemote`/`handleExtract` is covered by extended TDD tests (offline application + remote body + server application). Store flow and the `SpeakerReview` component are typecheck + Playwright-smoke gated, matching Plans 3/6/7.
- **Additive server change:** `handleExtract` accepts an optional `normalization`; requests without it behave exactly as before. The shared `normalizeUtterances` guarantees the offline and remote paths produce identical normalized identities.
- **Re-index integrity:** `normalizeUtterances` re-indexes survivors 0..n-1, so `evidence.sourceIndices` and River `target = river-${prev.index}` (produced by extraction over the normalized array) stay consistent with the `utterances` the store keeps for the drawer.
- **Placeholder scan / type consistency:** No TBD/TODO. `SpeakerGroup`/`NormalizationPlan` (Task 1) flow into `suggestAliases` (Task 1) → store `speakerGroups` (Task 5) → `SpeakerReview` (Task 6) → `derivePlan` → `confirmExtraction(plan)` (Task 5) → `buildFileResult`/`extractRemote` (Task 3) / server (Task 4). `loadFile` is fully removed (interface + action + sole caller in Task 7).

## Next Plans (roadmap)

None — this completes the speaker-review enhancement. Possible future work (out of scope): a persisted speaker directory across files, phonetic matching ("Bob"/"Robert").
