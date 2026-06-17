# Live Transcript Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a right-rail live transcript panel that scrolls + highlights the current line during replay, across all three lenses and both intake modes, with click-to-evidence.

**Architecture:** A pure module (`src/transcript/buildTranscript.ts`) derives a uniform `TranscriptEntry[]` from store state — the merged emitted-token buffers (scenario mode) or the `utterances` array (file mode). A thin `TranscriptPanel` component selects store state, calls the builder, renders a scrollable list, autoscrolls to the current line, and calls the existing `showEvidence` on click. `App.tsx`'s right side becomes a vertical rail stacking the panel over the existing analytics. No store schema changes.

**Tech Stack:** React 19 + TypeScript, Zustand store, Vitest (node env) for the pure module, Tailwind v4 + CSS theme tokens for the component.

**Spec:** `docs/superpowers/specs/2026-06-17-live-transcript-panel-design.md`

---

## File Structure

**Create**
- `src/transcript/buildTranscript.ts` — `TranscriptEntry` type + `buildScenarioTranscript` + `buildFileTranscript` + private helpers `nameOf`, `withEvidence`. Pure, no React/store imports.
- `src/transcript/buildTranscript.test.ts` — Vitest unit tests for both builders.
- `src/components/shared/TranscriptPanel.tsx` — store-connected list component.

**Modify**
- `src/app/App.tsx` — restructure the main-row right side into a rail (transcript over analytics); render the panel only in replay with a source. Drop the `Sidebar` wrapper usage.

**Unchanged**
- Store, sources, `EvidenceDrawer`, the three viz components, D3 modules. `src/components/layout/Sidebar.tsx` is left in the tree but no longer imported (its collapse affordance is dropped — acceptable, the rail is always visible).

---

## Task 1: Pure module — types + scenario builder

**Files:**
- Create: `src/transcript/buildTranscript.ts`
- Test: `src/transcript/buildTranscript.test.ts`

- [ ] **Step 1: Write the failing tests (scenario)**

Create `src/transcript/buildTranscript.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildScenarioTranscript } from './buildTranscript';
import type { RiverToken, PulseToken, FractureToken, StreamToken } from '../sources/types';
import type { Participant } from '../store/types';

const people: Participant[] = [
  { id: 'A', name: 'Alex', color: '#111' },
  { id: 'B', name: 'Blake', color: '#222' },
];

const river = (over: Partial<RiverToken>): RiverToken => ({
  kind: 'river', speaker: 'A', type: 'new', startSec: 0, endSec: 8, isFinal: true, ...over,
});

describe('buildScenarioTranscript', () => {
  it('maps river tokens to entries with speaker, text, and type tag', () => {
    const tokens: StreamToken[] = [
      river({ id: 'r1', speaker: 'A', type: 'new', label: 'Opens', startSec: 60 }),
      river({ id: 'r2', speaker: 'B', type: 'build', target: 'r1', label: 'Adds', startSec: 120 }),
      river({ speaker: 'A', type: 'redirect', label: 'Back', startSec: 180 }),
    ];
    const out = buildScenarioTranscript(tokens, people);
    expect(out.map(e => e.text)).toEqual(['Opens', 'Adds', 'Back']);
    expect(out[0]).toMatchObject({ speaker: 'Alex', tag: 'new', timeSec: 60 });
    expect(out[1]).toMatchObject({ speaker: 'Blake', tag: 'build→Alex' });
    expect(out[2].tag).toBe('redirect');
  });

  it('sorts entries by startSec', () => {
    const tokens: StreamToken[] = [
      river({ label: 'second', startSec: 120 }),
      river({ label: 'first', startSec: 30 }),
    ];
    expect(buildScenarioTranscript(tokens, people).map(e => e.text)).toEqual(['first', 'second']);
  });

  it('maps pulse and fracture tokens', () => {
    const pulse: PulseToken = { kind: 'pulse', topic: 'Budget', weight: 2, startSec: 10 };
    const frac: FractureToken = { kind: 'fracture', concept: 'scope', action: 'fracture', meaning: 'two meanings', speaker: 'B', startSec: 20 };
    const out = buildScenarioTranscript([pulse, frac], people);
    expect(out[0]).toMatchObject({ text: 'Budget', tag: 'w2', speaker: undefined });
    expect(out[1]).toMatchObject({ text: 'two meanings', tag: 'fracture', speaker: 'Blake' });
  });

  it('attaches synthetic evidence so the drawer is never blank', () => {
    const out = buildScenarioTranscript([river({ label: 'Opens', startSec: 0 })], people);
    expect(out[0].token.evidence).toEqual({ sourceIndices: [], quote: 'Opens' });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/transcript/buildTranscript.test.ts`
Expected: FAIL — `buildScenarioTranscript` is not exported / module not found.

- [ ] **Step 3: Write the minimal implementation**

Create `src/transcript/buildTranscript.ts`:

```ts
import type { StreamToken, RiverToken } from '../sources/types';
import type { Participant } from '../store/types';

export interface TranscriptEntry {
  key: string;           // stable React key
  timeSec?: number;      // MM:SS stamp; undefined when the source has no timing
  speaker?: string;      // resolved display name (undefined for topic-only pulse)
  text: string;          // utterance text OR humanized token label
  tag?: string;          // e.g. "new", "build→Alex", "redirect", "fracture", "w2"
  token?: StreamToken;   // token to pass to showEvidence on click (undefined = not clickable)
  cited?: boolean;       // file mode: cited by the current token (drives highlight)
}

function nameOf(participants: Participant[]) {
  const m = new Map(participants.map(p => [p.id, p.name]));
  return (id?: string): string | undefined => (id ? m.get(id) ?? id : undefined);
}

// Scenario tokens carry no `evidence`; give every entry's token a synthetic one
// so the existing EvidenceDrawer (which reads evidenceFor.evidence) is never blank.
function withEvidence(token: StreamToken, quote: string): StreamToken {
  if (token.evidence) return token;
  return { ...token, evidence: { sourceIndices: [], quote } } as StreamToken;
}

export function buildScenarioTranscript(
  tokens: StreamToken[],
  participants: Participant[],
): TranscriptEntry[] {
  const name = nameOf(participants);
  const riverById = new Map<string, RiverToken>();
  tokens.forEach(t => { if (t.kind === 'river' && t.id) riverById.set(t.id, t); });

  const sorted = [...tokens].sort((a, b) => a.startSec - b.startSec);

  return sorted.map((token, i) => {
    let speaker: string | undefined;
    let text = '';
    let tag: string | undefined;

    if (token.kind === 'river') {
      speaker = name(token.speaker);
      text = token.label ?? '';
      if (token.type === 'new') tag = 'new';
      else if (token.type === 'redirect') tag = 'redirect';
      else {
        const tgt = token.target ? riverById.get(token.target) : undefined;
        tag = `build→${name(tgt?.speaker) ?? '?'}`;
      }
    } else if (token.kind === 'pulse') {
      text = token.marker ? `${token.topic} (${token.marker})` : token.topic;
      tag = `w${token.weight}`;
    } else {
      speaker = name(token.speaker);
      text = token.meaning ?? token.concept;
      tag = token.action;
    }

    return {
      key: `scn-${i}`,
      timeSec: token.startSec,
      speaker,
      text,
      tag,
      token: withEvidence(token, text),
    };
  });
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/transcript/buildTranscript.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/transcript/buildTranscript.ts src/transcript/buildTranscript.test.ts
git commit -m "feat: scenario transcript builder for the live transcript panel"
```

---

## Task 2: Pure module — file builder

**Files:**
- Modify: `src/transcript/buildTranscript.ts`
- Test: `src/transcript/buildTranscript.test.ts`

- [ ] **Step 1: Add the failing tests (file mode)**

Append to `src/transcript/buildTranscript.test.ts` (add the import at the top alongside the existing one):

```ts
import { buildFileTranscript } from './buildTranscript';
import type { Utterance } from '../intake/types';

const utt = (index: number, text: string, over: Partial<Utterance> = {}): Utterance =>
  ({ index, speaker: 'Alex', text, ...over });

describe('buildFileTranscript', () => {
  it('maps utterances and resolves the citing token + current highlight', () => {
    const utterances: Utterance[] = [
      utt(0, 'hello', { startSec: 5 }),
      utt(1, 'world', { startSec: 6 }),
      utt(2, 'again', { startSec: 7 }),
    ];
    const tok: StreamToken = river({ id: 'r1', startSec: 6, evidence: { sourceIndices: [1], quote: 'world' } });
    const out = buildFileTranscript(utterances, [tok], tok);
    expect(out).toHaveLength(3);
    expect(out[1]).toMatchObject({ text: 'world', speaker: 'Alex', timeSec: 6, cited: true });
    expect(out[1].token).toBe(tok);
    expect(out[0].token).toBeUndefined();
    expect(out[0].cited).toBe(false);
  });

  it('marks nothing cited when there is no current token', () => {
    const out = buildFileTranscript([utt(0, 'a', { startSec: 1 })], [], null);
    expect(out[0].cited).toBe(false);
    expect(out[0].token).toBeUndefined();
  });

  it('handles untimed utterances (no startSec)', () => {
    const out = buildFileTranscript([utt(0, 'no time')], [], null);
    expect(out[0].timeSec).toBeUndefined();
    expect(out[0].text).toBe('no time');
  });
});
```

Note: `river(...)` and `StreamToken` are already imported/defined at the top of the file from Task 1; reuse them.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/transcript/buildTranscript.test.ts`
Expected: FAIL — `buildFileTranscript` is not exported.

- [ ] **Step 3: Add the implementation**

Add the `Utterance` import to the top of `src/transcript/buildTranscript.ts`:

```ts
import type { Utterance } from '../intake/types';
```

Append this function to `src/transcript/buildTranscript.ts`:

```ts
export function buildFileTranscript(
  utterances: Utterance[],
  tokens: StreamToken[],
  currentToken: StreamToken | null,
): TranscriptEntry[] {
  // First token that cites each utterance index → click target for that line.
  const citing = new Map<number, StreamToken>();
  tokens.forEach(t => {
    t.evidence?.sourceIndices.forEach(idx => {
      if (!citing.has(idx)) citing.set(idx, t);
    });
  });

  const currentCited = new Set(currentToken?.evidence?.sourceIndices ?? []);

  return utterances.map(u => ({
    key: `utt-${u.index}`,
    timeSec: u.startSec,
    speaker: u.speaker,
    text: u.text,
    token: citing.get(u.index),
    cited: currentCited.has(u.index),
  }));
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/transcript/buildTranscript.test.ts`
Expected: PASS (7 tests total).

- [ ] **Step 5: Commit**

```bash
git add src/transcript/buildTranscript.ts src/transcript/buildTranscript.test.ts
git commit -m "feat: file transcript builder (utterances + token citation)"
```

---

## Task 3: TranscriptPanel component

**Files:**
- Create: `src/components/shared/TranscriptPanel.tsx`

This is store/UI code — verified by typecheck + build, not a unit test (matches repo convention: pure functions are TDD'd; store/UI/IO is typecheck + smoke gated).

- [ ] **Step 1: Write the component**

Create `src/components/shared/TranscriptPanel.tsx`:

```tsx
import { useRef, useEffect, useMemo } from 'react';
import { useMeetingStore } from '../../store/meetingStore';
import {
  buildScenarioTranscript,
  buildFileTranscript,
  type TranscriptEntry,
} from '../../transcript/buildTranscript';

function mmss(sec?: number): string {
  if (sec === undefined) return '';
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// Live transcript that runs beside any lens during replay. Scenario mode shows the
// synthetic event log (merged emitted tokens); file mode shows the real utterances
// with the line(s) cited by the most-recent token highlighted. Click → showEvidence.
export function TranscriptPanel() {
  const mode = useMeetingStore(s => s.mode);
  const utterances = useMeetingStore(s => s.utterances);
  const participants = useMeetingStore(s => s.participants);
  const riverTokens = useMeetingStore(s => s.riverTokens);
  const pulseTokens = useMeetingStore(s => s.pulseTokens);
  const fractureTokens = useMeetingStore(s => s.fractureTokens);
  const showEvidence = useMeetingStore(s => s.showEvidence);

  // Merged emission stream, sorted by time. Last element = most recent token.
  const allTokens = useMemo(
    () => [...riverTokens, ...pulseTokens, ...fractureTokens].sort((a, b) => a.startSec - b.startSec),
    [riverTokens, pulseTokens, fractureTokens],
  );
  const currentToken = allTokens.length ? allTokens[allTokens.length - 1] : null;

  const isFile = mode === 'file' && utterances.length > 0;

  const entries = useMemo<TranscriptEntry[]>(
    () => (isFile
      ? buildFileTranscript(utterances, allTokens, currentToken)
      : buildScenarioTranscript(allTokens, participants)),
    [isFile, utterances, allTokens, currentToken, participants],
  );

  // Current line: file → last cited utterance; scenario → newest entry.
  const currentIdx = isFile
    ? entries.reduce((acc, e, i) => (e.cited ? i : acc), -1)
    : entries.length - 1;

  const currentRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentIdx, entries.length]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        className="text-[11px] uppercase tracking-wider font-semibold mb-2 px-1"
        style={{ color: 'var(--fg-muted)' }}
      >
        Transcript
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {entries.length === 0 && (
          <p className="text-xs px-1" style={{ color: 'var(--fg-muted)' }}>
            Transcript appears as replay plays.
          </p>
        )}
        {entries.map((e, i) => {
          const current = i === currentIdx;
          const clickable = !!e.token;
          return (
            <button
              key={e.key}
              ref={current ? currentRef : undefined}
              onClick={() => { if (e.token) showEvidence(e.token); }}
              disabled={!clickable}
              className="w-full text-left flex gap-2 py-1.5 px-2 rounded text-[12px] leading-snug mb-0.5 transition-colors"
              style={{
                background: current ? 'var(--surface-2)' : 'transparent',
                borderLeft: current ? '2px solid var(--accent)' : '2px solid transparent',
                color: current ? 'var(--fg)' : 'var(--fg-muted)',
                cursor: clickable ? 'pointer' : 'default',
              }}
            >
              {e.timeSec !== undefined && (
                <span className="font-mono text-[10px] pt-0.5 flex-shrink-0" style={{ opacity: 0.6 }}>
                  {mmss(e.timeSec)}
                </span>
              )}
              <span className="min-w-0">
                {e.speaker && <span className="font-semibold">{e.speaker} </span>}
                {e.tag && (
                  <span
                    className="text-[9px] px-1 py-0.5 rounded-full align-middle"
                    style={{ background: 'var(--surface)', color: 'var(--fg-subtle)' }}
                  >
                    {e.tag}
                  </span>
                )}
                <span className="block">{e.text}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck the component**

Run: `npm run build`
Expected: `tsc -b && vite build` completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/shared/TranscriptPanel.tsx
git commit -m "feat: TranscriptPanel component"
```

---

## Task 4: Wire the panel into the right rail (App.tsx)

**Files:**
- Modify: `src/app/App.tsx`

- [ ] **Step 1: Swap the Sidebar import for TranscriptPanel**

In `src/app/App.tsx`, remove the `Sidebar` import line:

```tsx
import { Sidebar } from '../components/layout/Sidebar';
```

and add (next to the other shared-component imports):

```tsx
import { TranscriptPanel } from '../components/shared/TranscriptPanel';
```

- [ ] **Step 2: Replace the main-row right side with the rail**

Find this block (the main content row):

```tsx
      <div className="mx-auto w-full max-w-[1200px] flex flex-1 px-8 py-3 gap-0 min-h-0">
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {renderViz()}
            </motion.div>
          </AnimatePresence>
        </div>
        <Sidebar>
          {renderSidebar()}
        </Sidebar>
      </div>
```

Replace it with:

```tsx
      <div className="mx-auto w-full max-w-[1200px] flex flex-1 px-8 py-3 gap-6 min-h-0">
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {renderViz()}
            </motion.div>
          </AnimatePresence>
        </div>
        <aside className="w-[300px] flex-shrink-0 flex flex-col min-h-0 gap-4">
          {viewMode === 'replay' && source && (
            <div className="flex-1 min-h-0">
              <TranscriptPanel />
            </div>
          )}
          <div
            className="flex-shrink-0"
            style={
              viewMode === 'replay' && source
                ? { borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }
                : undefined
            }
          >
            {renderSidebar()}
          </div>
        </aside>
      </div>
```

(`viewMode` and `source` are already selected at the top of the component — no new store reads needed.)

- [ ] **Step 3: Build to verify wiring + no unused imports**

Run: `npm run build`
Expected: completes with no errors (no "Sidebar is declared but never used" — the import was removed).

- [ ] **Step 4: Commit**

```bash
git add src/app/App.tsx
git commit -m "feat: stack transcript panel over analytics in the right rail"
```

---

## Task 5: Verify in the running app + full suite

**Files:** none (verification only; commit only if a fix is needed)

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: all tests pass, including the 7 new transcript tests.

- [ ] **Step 2: Run the production build**

Run: `npm run build`
Expected: clean build.

- [ ] **Step 3: Manual / Playwright smoke (scenario mode)**

Start dev (`npm run dev`), open the app at 1920×1080 and at 1024 width. In Scenarios mode, pick "The Usual Suspects" and press Play. Confirm:
- The right rail shows **Transcript** (top) over the analytics block (bottom).
- Lines reveal as playback advances; the newest line is highlighted (gold + accent border) and the panel autoscrolls to it.
- Clicking a line opens the Evidence drawer (scenario: shows the event label as the quote, no cited source lines).
- Switch tabs to Pulse / Fracture on a multi-lens scenario (e.g. "The Quarterly Review" / "The Breakthrough") — the panel still populates.
- Switch View to **Overview** — the transcript panel is hidden; analytics remains.
- No bottom cutoff; no horizontal scroll at 1024.

- [ ] **Step 4: Manual smoke (file mode)**

Switch to File mode, load a `.vtt` or `.srt` transcript (one with timestamps), complete speaker review, and press Play. Confirm:
- The panel shows the **real utterances** (speaker + text).
- As tokens fire, the cited line(s) highlight and the panel autoscrolls.
- Clicking a cited line opens the Evidence drawer with the real quote + cited source lines highlighted.

- [ ] **Step 5: Commit any fixes**

If steps 3–4 surfaced issues, fix and commit:

```bash
git add -A
git commit -m "fix: transcript panel polish from smoke testing"
```

---

## Self-Review Notes

- **Spec coverage:** right-rail placement (Task 4) · scenario event-log feed (Task 1) · file utterance feed + token citation (Task 2) · current-line highlight + autoscroll (Task 3) · click→showEvidence (Task 3) · synthetic evidence for scenarios (Task 1) · hidden in Overview (Task 4) · no store changes (all tasks read existing state) · untimed-file handling (Task 2).
- **Type consistency:** `TranscriptEntry` (Task 1) is consumed unchanged in Tasks 2–3. `buildScenarioTranscript` / `buildFileTranscript` signatures match their call sites in `TranscriptPanel`. `token?` optional → click guarded by `if (e.token)`.
- **Dropped affordance:** `Sidebar.tsx` collapse toggle is no longer used (file remains, unimported). Intentional per spec; not a placeholder.
```
