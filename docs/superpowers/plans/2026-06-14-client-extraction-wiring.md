# Client Extraction Wiring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the file-mode client to the Plan-5 `POST /api/extract` service: when `VITE_EXTRACT_URL` is set the browser sends the transcript to the backend for LLM-grade Pulse/Fracture, and falls back to fully-offline heuristic extraction otherwise — preserving clone-and-go.

**Architecture:** A new pure-ish `extractRemote(filename, content, url)` POSTs the transcript and unwraps the `{ ok, result }` envelope into an `ExtractionResult`, stamping `scenarioTitle` + a degraded-aware `scenarioInsight`. `buildFileResult` becomes async and branches on `import.meta.env.VITE_EXTRACT_URL` (remote when set, existing `HeuristicExtractor` otherwise). The store `loadFile` action and `TranscriptPicker` go async (await + try/catch + an "Extracting…" state). A Vite dev proxy maps `/api` → `localhost:8787` so the browser call is same-origin (no CORS).

**Tech Stack:** TypeScript, React 19, Vitest (`vi.stubGlobal`/`vi.stubEnv` for fetch + env), Vite dev server proxy. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md` (the "No-LLM offline fallback (default)", "FileSource", and "Async states" portions). Plan 5 (`POST /api/extract`, the `{ ok, result } | { ok, error }` envelope, `ExtractionResult` shape) is a hard dependency.

**Key facts (verified against the repo):**
- `ExtractionResult = { context: SourceContext; tokens: StreamToken[] }` (`src/extraction/types.ts`).
- `SourceContext` requires `participants`, `topics`, `concepts`, `sessionDurationSec`; `scenarioTitle`/`scenarioInsight`/`scenarioMetaphor` are optional (`src/sources/types.ts`).
- `Participant = { id; name; color; role? }` (`src/store/types.ts`).
- Every `StreamToken` carries an optional `degraded?: boolean` (heuristic Pulse/Fracture set it; LLM tokens omit it).
- The server replies `{ ok: true, result } | { ok: false, error }` (Plan 5 `server/extractHandler.ts`).
- `buildFileResult` is currently **sync** and is called (un-awaited) by `meetingStore.loadFile`, which is called (un-awaited) by `TranscriptPicker.onChange`. Making `buildFileResult` async ripples through both.
- The repo reads env via untyped `import.meta.env.VITE_*` (see `src/components/shared/FilePicker.tsx`); there is no `vite-env.d.ts`. Follow that pattern — do **not** add a typings file.

---

## File Structure

- Create: `src/sources/extractRemote.ts` — `async extractRemote(filename, content, url): Promise<ExtractionResult>`
- Test: `src/sources/extractRemote.test.ts`
- Modify: `src/sources/buildFileResult.ts` — async; remote-vs-offline branch on `VITE_EXTRACT_URL`
- Modify: `src/sources/buildFileResult.test.ts` — async; add a remote-path test (stubbed env + fetch)
- Modify: `src/store/meetingStore.ts` — `loadFile` becomes `async (…) => Promise<void>` (interface + impl)
- Modify: `src/components/shared/TranscriptPicker.tsx` — `await loadFile`, add "Extracting…" state
- Modify: `vite.config.ts` — dev `server.proxy` for `/api` → `http://localhost:8787`
- Modify: `.env.example` — add client `VITE_EXTRACT_URL`
- Modify: `README.md` — quickstart note for the optional LLM extraction server

---

### Task 1: `extractRemote` — POST transcript, unwrap envelope

**Files:**
- Create: `src/sources/extractRemote.ts`
- Test: `src/sources/extractRemote.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/sources/extractRemote.test.ts`:
```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { extractRemote } from './extractRemote';
import type { ExtractionResult } from '../extraction/types';

function makeResult(degraded: boolean): ExtractionResult {
  return {
    context: {
      participants: [{ id: 'Alice', name: 'Alice', color: '#c0392b' }],
      topics: [],
      concepts: [],
      sessionDurationSec: 10,
    },
    tokens: [{ kind: 'pulse', topic: 'Roadmap', weight: 2, startSec: 0, ...(degraded ? { degraded: true } : {}) }],
  };
}

function mockFetch(impl: () => { status?: number; body: unknown }) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    const { status = 200, body } = impl();
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('extractRemote', () => {
  it('POSTs filename+content to the url and returns the unwrapped result', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const out = await extractRemote('standup.txt', 'Alice: hi', '/api/extract');

    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ filename: 'standup.txt', content: 'Alice: hi' }),
    }));
    expect(out.context.scenarioTitle).toBe('standup.txt');
    expect(out.context.participants.map(p => p.id)).toEqual(['Alice']);
  });

  it('labels the insight LLM-grade when no token is degraded', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(false) } }));
    const out = await extractRemote('a.txt', 'x', '/api/extract');
    expect(out.context.scenarioInsight).toMatch(/llm/i);
  });

  it('labels the insight heuristic when any token is degraded', async () => {
    mockFetch(() => ({ body: { ok: true, result: makeResult(true) } }));
    const out = await extractRemote('a.txt', 'x', '/api/extract');
    expect(out.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('throws the server error message when the envelope is not ok', async () => {
    mockFetch(() => ({ status: 400, body: { ok: false, error: 'No transcript content.' } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow('No transcript content.');
  });

  it('throws on a non-JSON / 500 response with no error field', async () => {
    mockFetch(() => ({ status: 500, body: { ok: false } }));
    await expect(extractRemote('a.txt', 'x', '/api/extract')).rejects.toThrow(/extraction/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractRemote`
Expected: FAIL — `extractRemote` not defined.

- [ ] **Step 3: Implement extractRemote**

Create `src/sources/extractRemote.ts`:
```ts
import type { ExtractionResult } from '../extraction/types';

// Shape of the /api/extract response envelope (mirrors server/extractHandler.ts).
interface ExtractResponse {
  ok: boolean;
  result?: ExtractionResult;
  error?: string;
}

const GENERIC_ERROR = 'Extraction service failed — check that the server is running.';

// Sends a transcript to the Plan-5 extraction endpoint and unwraps the result.
// Stamps the filename as the title and a degraded-aware insight so the UI can
// say whether Pulse/Fracture came from the LLM or the offline heuristic. Throws
// (for the caller's try/catch) on a transport failure or a not-ok envelope.
export async function extractRemote(
  filename: string,
  content: string,
  url: string,
): Promise<ExtractionResult> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ filename, content }),
  });

  const data = (await res.json().catch(() => ({ ok: false }))) as ExtractResponse;
  if (!res.ok || !data.ok || !data.result) {
    throw new Error(data.error ?? GENERIC_ERROR);
  }

  const result = data.result;
  result.context.scenarioTitle = filename;
  result.context.scenarioInsight = result.tokens.some(t => t.degraded)
    ? 'Server extraction — heuristic Pulse/Fracture (no LLM key configured).'
    : 'Server extraction — LLM-grade Pulse/Fracture.';
  return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- extractRemote`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sources/extractRemote.ts src/sources/extractRemote.test.ts
git commit -m "feat: extractRemote — POST transcript to extraction endpoint, unwrap result"
```

---

### Task 2: `buildFileResult` async with remote/offline branch

**Files:**
- Modify: `src/sources/buildFileResult.ts`
- Modify: `src/sources/buildFileResult.test.ts`

- [ ] **Step 1: Rewrite the test (async + remote branch)**

Replace the entire contents of `src/sources/buildFileResult.test.ts` with:
```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildFileResult } from './buildFileResult';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('buildFileResult (offline heuristic — no VITE_EXTRACT_URL)', () => {
  it('parses + extracts a transcript into an ExtractionResult with the filename as title', async () => {
    const result = await buildFileResult(
      'standup.txt',
      'Alice: velocity means shipping the roadmap\nBob: velocity means roadmap quality',
    );
    expect(result.context.scenarioTitle).toBe('standup.txt');
    expect(result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
    expect(result.tokens.length).toBeGreaterThan(0);
    expect(result.context.scenarioInsight).toMatch(/heuristic/i);
  });

  it('throws a clear error when the transcript has no parseable content', async () => {
    await expect(buildFileResult('empty.txt', '   \n\n')).rejects.toThrow(/no transcript/i);
  });
});

describe('buildFileResult (remote — VITE_EXTRACT_URL set)', () => {
  it('delegates to the extraction endpoint and returns its result', async () => {
    vi.stubEnv('VITE_EXTRACT_URL', '/api/extract');
    const serverResult = {
      ok: true,
      result: {
        context: { participants: [{ id: 'Z', name: 'Z', color: '#000' }], topics: [], concepts: [], sessionDurationSec: 5 },
        tokens: [{ kind: 'pulse', topic: 'Roadmap', weight: 1, startSec: 0 }],
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => serverResult }) as Response));

    const result = await buildFileResult('remote.txt', 'Alice: hi');
    expect(fetch).toHaveBeenCalledWith('/api/extract', expect.objectContaining({ method: 'POST' }));
    expect(result.context.participants.map(p => p.id)).toEqual(['Z']);
    expect(result.context.scenarioTitle).toBe('remote.txt');
    expect(result.context.scenarioInsight).toMatch(/server extraction/i);
  });

  it('still rejects empty content before calling the endpoint', async () => {
    vi.stubEnv('VITE_EXTRACT_URL', '/api/extract');
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await expect(buildFileResult('empty.txt', '   ')).rejects.toThrow(/no transcript/i);
    expect(f).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- buildFileResult`
Expected: FAIL — `buildFileResult` is sync (returns a value, not a Promise), so `.rejects`/`await` assertions and the remote-branch test fail.

- [ ] **Step 3: Make buildFileResult async with the branch**

Replace the entire contents of `src/sources/buildFileResult.ts` with:
```ts
import { parseTranscript } from '../intake';
import { HeuristicExtractor } from '../extraction';
import type { ExtractionResult } from '../extraction/types';
import { extractRemote } from './extractRemote';

const NO_CONTENT_MSG =
  'No transcript content found — the file may be empty or contain no recognisable speaker lines.';

// Glue: raw file (name + text) -> ExtractionResult ready for FileSource.
// When VITE_EXTRACT_URL is configured the transcript is extracted by the backend
// (LLM-grade Pulse/Fracture); otherwise it runs the fully-offline heuristic.
// Throws on an empty/unparseable transcript (and on a remote failure) so the UI
// can show a clear error.
export async function buildFileResult(filename: string, content: string): Promise<ExtractionResult> {
  if (!content?.trim()) {
    throw new Error(NO_CONTENT_MSG);
  }

  const url = import.meta.env.VITE_EXTRACT_URL;
  if (url) {
    return extractRemote(filename, content, url);
  }

  const parsed = parseTranscript(filename, content);
  if (parsed.utterances.length === 0) {
    throw new Error(NO_CONTENT_MSG);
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
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/sources/buildFileResult.ts src/sources/buildFileResult.test.ts
git commit -m "feat: async buildFileResult — remote extraction when VITE_EXTRACT_URL set, heuristic otherwise"
```

---

### Task 3: Async `loadFile` store action + `TranscriptPicker` await/loading

**Files:**
- Modify: `src/store/meetingStore.ts`
- Modify: `src/components/shared/TranscriptPicker.tsx`

Integration code (Zustand action + React handler). No new unit test — verified by `npx tsc -b` and the Task 5 manual smoke, consistent with how the rest of the store/components are covered.

- [ ] **Step 1: Make the `loadFile` action async**

In `src/store/meetingStore.ts`, change the action's **type** in the store interface from:
```ts
  loadFile: (filename: string, content: string) => void;
```
to:
```ts
  loadFile: (filename: string, content: string) => Promise<void>;
```

Then change the **implementation** from:
```ts
  loadFile: (filename, content) => {
    const result = buildFileResult(filename, content); // throws on empty; caller handles
    const src = new FileSource(result);
    get().attachSource(src);
    set({
      activeScenario: null,
      scenarioDescription: null,
    });
  },
```
to:
```ts
  loadFile: async (filename, content) => {
    const result = await buildFileResult(filename, content); // throws on empty/remote failure; caller handles
    const src = new FileSource(result);
    get().attachSource(src);
    set({
      activeScenario: null,
      scenarioDescription: null,
    });
  },
```

- [ ] **Step 2: Await `loadFile` and show an "Extracting…" state in `TranscriptPicker`**

In `src/components/shared/TranscriptPicker.tsx`, add a `busy` state and await `loadFile`. Replace the component body from the `const [error, setError] …` line through the end of `onChange` with:
```tsx
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('File too large (max 5 MB). Use a transcript excerpt.');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      await loadFile(file.name, text);
      setFilename(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read this file.');
    } finally {
      setBusy(false);
      // allow re-picking the same file
      if (inputRef.current) inputRef.current.value = '';
    }
  };
```

Then update the button so it reflects the busy state. Replace the button's `disabled`/label. Change the `<button>` opening tag and label from:
```tsx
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
```
to:
```tsx
      <button
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all disabled:opacity-60"
        style={{
          background: 'var(--shell-surface)',
          borderColor: 'var(--shell-border)',
          color: 'var(--shell-muted)',
        }}
      >
        {busy ? 'Extracting…' : filename ? 'Change transcript' : 'Load transcript'}
      </button>
```

- [ ] **Step 3: Typecheck + build**

Run: `npx tsc -b`
Expected: exit 0. (Confirms the async ripple — `loadFile` returning `Promise<void>`, the awaited call in `TranscriptPicker` — typechecks. If any other caller of `loadFile` exists and now mis-types, fix it to await or `void` the promise; do not change unrelated behaviour.)

- [ ] **Step 4: Run the suite (nothing regressed)**

Run: `npm test`
Expected: PASS — all suites green.

- [ ] **Step 5: Commit**

```bash
git add src/store/meetingStore.ts src/components/shared/TranscriptPicker.tsx
git commit -m "feat: async loadFile + Extracting… state so remote extraction errors surface"
```

---

### Task 4: Vite `/api` dev proxy + `VITE_EXTRACT_URL` env example

**Files:**
- Modify: `vite.config.ts`
- Modify: `.env.example`

- [ ] **Step 1: Add the dev proxy**

In `vite.config.ts`, add a `server.proxy` entry so the browser can call `/api/*` same-origin and Vite forwards it to the extraction server. Change:
```ts
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
})
```
to:
```ts
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
})
```

- [ ] **Step 2: Document the client env var**

Append to `.env.example` (it already has the server block from Plan 5):
```sh
# --- Client (Vite) ---
# Set to enable LLM-grade Pulse/Fracture in File mode by calling the extraction
# server. Leave unset to run fully offline (heuristic extraction). In dev, use
# the same-origin proxy path so there's no CORS:
# VITE_EXTRACT_URL=/api/extract
```

- [ ] **Step 3: Verify config still loads**

Run: `npx tsc -b`
Expected: exit 0 (the Vite config typechecks).

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts .env.example
git commit -m "feat: vite /api dev proxy + VITE_EXTRACT_URL example"
```

---

### Task 5: README quickstart + full verification + manual smoke

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add an "LLM extraction (optional)" note to the quickstart**

In `README.md`, immediately after the existing Live Audio paragraph (the line that starts "For Live Audio mode, copy `.env.example`…"), insert:
```markdown

For **LLM-grade File mode** (optional), run the extraction server alongside the
dev server and point the client at it:

```sh
# terminal 1 — extraction service (offline MockProvider with no key; Claude with one)
npm run server

# terminal 2 — app, told to use the same-origin proxy
echo 'VITE_EXTRACT_URL=/api/extract' >> .env.local
npm run dev
```

Without `VITE_EXTRACT_URL`, File mode extracts fully offline (heuristic Pulse/
Fracture). See `server/README.md` for the service details.
```

- [ ] **Step 2: Full verification**

Run: `npm test`
Expected: PASS — all suites green (intake + extraction + server + new client tests).
Run: `npx tsc -b` and `npm run typecheck:server`
Expected: both exit 0.

- [ ] **Step 3: Manual smoke — offline (no server, no env)**

Run: `npm run dev`, open the app in File mode, load `public/sample-meeting.txt`.
Expected: all three lenses render; the overview/insight reads "Offline heuristic extraction…". Stop the dev server.

- [ ] **Step 4: Manual smoke — remote (MockProvider over HTTP)**

In one shell: `npm run server`.
In another: `echo 'VITE_EXTRACT_URL=/api/extract' >> .env.local && npm run dev`.
Load the same transcript in File mode.
Expected: lenses render; the insight reads "Server extraction — heuristic Pulse/Fracture (no LLM key configured)." (MockProvider tags tokens `degraded`). Confirm the network call hits `/api/extract` (DevTools → Network) and is proxied to `:8787`. Remove the `VITE_EXTRACT_URL` line from `.env.local` afterward (and stop both servers).

(Optional, costs tokens: set a real `ANTHROPIC_API_KEY` for `npm run server`; the insight then reads "…LLM-grade Pulse/Fracture.")

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: quickstart note for optional LLM-grade File extraction"
```

---

## Self-Review Notes

- **Spec coverage:** Implements the spec's offline-fallback default at the *client* (heuristic when `VITE_EXTRACT_URL` unset), the backend call path (remote when set), the async intake states ("Extracting…" + errors surfaced, not swallowed), and the same-origin dev proxy that keeps provider keys/CORS server-side. The `FileSource` replay path is unchanged — it still consumes an `ExtractionResult`, now sourced from either extractor. The Trust UI (evidence drawer, per-flag degraded badge, speaker review) remains Plan 7.
- **Testability:** The two pieces with real logic — `extractRemote` (envelope unwrap, error propagation, degraded-aware insight) and `buildFileResult` (branch + guards) — are TDD'd with `vi.stubGlobal('fetch')` and `vi.stubEnv`, no network. The store action and React handler are async-ripple/typecheck + manual-smoke gated, matching how the rest of `store/`/`components/` are covered.
- **Async ripple integrity:** `buildFileResult` async → `loadFile` async (`Promise<void>`) → `TranscriptPicker` awaits inside its existing try/catch, so a remote failure becomes a visible error instead of an unhandled rejection. The empty-content guard runs *before* any fetch in both branches.
- **Degraded-aware insight:** the client can't see which provider the server used, so `extractRemote` infers it from `tokens.some(t => t.degraded)` — accurate in both Mock (degraded) and Claude (not degraded) modes without changing the Plan-5 response shape.
- **Placeholder scan / type consistency:** No TBD/TODO. `ExtractResponse` mirrors the server envelope; `extractRemote` (Task 1) is consumed by `buildFileResult` (Task 2), whose async return is awaited by `loadFile` (Task 3). `VITE_EXTRACT_URL` is written by Task 4's proxy/env and read by Task 2. Env is read untyped via `import.meta.env`, matching the existing `FilePicker` pattern.

## Next Plans (roadmap)

7. **Trust UI** — static overview view, evidence drawer (click any flag → cited transcript lines via `evidence.sourceIndices`/`quote`), per-flag degraded badge (heuristic vs LLM), speaker-review/alias UI.
