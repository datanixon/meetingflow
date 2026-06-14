# File Source + App Wiring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the offline pipeline runnable end-to-end in the app: load a transcript file → extract → replay it through the existing visualization pipeline as a new `'file'` source mode, so all three lenses render from a real transcript.

**Architecture:** A `FileSource` (implements the existing `TokenSource` contract) replays an `ExtractionResult` on a real-time `startSec` timeline, mirroring `ScenarioSource`'s proven RAF/playback machinery. A pure `buildFileResult` glues `parseTranscript` → `HeuristicExtractor`. The store gains a `'file'` `SourceMode` and a `loadFile` action; a new `TranscriptPicker` component + a Header mode button expose it. The visualization pipeline, engines, alerts, and playback controls are untouched — they can't tell a file from a scenario.

**Tech Stack:** TypeScript, React 19, Zustand, Vitest. Builds on `src/intake` (parseTranscript) and `src/extraction` (HeuristicExtractor) from Plans 1–2.

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md` (this is Plan 3 of 5 — the "Extract then replay" + intake-UI portions).

---

## Interface facts (verified against the codebase)

- `TokenSource` (src/sources/types.ts) = `{ start, pause, resume, stop, setSpeed, onToken, onContext, onElapsed, onComplete, supportedKinds }`. `attachSource` in the store wires all callbacks and resets the engines; `play()` calls `source.start()` when `elapsedSec === 0`, else `source.resume()`.
- On `start()`, a source emits its `SourceContext` via `onContext` (store sets participants/topics/concepts + resets engines), then streams tokens via `onToken`.
- `ScenarioSource` is the reference replay implementation: accumulated-ms clock with `speed`, `requestAnimationFrame` loop, emits the next token when the clock passes its scheduled time. `ScenarioSource`/`LiveAudioSource` have no unit tests (timer/browser code); this plan follows that norm — the pure scheduling decision is extracted into `dueUntil` and tested there, and the React/store/timer layers are verified by `npm run build` + a manual smoke.
- Store `handleToken` resolves participant names by `participants.find(p => p.id === token.speaker)`; the extractor already sets `Participant.id = speaker` and `RiverToken.speaker = speaker`, so this holds.
- `SourceMode` is `'scenarios' | 'live'` in `src/store/types.ts`. Header renders a button per mode from a `MODES` array. App picks the intake component by mode and shows a title banner for `mode === 'scenarios'`.

---

## File Structure

- Create: `src/sources/fileTimeline.ts` — `dueUntil` pure scheduling helper
- Create: `src/sources/buildFileResult.ts` — `parseTranscript` → `HeuristicExtractor` glue (+ title/insight)
- Create: `src/sources/FileSource.ts` — `TokenSource` replaying an `ExtractionResult`
- Modify: `src/store/types.ts` — add `'file'` to `SourceMode`
- Modify: `src/store/meetingStore.ts` — `loadFile` action
- Create: `src/components/shared/TranscriptPicker.tsx` — file intake UI for `'file'` mode
- Modify: `src/components/layout/Header.tsx` — add the `File` mode button
- Modify: `src/app/App.tsx` — route `'file'` mode to `TranscriptPicker` + show banner
- Create: `public/sample-meeting.txt` — sample transcript for smoke testing
- Test: `src/sources/fileTimeline.test.ts`, `src/sources/buildFileResult.test.ts`

---

### Task 1: `dueUntil` scheduling helper

**Files:**
- Create: `src/sources/fileTimeline.ts`
- Test: `src/sources/fileTimeline.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/sources/fileTimeline.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { dueUntil } from './fileTimeline';

describe('dueUntil', () => {
  const startSecs = [0, 1, 1, 3]; // seconds

  it('returns fromIndex when nothing is due yet', () => {
    expect(dueUntil(startSecs, 0, -1)).toBe(0);
  });

  it('emits all tokens whose startSec*1000 <= elapsedMs', () => {
    expect(dueUntil(startSecs, 0, 0)).toBe(1);      // only the t=0 token
    expect(dueUntil(startSecs, 0, 1000)).toBe(3);   // t=0 and both t=1 tokens
    expect(dueUntil(startSecs, 0, 5000)).toBe(4);   // all
  });

  it('advances only from the given index', () => {
    expect(dueUntil(startSecs, 3, 5000)).toBe(4);
    expect(dueUntil(startSecs, 4, 5000)).toBe(4);   // already past the end
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- fileTimeline`
Expected: FAIL — `dueUntil` not defined.

- [ ] **Step 3: Implement dueUntil**

Create `src/sources/fileTimeline.ts`:
```ts
// Given each token's startSec (sorted ascending) and the current elapsed
// playback time in ms, returns the index up to which tokens are now due —
// i.e. emit ordered[fromIndex .. result-1]. Pure; the FileSource loop owns
// the clock, this owns the scheduling decision.
export function dueUntil(startSecs: number[], fromIndex: number, elapsedMs: number): number {
  let i = fromIndex;
  while (i < startSecs.length && startSecs[i] * 1000 <= elapsedMs) i++;
  return i;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- fileTimeline`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sources/fileTimeline.ts src/sources/fileTimeline.test.ts
git commit -m "feat: dueUntil timeline scheduling helper for file replay"
```

---

### Task 2: `buildFileResult` glue

**Files:**
- Create: `src/sources/buildFileResult.ts`
- Test: `src/sources/buildFileResult.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/sources/buildFileResult.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { buildFileResult } from './buildFileResult';

describe('buildFileResult', () => {
  it('parses + extracts a transcript into an ExtractionResult with the filename as title', () => {
    const result = buildFileResult(
      'standup.txt',
      'Alice: velocity means shipping the roadmap\nBob: velocity means roadmap quality',
    );
    expect(result.context.scenarioTitle).toBe('standup.txt');
    expect(result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(result.tokens.length).toBeGreaterThan(0);
    expect(result.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('throws a clear error when the transcript has no parseable content', () => {
    expect(() => buildFileResult('empty.txt', '   \n\n')).toThrow(/no transcript/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- buildFileResult`
Expected: FAIL — `buildFileResult` not defined.

- [ ] **Step 3: Implement buildFileResult**

Create `src/sources/buildFileResult.ts`:
```ts
import { parseTranscript } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';

// Glue: raw file (name + text) -> ExtractionResult ready for FileSource.
// Throws on an empty/unparseable transcript so the UI can show a clear error.
export function buildFileResult(filename: string, content: string): ExtractionResult {
  const parsed = parseTranscript(filename, content);
  if (parsed.utterances.length === 0) {
    throw new Error('No transcript content found. Check the file format.');
  }

  const result = new HeuristicExtractor().extract(parsed);
  result.context.scenarioTitle = filename;
  result.context.scenarioInsight =
    'Offline heuristic extraction — Pulse and Fracture are approximate (no LLM).';
  return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- buildFileResult`
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sources/buildFileResult.ts src/sources/buildFileResult.test.ts
git commit -m "feat: buildFileResult glue (parse + extract + title)"
```

---

### Task 3: `FileSource` (TokenSource replay)

**Files:**
- Create: `src/sources/FileSource.ts`

This mirrors `ScenarioSource`'s playback machinery but schedules emission by each token's `startSec` (via `dueUntil`) instead of a fixed interval. No unit test (timer/browser code, consistent with `ScenarioSource`/`LiveAudioSource`); verified by `npx tsc -b` here and the manual smoke in Task 7.

- [ ] **Step 1: Implement FileSource**

Create `src/sources/FileSource.ts`:
```ts
import type {
  TokenSource,
  StreamToken,
  SourceContext,
  TokenKind,
} from './types';
import type { ExtractionResult } from '../extraction/types';
import { dueUntil } from './fileTimeline';

export class FileSource implements TokenSource {
  private context: SourceContext;
  private ordered: StreamToken[];
  private startSecs: number[];
  private nextIndex = 0;
  private speed = 1;
  private playing = false;
  private playbackStartPerf = 0;
  private accumulatedMs = 0;
  private rafId: number | null = null;

  private tokenCb: ((t: StreamToken) => void) | null = null;
  private ctxCb: ((ctx: SourceContext) => void) | null = null;
  private elapsedCb: ((s: number) => void) | null = null;
  private completeCb: (() => void) | null = null;

  constructor(result: ExtractionResult) {
    this.context = result.context;
    this.ordered = [...result.tokens].sort((a, b) => a.startSec - b.startSec);
    this.startSecs = this.ordered.map(t => t.startSec);
  }

  supportedKinds(): TokenKind[] {
    const kinds = new Set<TokenKind>();
    this.ordered.forEach(t => kinds.add(t.kind));
    return Array.from(kinds);
  }

  onToken(cb: (t: StreamToken) => void) { this.tokenCb = cb; }
  onContext(cb: (ctx: SourceContext) => void) { this.ctxCb = cb; }
  onElapsed(cb: (s: number) => void) { this.elapsedCb = cb; }
  onComplete(cb: () => void) { this.completeCb = cb; }

  start() {
    this.ctxCb?.(this.context);
    this.nextIndex = 0;
    this.accumulatedMs = 0;
    this.elapsedCb?.(0);
    this.resume();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.accumulatedMs += (performance.now() - this.playbackStartPerf) * this.speed;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    if (this.playing) return;
    if (this.nextIndex >= this.ordered.length) return;
    this.playing = true;
    this.playbackStartPerf = performance.now();
    this.loop();
  }

  stop() {
    this.pause();
    this.nextIndex = 0;
    this.accumulatedMs = 0;
    this.elapsedCb?.(0);
  }

  setSpeed(mult: number) {
    if (this.playing) {
      this.accumulatedMs += (performance.now() - this.playbackStartPerf) * this.speed;
      this.playbackStartPerf = performance.now();
    }
    this.speed = mult;
  }

  private currentPlaybackMs(): number {
    if (!this.playing) return this.accumulatedMs;
    return this.accumulatedMs + (performance.now() - this.playbackStartPerf) * this.speed;
  }

  private loop = () => {
    if (!this.playing) return;
    const ms = this.currentPlaybackMs();
    this.elapsedCb?.(ms / 1000);

    const next = dueUntil(this.startSecs, this.nextIndex, ms);
    for (let i = this.nextIndex; i < next; i++) {
      this.tokenCb?.(this.ordered[i]);
    }
    this.nextIndex = next;

    if (this.nextIndex >= this.ordered.length) {
      this.playing = false;
      this.completeCb?.();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add src/sources/FileSource.ts
git commit -m "feat: FileSource replays an ExtractionResult on a startSec timeline"
```

---

### Task 4: Store — `'file'` mode + `loadFile` action

**Files:**
- Modify: `src/store/types.ts`
- Modify: `src/store/meetingStore.ts`

- [ ] **Step 1: Add `'file'` to SourceMode**

In `src/store/types.ts`, change:
```ts
export type SourceMode = 'scenarios' | 'live';
```
to:
```ts
export type SourceMode = 'scenarios' | 'live' | 'file';
```

- [ ] **Step 2: Add `loadFile` to the store interface**

In `src/store/meetingStore.ts`, in the `interface MeetingStore` Actions section, directly after the `loadScenario: (id: string) => void;` line, add:
```ts
  loadFile: (filename: string, content: string) => void;
```

- [ ] **Step 3: Add the import**

In `src/store/meetingStore.ts`, after the existing `import { ScenarioSource } from '../sources/ScenarioSource';` line, add:
```ts
import { FileSource } from '../sources/FileSource';
import { buildFileResult } from '../sources/buildFileResult';
```

- [ ] **Step 4: Implement the `loadFile` action**

In `src/store/meetingStore.ts`, directly after the `loadScenario: (id) => { ... },` action block (it ends with a `},`), add:
```ts
  loadFile: (filename, content) => {
    const result = buildFileResult(filename, content); // throws on empty; caller handles
    const src = new FileSource(result);
    get().attachSource(src);
    set({
      activeScenario: null,
      scenarioDescription: result.context.scenarioInsight ?? null,
    });
  },
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 6: Confirm existing tests still pass**

Run: `npm test`
Expected: PASS — no regressions (this change is additive; no test targets the store directly).

- [ ] **Step 7: Commit**

```bash
git add src/store/types.ts src/store/meetingStore.ts
git commit -m "feat: file source mode + loadFile store action"
```

---

### Task 5: `TranscriptPicker` component

**Files:**
- Create: `src/components/shared/TranscriptPicker.tsx`

This mirrors the existing `FilePicker` (live audio) but reads the file as text and calls `loadFile`. It accepts `.vtt/.srt/.txt/.md`, shows the loaded filename, and surfaces extraction errors.

- [ ] **Step 1: Implement TranscriptPicker**

Create `src/components/shared/TranscriptPicker.tsx`:
```tsx
import { useRef, useState } from 'react';
import { useMeetingStore } from '../../store/meetingStore';

export function TranscriptPicker() {
  const inputRef = useRef<HTMLInputElement>(null);
  const loadFile = useMeetingStore(s => s.loadFile);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      loadFile(file.name, text);
      setFilename(file.name);
    } catch (err) {
      setFilename(null);
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    } finally {
      // allow re-picking the same file
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => inputRef.current?.click()}
        className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all"
        style={{
          background: 'var(--shell-surface)',
          borderColor: 'var(--shell-border)',
          color: 'var(--shell-muted)',
        }}
      >
        {filename ? 'Change transcript' : 'Load transcript'}
      </button>
      {filename && (
        <span className="text-xs" style={{ color: 'var(--shell-muted)' }}>
          {filename}
        </span>
      )}
      {error && (
        <span className="text-xs" style={{ color: 'var(--shell-accent)' }}>
          {error}
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".vtt,.srt,.txt,.md,text/plain"
        className="hidden"
        onChange={onChange}
      />
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/TranscriptPicker.tsx
git commit -m "feat: TranscriptPicker intake component for file mode"
```

---

### Task 6: Wire `'file'` mode into Header + App

**Files:**
- Modify: `src/components/layout/Header.tsx`
- Modify: `src/app/App.tsx`

- [ ] **Step 1: Add the File mode button**

In `src/components/layout/Header.tsx`, change the `MODES` array:
```ts
const MODES: { value: SourceMode; label: string }[] = [
  { value: 'live', label: 'Live Audio' },
  { value: 'scenarios', label: 'Scenarios' },
];
```
to:
```ts
const MODES: { value: SourceMode; label: string }[] = [
  { value: 'scenarios', label: 'Scenarios' },
  { value: 'file', label: 'File' },
  { value: 'live', label: 'Live Audio' },
];
```

- [ ] **Step 2: Import TranscriptPicker in App**

In `src/app/App.tsx`, after the existing `import { FilePicker } from '../components/shared/FilePicker';` line, add:
```ts
import { TranscriptPicker } from '../components/shared/TranscriptPicker';
```

- [ ] **Step 3: Route the intake component by mode**

In `src/app/App.tsx`, find the intake row:
```tsx
        {mode === 'scenarios' ? <ScenarioSelector /> : <FilePicker />}
```
Replace it with:
```tsx
        {mode === 'scenarios' && <ScenarioSelector />}
        {mode === 'file' && <TranscriptPicker />}
        {mode === 'live' && <FilePicker />}
```

- [ ] **Step 4: Add the `'file'` placeholder text**

In `src/app/App.tsx`, find the `placeholders` record inside `renderViz`:
```tsx
      const placeholders: Record<string, string> = {
        scenarios: 'Select a scenario to start',
        live: 'Load an audio file to start',
      };
```
Replace it with:
```tsx
      const placeholders: Record<string, string> = {
        scenarios: 'Select a scenario to start',
        file: 'Load a transcript (.vtt, .srt, .txt, .md) to start',
        live: 'Load an audio file to start',
      };
```

- [ ] **Step 5: Show the title/insight banner in file mode too**

In `src/app/App.tsx`, find the banner condition:
```tsx
      {scenarioTitle && mode === 'scenarios' && (
```
Replace it with:
```tsx
      {scenarioTitle && (mode === 'scenarios' || mode === 'file') && (
```

- [ ] **Step 6: Build the whole app (typecheck + bundle)**

Run: `npm run build`
Expected: `tsc -b && vite build` both succeed, exit 0. This is the integration gate — it typechecks every wired file together.

- [ ] **Step 7: Commit**

```bash
git add src/components/layout/Header.tsx src/app/App.tsx
git commit -m "feat: wire file mode into Header and App"
```

---

### Task 7: Sample transcript + manual smoke

**Files:**
- Create: `public/sample-meeting.txt`

- [ ] **Step 1: Add a sample transcript**

Create `public/sample-meeting.txt`:
```text
Alice: Okay let's talk about the roadmap for next quarter.
Bob: For me velocity is the priority, we need to ship features faster.
Carol: I agree on the roadmap but velocity to me means sustainable pace, not burnout.
Alice: Budget is tight, so the roadmap has to fit the budget we have.
Bob: Actually, let's switch to the hiring plan, that drives velocity more than budget.
Carol: Building on Bob's point, hiring affects the roadmap timeline directly.
Alice: Right, but the budget caps how much hiring we can do this quarter.
Bob: Velocity, velocity, velocity — that's what the board cares about.
Carol: The board also cares about the budget and the roadmap being realistic.
Alice: Let's align on a roadmap that balances velocity, hiring, and budget.
```

- [ ] **Step 2: Run the dev server and smoke-test**

Run: `npm run dev`
Then in a browser at the printed URL:
1. Click the **File** mode button in the header.
2. Click **Load transcript** and choose `public/sample-meeting.txt`.
3. Press play. Confirm:
   - **River Delta** renders speaker lanes and at least one build/redirect arc (Bob/Carol referencing prior turns).
   - **Pulse** renders a streamgraph with topics like Roadmap / Velocity / Budget / Hiring.
   - **Fracture Map** shows a concept (e.g. Velocity) fracturing across Bob and Carol.
   - The title banner shows the filename and the "Offline heuristic extraction…" insight.
4. Load an empty file (create a blank `.txt`) and confirm the picker shows the "No transcript content found" error instead of crashing.

- [ ] **Step 3: Commit**

```bash
git add public/sample-meeting.txt
git commit -m "chore: sample transcript for file-mode smoke testing"
```

---

## Self-Review Notes

- **Spec coverage:** Implements the spec's "Extract then replay" (FileSource replays the extracted timeline through the existing pipeline; viz/alerts/controls reused unchanged) and the v1 intake UI (drag/browse `.vtt/.srt/.txt/.md`, error surfaced, three coexisting sources). The static **Overview** view, the **evidence drawer**, the **degraded badge**, and **speaker review** are intentionally deferred to Plan 5 (Trust UI). The LLM backend is Plan 4. The "heuristic — no LLM" caveat surfaces here as the banner insight text; the per-flag badge is Plan 5.
- **Placeholder scan:** No TBD/TODO. Every code step is concrete.
- **Type consistency:** `buildFileResult` returns `ExtractionResult` (from `src/extraction/types`, exported via the extraction barrel); `FileSource` consumes `ExtractionResult` and implements `TokenSource`; `loadFile(filename, content)` signature matches `TranscriptPicker`'s call and the store interface declaration; `dueUntil(startSecs, fromIndex, elapsedMs)` signature matches its use in `FileSource.loop`. `SourceMode` gains `'file'` and is used consistently in Header `MODES`, App routing, and placeholders.
- **Testing rationale:** The two pure units with real logic (`dueUntil`, `buildFileResult`) are TDD'd. `FileSource` (RAF/clock), the store action, and the React components are integration/timer/browser code with no existing unit-test precedent in this repo; they are gated by `npm run build` (full-project typecheck + bundle) and the Task 7 manual smoke.

## Next Plans (roadmap)

4. **LLM upgrade** — thin serverless extraction endpoint, pluggable providers (Claude/Azure/Bedrock/local), chunking + overlap dedupe, mandatory evidence validation; `HeuristicExtractor` stays as the offline fallback, selected when no backend is configured.
5. **Trust UI** — static overview view, evidence drawer (click any flag → cited transcript lines), per-flag degraded badge, speaker-review/alias UI.
