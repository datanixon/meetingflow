# File Intake Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the parsing foundation that turns transcript files (VTT, SRT, plain text/markdown) into a canonical `Utterance[]` with timing, ready for the extraction engine.

**Architecture:** Pure functions, no React/DOM. Each format gets a parser producing `Utterance[]`; untimed input gets synthesized timing from word counts; a dispatcher detects format and assembles a `ParsedTranscript`. All unit-tested with Vitest. This plan is the first of four (foundation → offline-MVP extraction → LLM upgrade → trust UI); it ships a tested library, not yet user-facing UI.

**Tech Stack:** TypeScript, Vitest (added here), no runtime deps.

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md`

---

## File Structure

- Create: `src/intake/types.ts` — `Utterance`, `ParsedTranscript`
- Create: `src/intake/parseTimestamp.ts` — `HH:MM:SS.mmm` / `,mmm` → seconds
- Create: `src/intake/parseText.ts` — `Speaker: text` / markdown → `Utterance[]`
- Create: `src/intake/parseCues.ts` — VTT + SRT cue blocks → `Utterance[]` (formats are near-identical; one engine, fewer bugs than two)
- Create: `src/intake/synthesizeTiming.ts` — assign timing to untimed utterances
- Create: `src/intake/parseTranscript.ts` — `detectFormat` + dispatch + timing + speaker list
- Create: `src/intake/index.ts` — barrel export
- Test: one `*.test.ts` beside each module

---

### Task 1: Add Vitest

**Files:**
- Modify: `package.json` (scripts + devDependencies)
- Modify: `vite.config.ts`
- Test: `src/intake/smoke.test.ts` (temporary, deleted in this task's last step)

- [ ] **Step 1: Install Vitest**

Run:
```bash
npm install -D vitest
```
Expected: adds `vitest` to devDependencies, exits 0. A peer-range warning against Vite 8 is acceptable — ignore if install succeeds.

- [ ] **Step 2: Add the test script**

In `package.json`, add to `"scripts"`:
```json
    "test": "vitest run",
    "test:watch": "vitest"
```

- [ ] **Step 3: Configure Vitest in vite.config.ts**

Replace the file contents with:
```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
```

- [ ] **Step 4: Write a smoke test**

Create `src/intake/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';

describe('vitest', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 5: Run it**

Run: `npm test`
Expected: PASS, 1 test passed.

- [ ] **Step 6: Delete the smoke test and commit**

```bash
rm src/intake/smoke.test.ts
git add package.json package-lock.json vite.config.ts
git commit -m "chore: add vitest test runner"
```

---

### Task 2: Canonical types + parseText

**Files:**
- Create: `src/intake/types.ts`
- Create: `src/intake/parseText.ts`
- Test: `src/intake/parseText.test.ts`

- [ ] **Step 1: Write the canonical types**

Create `src/intake/types.ts`:
```ts
export interface Utterance {
  index: number;
  speaker: string;
  text: string;
  startSec?: number;
  endSec?: number;
}

export interface ParsedTranscript {
  utterances: Utterance[];
  speakers: string[];      // distinct speakers, in order of first appearance
  hasRealTiming: boolean;  // true when source carried timestamps (VTT/SRT)
}
```

- [ ] **Step 2: Write the failing test**

Create `src/intake/parseText.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseText } from './parseText';

describe('parseText', () => {
  it('parses speaker-prefixed lines', () => {
    const out = parseText('Alice: Hello team\nBob: Hi Alice');
    expect(out).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team' },
      { index: 1, speaker: 'Bob', text: 'Hi Alice' },
    ]);
  });

  it('appends continuation lines to the current utterance', () => {
    const out = parseText('Alice: Hello\nteam how are you');
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe('Hello team how are you');
  });

  it('ignores markdown headers and blank lines', () => {
    const out = parseText('# Meeting\n\nAlice: Hi');
    expect(out).toEqual([{ index: 0, speaker: 'Alice', text: 'Hi' }]);
  });

  it('labels leading text with no speaker as Unknown', () => {
    const out = parseText('rambling intro\nBob: Hi');
    expect(out[0]).toEqual({ index: 0, speaker: 'Unknown', text: 'rambling intro' });
  });

  it('does not treat a mid-sentence colon as a speaker', () => {
    const out = parseText('Alice: the plan is this: ship it');
    expect(out).toHaveLength(1);
    expect(out[0].speaker).toBe('Alice');
    expect(out[0].text).toBe('the plan is this: ship it');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- parseText`
Expected: FAIL — `parseText` is not defined / module not found.

- [ ] **Step 4: Implement parseText**

Create `src/intake/parseText.ts`:
```ts
import type { Utterance } from './types';

// "Name: text" where the name side is short and word-limited, so a
// mid-sentence colon ("the plan is this: ship") is not mistaken for a speaker.
const SPEAKER_LINE = /^([^:\n]{1,40}):\s+(.+)$/;

export function parseText(content: string): Utterance[] {
  const lines = content.split(/\r?\n/);
  const utterances: Utterance[] = [];
  let current: Utterance | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') continue;
    if (/^#{1,6}\s/.test(line) || line.startsWith('>')) continue; // md headers / quotes

    const m = line.match(SPEAKER_LINE);
    if (m && m[1].trim().split(/\s+/).length <= 4) {
      current = { index: utterances.length, speaker: m[1].trim(), text: m[2].trim() };
      utterances.push(current);
    } else if (current) {
      current.text += ' ' + line;
    } else {
      current = { index: utterances.length, speaker: 'Unknown', text: line };
      utterances.push(current);
    }
  }

  return utterances;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- parseText`
Expected: PASS, 5 tests.

- [ ] **Step 6: Commit**

```bash
git add src/intake/types.ts src/intake/parseText.ts src/intake/parseText.test.ts
git commit -m "feat: canonical Utterance model + plain-text transcript parser"
```

---

### Task 3: Timestamp helper + cue parser (VTT/SRT)

**Files:**
- Create: `src/intake/parseTimestamp.ts`
- Create: `src/intake/parseCues.ts`
- Test: `src/intake/parseTimestamp.test.ts`
- Test: `src/intake/parseCues.test.ts`

- [ ] **Step 1: Write the failing timestamp test**

Create `src/intake/parseTimestamp.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseTimestamp } from './parseTimestamp';

describe('parseTimestamp', () => {
  it('parses HH:MM:SS.mmm', () => {
    expect(parseTimestamp('00:01:02.500')).toBe(62.5);
  });
  it('parses SRT comma decimal', () => {
    expect(parseTimestamp('00:00:04,000')).toBe(4);
  });
  it('parses MM:SS.mmm without hours', () => {
    expect(parseTimestamp('02:05.000')).toBe(125);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- parseTimestamp`
Expected: FAIL — `parseTimestamp` not defined.

- [ ] **Step 3: Implement parseTimestamp**

Create `src/intake/parseTimestamp.ts`:
```ts
// Accepts HH:MM:SS.mmm, HH:MM:SS,mmm, or MM:SS.mmm → seconds (number).
export function parseTimestamp(ts: string): number {
  const parts = ts.trim().replace(',', '.').split(':');
  let h = 0, m = 0, s = 0;
  if (parts.length === 3) {
    h = Number(parts[0]); m = Number(parts[1]); s = Number(parts[2]);
  } else if (parts.length === 2) {
    m = Number(parts[0]); s = Number(parts[1]);
  } else {
    s = Number(parts[0]);
  }
  return h * 3600 + m * 60 + s;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- parseTimestamp`
Expected: PASS, 3 tests.

- [ ] **Step 5: Write the failing cue-parser test**

Create `src/intake/parseCues.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseCues } from './parseCues';

const VTT = `WEBVTT

NOTE recorded by bot

00:00:01.000 --> 00:00:04.000
<v Alice>Hello team

00:00:05.000 --> 00:00:08.000
Bob: Hi Alice`;

const SRT = `1
00:00:01,000 --> 00:00:04,000
Alice: Hello team

2
00:00:05,000 --> 00:00:08,000
Bob: Hi Alice`;

describe('parseCues', () => {
  it('parses VTT voice tags and colon speakers with timing', () => {
    expect(parseCues(VTT)).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team', startSec: 1, endSec: 4 },
      { index: 1, speaker: 'Bob', text: 'Hi Alice', startSec: 5, endSec: 8 },
    ]);
  });

  it('parses SRT numbered blocks with comma timestamps', () => {
    expect(parseCues(SRT)).toEqual([
      { index: 0, speaker: 'Alice', text: 'Hello team', startSec: 1, endSec: 4 },
      { index: 1, speaker: 'Bob', text: 'Hi Alice', startSec: 5, endSec: 8 },
    ]);
  });

  it('strips residual markup and defaults unknown speakers', () => {
    const out = parseCues('00:00:00.000 --> 00:00:02.000\n<i>just words</i>');
    expect(out).toEqual([
      { index: 0, speaker: 'Unknown', text: 'just words', startSec: 0, endSec: 2 },
    ]);
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test -- parseCues`
Expected: FAIL — `parseCues` not defined.

- [ ] **Step 7: Implement parseCues**

Create `src/intake/parseCues.ts`:
```ts
import type { Utterance } from './types';
import { parseTimestamp } from './parseTimestamp';

const STAMP = '(\\d{1,2}:\\d{2}:\\d{2}[.,]\\d{3}|\\d{1,2}:\\d{2}[.,]\\d{3})';
const TIMING = new RegExp(`${STAMP}\\s*-->\\s*${STAMP}`);
const VOICE = /<v\s+([^>]+)>/i;

// Handles both WEBVTT and SRT: split into blank-line blocks, find the timing
// line in each block, take following lines as text, derive speaker.
export function parseCues(content: string): Utterance[] {
  const blocks = content.split(/\r?\n\r?\n/);
  const utterances: Utterance[] = [];

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].toUpperCase().startsWith('WEBVTT')) continue;
    if (lines[0].toUpperCase().startsWith('NOTE')) continue;

    const timingLine = lines.find(l => TIMING.test(l));
    if (!timingLine) continue;
    const tm = timingLine.match(TIMING)!;
    const startSec = parseTimestamp(tm[1]);
    const endSec = parseTimestamp(tm[2]);

    const rawText = lines.slice(lines.indexOf(timingLine) + 1).join(' ');
    if (!rawText) continue;

    let speaker = 'Unknown';
    let text = rawText;
    const v = rawText.match(VOICE);
    if (v) {
      speaker = v[1].trim();
      text = rawText.replace(VOICE, '');
    } else {
      const colon = rawText.match(/^([^:]{1,40}):\s+(.+)$/);
      if (colon && colon[1].trim().split(/\s+/).length <= 4) {
        speaker = colon[1].trim();
        text = colon[2];
      }
    }

    text = text.replace(/<[^>]+>/g, '').trim();
    utterances.push({ index: utterances.length, speaker, text, startSec, endSec });
  }

  return utterances;
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test -- parseCues`
Expected: PASS, 3 tests.

- [ ] **Step 9: Commit**

```bash
git add src/intake/parseTimestamp.ts src/intake/parseTimestamp.test.ts src/intake/parseCues.ts src/intake/parseCues.test.ts
git commit -m "feat: VTT/SRT cue parser with timestamp handling"
```

---

### Task 4: Timing synthesis

**Files:**
- Create: `src/intake/synthesizeTiming.ts`
- Test: `src/intake/synthesizeTiming.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/intake/synthesizeTiming.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { synthesizeTiming } from './synthesizeTiming';

describe('synthesizeTiming', () => {
  it('assigns sequential timing from word counts at 2.5 words/sec', () => {
    const out = synthesizeTiming([
      { index: 0, speaker: 'A', text: 'one two three four five' }, // 5 words -> 2s
      { index: 1, speaker: 'B', text: 'six' },                     // 1 word  -> min 1s
    ]);
    expect(out[0].startSec).toBe(0);
    expect(out[0].endSec).toBe(2);
    expect(out[1].startSec).toBe(2);
    expect(out[1].endSec).toBe(3);
  });

  it('does not mutate the input array', () => {
    const input = [{ index: 0, speaker: 'A', text: 'hi there' }];
    synthesizeTiming(input);
    expect(input[0].startSec).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- synthesizeTiming`
Expected: FAIL — `synthesizeTiming` not defined.

- [ ] **Step 3: Implement synthesizeTiming**

Create `src/intake/synthesizeTiming.ts`:
```ts
import type { Utterance } from './types';

const WORDS_PER_SEC = 2.5;

// Assigns a believable timeline to untimed utterances from word counts.
// Each utterance lasts at least 1 second.
export function synthesizeTiming(utterances: Utterance[]): Utterance[] {
  let cursor = 0;
  return utterances.map(u => {
    const words = u.text.split(/\s+/).filter(Boolean).length;
    const dur = Math.max(1, words / WORDS_PER_SEC);
    const startSec = cursor;
    const endSec = cursor + dur;
    cursor = endSec;
    return { ...u, startSec, endSec };
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- synthesizeTiming`
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/intake/synthesizeTiming.ts src/intake/synthesizeTiming.test.ts
git commit -m "feat: synthesize timeline for untimed transcripts"
```

---

### Task 5: Format detection + dispatcher

**Files:**
- Create: `src/intake/parseTranscript.ts`
- Test: `src/intake/parseTranscript.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/intake/parseTranscript.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseTranscript, detectFormat } from './parseTranscript';

describe('detectFormat', () => {
  it('detects by extension', () => {
    expect(detectFormat('a.vtt', '')).toBe('vtt');
    expect(detectFormat('a.srt', '')).toBe('srt');
    expect(detectFormat('a.md', '')).toBe('text');
    expect(detectFormat('a.txt', '')).toBe('text');
  });

  it('sniffs WEBVTT content when extension is unknown', () => {
    expect(detectFormat('blob', 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nhi')).toBe('vtt');
  });
});

describe('parseTranscript', () => {
  it('synthesizes timing and lists speakers for text', () => {
    const out = parseTranscript('notes.md', 'Alice: one two three four five\nBob: six');
    expect(out.hasRealTiming).toBe(false);
    expect(out.speakers).toEqual(['Alice', 'Bob']);
    expect(out.utterances[0].startSec).toBe(0);
    expect(out.utterances[1].startSec).toBe(2);
  });

  it('keeps real timing for vtt', () => {
    const out = parseTranscript('call.vtt', 'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n<v Alice>Hi');
    expect(out.hasRealTiming).toBe(true);
    expect(out.utterances[0].startSec).toBe(1);
    expect(out.speakers).toEqual(['Alice']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- parseTranscript`
Expected: FAIL — `parseTranscript` / `detectFormat` not defined.

- [ ] **Step 3: Implement parseTranscript**

Create `src/intake/parseTranscript.ts`:
```ts
import type { ParsedTranscript, Utterance } from './types';
import { parseText } from './parseText';
import { parseCues } from './parseCues';
import { synthesizeTiming } from './synthesizeTiming';

export type TranscriptFormat = 'vtt' | 'srt' | 'text';

export function detectFormat(filename: string, content: string): TranscriptFormat {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'vtt') return 'vtt';
  if (ext === 'srt') return 'srt';
  if (ext === 'txt' || ext === 'md') return 'text';

  // Sniff when extension is unhelpful.
  if (/^﻿?WEBVTT/.test(content)) return 'vtt';
  if (/\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(content)) return 'srt';
  return 'text';
}

export function parseTranscript(filename: string, content: string): ParsedTranscript {
  const format = detectFormat(filename, content);
  let utterances: Utterance[] =
    format === 'text' ? parseText(content) : parseCues(content);

  const hasRealTiming = utterances.some(u => u.startSec !== undefined);
  if (!hasRealTiming) utterances = synthesizeTiming(utterances);

  const speakers: string[] = [];
  for (const u of utterances) {
    if (!speakers.includes(u.speaker)) speakers.push(u.speaker);
  }

  return { utterances, speakers, hasRealTiming };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- parseTranscript`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/intake/parseTranscript.ts src/intake/parseTranscript.test.ts
git commit -m "feat: transcript format detection and dispatch"
```

---

### Task 6: Barrel export + full suite + typecheck

**Files:**
- Create: `src/intake/index.ts`

- [ ] **Step 1: Write the barrel**

Create `src/intake/index.ts`:
```ts
export type { Utterance, ParsedTranscript } from './types';
export { parseTranscript, detectFormat, type TranscriptFormat } from './parseTranscript';
export { parseText } from './parseText';
export { parseCues } from './parseCues';
export { synthesizeTiming } from './synthesizeTiming';
export { parseTimestamp } from './parseTimestamp';
```

- [ ] **Step 2: Run the full test suite**

Run: `npm test`
Expected: PASS — all suites (parseText, parseCues, parseTimestamp, synthesizeTiming, parseTranscript) green.

- [ ] **Step 3: Typecheck the build**

Run: `npx tsc -b`
Expected: exits 0, no type errors.

- [ ] **Step 4: Commit**

```bash
git add src/intake/index.ts
git commit -m "feat: intake module barrel export"
```

---

## Self-Review Notes

- **Spec coverage:** Covers the spec's "Canonical model & parsers" section in full — `Utterance` shape, VTT/SRT + text parsers, timing synthesis, speaker list, format detection. Speaker *alias merging* and the *speaker-review UI* are intentionally deferred (spec assigns them to the Trust-UI plan, #4). Extraction, FileSource, backend, and overview are out of scope for this foundation plan and live in plans 2–4.
- **Consolidation note:** Spec lists `parseVtt` / `parseSrt` separately; this plan implements one `parseCues` engine because the formats differ only by decimal separator and an index line. Same behavior, fewer failure surfaces.
- **Type consistency:** `Utterance` / `ParsedTranscript` defined once in `types.ts` and imported everywhere; `parseTranscript` returns `ParsedTranscript`; all parsers return `Utterance[]`.

## Next Plans (roadmap)

2. **Offline MVP extraction** — `ExtractionProvider` interface, heuristic River/Pulse/Fracture extractors, `HeuristicProvider`, `FileSource` (TokenSource impl), `'file'` `SourceMode` + store action, FilePicker rewrite. End-to-end offline app.
3. **LLM upgrade** — serverless extraction endpoint, Claude/Azure/Bedrock/local providers, chunking + overlap dedupe, mandatory evidence validation.
4. **Trust UI** — static overview view, evidence drawer, degraded badge, speaker-review/alias UI.
