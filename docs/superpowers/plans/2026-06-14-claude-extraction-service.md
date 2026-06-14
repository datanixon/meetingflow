# Claude Extraction Service Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the thin server-side extraction service — a `POST /api/extract` endpoint that parses a transcript and runs the Plan-4 orchestrator against a real `ClaudeProvider` (Anthropic SDK, structured output), with `MockProvider` as the zero-config offline fallback — so the client (Plan 6) can call it for LLM-grade Pulse/Fracture.

**Architecture:** Reuses `src/intake` (parseTranscript) and `src/extraction` (extractWithProvider, MockProvider) unchanged. New `server/` holds: a pure `mapModelTokens` (model output → StreamToken[], filling startSec/speaker from the chunk so timing can't be hallucinated), a `ClaudeProvider` implementing the existing `ExtractionProvider` interface via `client.messages.parse()` with a Zod-constrained schema, a provider factory (env-selected, defaults to Mock when no API key), a pure request handler, and a thin Node HTTP entry. Pure pieces are TDD'd; the SDK call and HTTP server are typecheck- + manual-smoke-gated (consistent with the untested timer/IO code elsewhere).

**Tech Stack:** TypeScript, Vitest, `@anthropic-ai/sdk` + `zod` (new runtime deps), `tsx` (new dev dep, runs the TS server). Node HTTP (`node:http`).

**Spec:** `docs/superpowers/specs/2026-06-13-file-intake-extraction-design.md` (the "thin server-side extraction endpoint" + "Provider interface" + "Claude (default)" portions). Plan 4 (`extractWithProvider`, `MockProvider`, `ExtractionProvider`) is a hard dependency.

**Model facts (from the claude-api reference):** default model `claude-opus-4-8` (env-overridable via `PROVIDER_MODEL`); structured output via `client.messages.parse({ output_config: { format: zodOutputFormat(schema) } })` (import `zodOutputFormat` from `@anthropic-ai/sdk/helpers/zod`), reading `response.parsed_output`; adaptive thinking `thinking: { type: 'adaptive' }`; exact model-id string used verbatim, no date suffix.

---

## File Structure

- Modify: `package.json` — add deps (`@anthropic-ai/sdk`, `zod`), devDep (`tsx`), scripts (`server`, `typecheck:server`)
- Modify: `vite.config.ts` — broaden vitest `include` to also run `server/**/*.test.ts`
- Create: `server/tsconfig.json` — Node typecheck config for the server tree
- Create: `server/mapModelTokens.ts` — pure model-output → `StreamToken[]` mapper
- Create: `server/extractHandler.ts` — pure `handleExtract(req, provider)`
- Create: `server/providerFactory.ts` — `createProvider(env)` → Mock or Claude
- Create: `server/ClaudeProvider.ts` — `ExtractionProvider` via the Anthropic SDK (no unit test)
- Create: `server/index.ts` — Node HTTP entry (no unit test)
- Create: `server/README.md` — run + env instructions
- Modify: `.env.example` — add `ANTHROPIC_API_KEY`, `PROVIDER`, `PROVIDER_MODEL`, `PORT`
- Test: `server/mapModelTokens.test.ts`, `server/extractHandler.test.ts`, `server/providerFactory.test.ts`

---

### Task 1: Dependencies, server tsconfig, scripts, vitest include

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Create: `server/tsconfig.json`

- [ ] **Step 1: Install dependencies**

Run:
```bash
npm install @anthropic-ai/sdk zod
npm install -D tsx
```
Expected: all three resolve and install, exit 0.

- [ ] **Step 2: Add scripts**

In `package.json` `"scripts"`, add:
```json
    "server": "tsx server/index.ts",
    "typecheck:server": "tsc -p server/tsconfig.json"
```

- [ ] **Step 3: Create the server tsconfig**

Create `server/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "types": ["node"],
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true
  },
  "include": ["**/*.ts"]
}
```

- [ ] **Step 4: Broaden the vitest include to cover server tests**

In `vite.config.ts`, change the `test` block's `include` from:
```ts
    include: ['src/**/*.test.ts'],
```
to:
```ts
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
```

- [ ] **Step 5: Verify the suite still runs and nothing broke**

Run: `npm test`
Expected: PASS — existing suites green (no server tests yet).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts server/tsconfig.json
git commit -m "chore: add anthropic sdk + zod + tsx, server tsconfig, server test glob"
```

---

### Task 2: `mapModelTokens` (model output → StreamToken[])

**Files:**
- Create: `server/mapModelTokens.ts`
- Test: `server/mapModelTokens.test.ts`

- [ ] **Step 1: Write the failing test**

Create `server/mapModelTokens.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { mapModelTokens, type ModelToken } from './mapModelTokens';
import type { Utterance } from '../src/intake/types';

const chunk: Utterance[] = [
  { index: 0, speaker: 'Alice', text: 'velocity matters', startSec: 0, endSec: 2 },
  { index: 1, speaker: 'Bob', text: 'velocity differs', startSec: 2, endSec: 4 },
];

describe('mapModelTokens', () => {
  it('maps a pulse item, filling startSec from the cited utterance', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Velocity', weight: 2, sourceIndices: [1], quote: 'velocity differs' },
    ];
    const out = mapModelTokens(items, chunk);
    expect(out).toEqual([
      { kind: 'pulse', topic: 'Velocity', weight: 2, startSec: 2, evidence: { sourceIndices: [1], quote: 'velocity differs' } },
    ]);
  });

  it('maps a fracture item, filling speaker + startSec from the first cited utterance', () => {
    const items: ModelToken[] = [
      { kind: 'fracture', concept: 'Velocity', action: 'fracture', fragments: ['Alice', 'Bob'], sourceIndices: [0, 1], quote: 'velocity differs' },
    ];
    const out = mapModelTokens(items, chunk);
    expect(out[0]).toEqual({
      kind: 'fracture', concept: 'Velocity', action: 'fracture', fragments: ['Alice', 'Bob'],
      speaker: 'Alice', startSec: 0, evidence: { sourceIndices: [0, 1], quote: 'velocity differs' },
    });
  });

  it('drops an item whose first sourceIndex is not in the chunk (hallucinated reference)', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Ghost', weight: 1, sourceIndices: [99], quote: 'nope' },
    ];
    expect(mapModelTokens(items, chunk)).toEqual([]);
  });

  it('drops an item with no sourceIndices', () => {
    const items: ModelToken[] = [
      { kind: 'pulse', topic: 'Ghost', weight: 1, sourceIndices: [], quote: 'nope' },
    ];
    expect(mapModelTokens(items, chunk)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- mapModelTokens`
Expected: FAIL — `mapModelTokens` not defined.

- [ ] **Step 3: Implement mapModelTokens**

Create `server/mapModelTokens.ts`:
```ts
import type { Utterance } from '../src/intake/types';
import type { StreamToken } from '../src/sources/types';

// The shape the model returns per token (no startSec — the server fills it from
// the cited utterance so timing can't be hallucinated).
export type ModelToken =
  | { kind: 'pulse'; topic: string; weight: 1 | 2 | 3; sourceIndices: number[]; quote: string }
  | { kind: 'fracture'; concept: string; action: 'use' | 'fracture'; fragments?: string[]; sourceIndices: number[]; quote: string };

// Maps model tokens onto StreamTokens, deriving startSec (and fracture speaker)
// from the first cited utterance. Drops any token whose first cited index isn't
// in this chunk.
export function mapModelTokens(items: ModelToken[], chunk: Utterance[]): StreamToken[] {
  const byIndex = new Map(chunk.map(u => [u.index, u]));
  const out: StreamToken[] = [];

  for (const it of items) {
    const first = byIndex.get(it.sourceIndices[0]);
    if (!first) continue;
    const startSec = first.startSec ?? 0;
    const evidence = { sourceIndices: it.sourceIndices, quote: it.quote };

    if (it.kind === 'pulse') {
      out.push({ kind: 'pulse', topic: it.topic, weight: it.weight, startSec, evidence });
    } else {
      out.push({
        kind: 'fracture',
        concept: it.concept,
        action: it.action,
        fragments: it.fragments,
        speaker: first.speaker,
        startSec,
        evidence,
      });
    }
  }

  return out;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- mapModelTokens`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add server/mapModelTokens.ts server/mapModelTokens.test.ts
git commit -m "feat: map model token output to StreamTokens with server-filled timing"
```

---

### Task 3: `handleExtract` request handler

**Files:**
- Create: `server/extractHandler.ts`
- Test: `server/extractHandler.test.ts`

- [ ] **Step 1: Write the failing test**

Create `server/extractHandler.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { handleExtract } from './extractHandler';
import { MockProvider } from '../src/extraction';

describe('handleExtract', () => {
  it('parses + extracts a transcript into an ExtractionResult', async () => {
    const res = await handleExtract(
      { filename: 'standup.txt', content: 'Alice: velocity means roadmap\nBob: velocity means quality' },
      new MockProvider(),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.context.participants.map(p => p.id)).toEqual(['Alice', 'Bob']);
      expect(res.result.tokens.length).toBeGreaterThan(0);
    }
  });

  it('returns an error for empty content', async () => {
    const res = await handleExtract({ filename: 'x.txt', content: '   ' }, new MockProvider());
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });

  it('returns an error for content with no parseable utterances', async () => {
    const res = await handleExtract({ filename: 'x.vtt', content: 'WEBVTT\n\nNOTE only' }, new MockProvider());
    expect(res).toEqual({ ok: false, error: 'No transcript content.' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- extractHandler`
Expected: FAIL — `handleExtract` not defined.

- [ ] **Step 3: Implement handleExtract**

Create `server/extractHandler.ts`:
```ts
import { parseTranscript } from '../src/intake';
import { extractWithProvider, type ExtractionProvider, type ExtractionResult } from '../src/extraction';

export interface ExtractRequest {
  filename?: string;
  content?: string;
}

export type ExtractResponse =
  | { ok: true; result: ExtractionResult }
  | { ok: false; error: string };

const NO_CONTENT = 'No transcript content.';

// Pure orchestration: validate -> parse -> run the provider-backed extractor.
// Provider is injected so this is testable with MockProvider (no network).
export async function handleExtract(
  req: ExtractRequest,
  provider: ExtractionProvider,
): Promise<ExtractResponse> {
  if (!req?.content?.trim()) return { ok: false, error: NO_CONTENT };

  const parsed = parseTranscript(req.filename ?? 'transcript.txt', req.content);
  if (parsed.utterances.length === 0) return { ok: false, error: NO_CONTENT };

  const result = await extractWithProvider(parsed, provider);
  return { ok: true, result };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- extractHandler`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add server/extractHandler.ts server/extractHandler.test.ts
git commit -m "feat: pure extract request handler (provider-injected)"
```

---

### Task 4: `ClaudeProvider` (Anthropic SDK)

**Files:**
- Create: `server/ClaudeProvider.ts`

Integration code (real API call) — no unit test, consistent with the untested IO code in this repo. Verified by `npm run typecheck:server` here and the manual curl smoke in Task 7. Its only non-trivial pure logic (`mapModelTokens`) is already tested.

- [ ] **Step 1: Implement ClaudeProvider**

Create `server/ClaudeProvider.ts`:
```ts
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { ExtractionProvider, ProviderKind } from '../src/extraction';
import type { Utterance } from '../src/intake/types';
import type { StreamToken } from '../src/sources/types';
import { mapModelTokens, type ModelToken } from './mapModelTokens';

const PulseItem = z.object({
  kind: z.literal('pulse'),
  topic: z.string(),
  weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sourceIndices: z.array(z.number()),
  quote: z.string(),
});

const FractureItem = z.object({
  kind: z.literal('fracture'),
  concept: z.string(),
  action: z.enum(['use', 'fracture']),
  fragments: z.array(z.string()).optional(),
  sourceIndices: z.array(z.number()),
  quote: z.string(),
});

const OutputSchema = z.object({
  tokens: z.array(z.discriminatedUnion('kind', [PulseItem, FractureItem])),
});

const SYSTEM = `You analyze meeting transcripts for two signals.

PULSE (topic allocation): when an utterance is substantively about a topic, emit
a pulse token. "topic" is a short Title Case noun phrase (e.g. "Roadmap",
"Hiring"). "weight" is 1-3 by how central the topic is to that utterance.

FRACTURE (concept divergence): when two or more speakers use the SAME term to
mean DIFFERENT things, emit a fracture. Emit action "use" on a concept's first
notable mention, and action "fracture" when a later speaker uses it divergently
("fragments" = the disagreeing speaker names, in order). Only flag genuine
divergence, not mere repetition.

For every token: "sourceIndices" are the [n] indices of the utterances it is
based on (a fracture cites at least the two divergent utterances), and "quote"
is a short verbatim snippet from the primary utterance. Do not invent indices or
quotes. Omit weak or speculative signals. Return an empty token list if nothing
clearly qualifies.`;

export class ClaudeProvider implements ExtractionProvider {
  constructor(private apiKey: string, private model: string) {}

  async extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]> {
    const client = new Anthropic({ apiKey: this.apiKey });
    const transcript = chunk.map(u => `[${u.index}] ${u.speaker}: ${u.text}`).join('\n');

    const response = await client.messages.parse({
      model: this.model,
      max_tokens: 8000,
      thinking: { type: 'adaptive' },
      output_config: { format: zodOutputFormat(OutputSchema) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Extract ${kinds.join(' and ')} tokens from these utterances:\n\n${transcript}`,
        },
      ],
    });

    const items = (response.parsed_output?.tokens ?? []) as ModelToken[];
    return mapModelTokens(items, chunk);
  }
}
```

- [ ] **Step 2: Typecheck the server tree**

Run: `npm run typecheck:server`
Expected: exits 0. (If the SDK's `messages.parse` / `zodOutputFormat` types differ in the installed version, adjust the call to match the installed SDK's signature — do NOT change the model id or the schema shape. Confirm against the installed `@anthropic-ai/sdk` types, not from memory.)

- [ ] **Step 3: Commit**

```bash
git add server/ClaudeProvider.ts
git commit -m "feat: ClaudeProvider — structured Pulse/Fracture extraction via Anthropic SDK"
```

---

### Task 5: `createProvider` factory

**Files:**
- Create: `server/providerFactory.ts`
- Test: `server/providerFactory.test.ts`

- [ ] **Step 1: Write the failing test**

Create `server/providerFactory.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createProvider } from './providerFactory';
import { MockProvider } from '../src/extraction';
import { ClaudeProvider } from './ClaudeProvider';

describe('createProvider', () => {
  it('returns MockProvider when PROVIDER is mock', () => {
    expect(createProvider({ PROVIDER: 'mock', ANTHROPIC_API_KEY: 'sk-x' })).toBeInstanceOf(MockProvider);
  });

  it('returns MockProvider when no API key is configured (offline default)', () => {
    expect(createProvider({})).toBeInstanceOf(MockProvider);
  });

  it('returns ClaudeProvider when an API key is present and PROVIDER is not mock', () => {
    expect(createProvider({ ANTHROPIC_API_KEY: 'sk-x' })).toBeInstanceOf(ClaudeProvider);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- providerFactory`
Expected: FAIL — `createProvider` not defined.

- [ ] **Step 3: Implement providerFactory**

Create `server/providerFactory.ts`:
```ts
import { MockProvider, type ExtractionProvider } from '../src/extraction';
import { ClaudeProvider } from './ClaudeProvider';

export interface ProviderEnv {
  PROVIDER?: string;
  ANTHROPIC_API_KEY?: string;
  PROVIDER_MODEL?: string;
}

// Selects the extraction provider from env. Defaults to the offline MockProvider
// when explicitly requested or when no Anthropic API key is configured, so the
// service runs zero-config; uses ClaudeProvider when a key is present.
export function createProvider(env: ProviderEnv): ExtractionProvider {
  if (env.PROVIDER === 'mock' || !env.ANTHROPIC_API_KEY) {
    return new MockProvider();
  }
  return new ClaudeProvider(env.ANTHROPIC_API_KEY, env.PROVIDER_MODEL ?? 'claude-opus-4-8');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- providerFactory`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add server/providerFactory.ts server/providerFactory.test.ts
git commit -m "feat: env-selected provider factory (Mock default, Claude with key)"
```

---

### Task 6: HTTP entry (`server/index.ts`)

**Files:**
- Create: `server/index.ts`

No unit test (HTTP IO). Verified by `npm run typecheck:server` and the Task 7 manual smoke.

- [ ] **Step 1: Implement the server entry**

Create `server/index.ts`:
```ts
import { createServer } from 'node:http';
import { handleExtract } from './extractHandler';
import { createProvider } from './providerFactory';

const PORT = Number(process.env.PORT ?? 8787);
const provider = createProvider(process.env);

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  if (req.method !== 'POST' || !req.url?.startsWith('/api/extract')) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    return;
  }

  let body = '';
  for await (const chunk of req) body += chunk;

  try {
    const payload = body ? JSON.parse(body) : {};
    const result = await handleExtract(payload, provider);
    res.writeHead(result.ok ? 200 : 400, { 'content-type': 'application/json' });
    res.end(JSON.stringify(result));
  } catch (err) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'server error' }));
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[extract] listening on http://localhost:${PORT}/api/extract`);
});
```

- [ ] **Step 2: Typecheck the server tree**

Run: `npm run typecheck:server`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add server/index.ts
git commit -m "feat: thin /api/extract HTTP entry"
```

---

### Task 7: Env, docs, and manual smoke

**Files:**
- Modify: `.env.example`
- Create: `server/README.md`

- [ ] **Step 1: Extend `.env.example`**

Append to `.env.example`:
```sh
# --- Extraction service (server/) ---
# Leave ANTHROPIC_API_KEY unset (or PROVIDER=mock) to run the offline MockProvider.
ANTHROPIC_API_KEY=
PROVIDER=
PROVIDER_MODEL=claude-opus-4-8
PORT=8787
```

- [ ] **Step 2: Write the server README**

Create `server/README.md`:
```markdown
# Extraction service

A thin `POST /api/extract` endpoint that turns a transcript into an
`ExtractionResult` (the same shape the offline path produces), using Claude for
Pulse/Fracture when an API key is present.

## Run

```sh
# Offline (MockProvider) — zero config:
npm run server

# LLM-backed (Claude):
ANTHROPIC_API_KEY=sk-ant-... npm run server
```

Env: `ANTHROPIC_API_KEY` (enables Claude), `PROVIDER=mock` (force offline),
`PROVIDER_MODEL` (default `claude-opus-4-8`), `PORT` (default `8787`).

## Request

```sh
curl -s localhost:8787/api/extract -H 'content-type: application/json' \
  -d '{"filename":"a.txt","content":"Alice: velocity means roadmap\nBob: velocity means quality"}'
```

Response: `{ "ok": true, "result": { "context": {...}, "tokens": [...] } }` or
`{ "ok": false, "error": "..." }`.

The client (file mode) calls this endpoint when `VITE_EXTRACT_URL` is set, and
falls back to fully-offline heuristic extraction otherwise.
```

- [ ] **Step 3: Full verification**

Run: `npm test`
Expected: PASS — all suites green (intake + extraction + server).
Run: `npm run typecheck:server` and `npx tsc -b`
Expected: both exit 0.

- [ ] **Step 4: Manual smoke (offline MockProvider — no key needed)**

Run the server in one shell:
```bash
npm run server
```
In another shell:
```bash
curl -s localhost:8787/api/extract -H 'content-type: application/json' \
  -d '{"filename":"a.txt","content":"Alice: velocity means the roadmap\nBob: velocity means code quality"}'
```
Expected: a JSON body with `"ok":true` and a `result` containing `context.participants` (Alice, Bob) and a non-empty `tokens` array. Also verify the empty-content path:
```bash
curl -s localhost:8787/api/extract -H 'content-type: application/json' -d '{"content":"  "}'
```
Expected: `{"ok":false,"error":"No transcript content."}`. Stop the server (Ctrl-C).

(Optional, costs tokens: re-run the server with a real `ANTHROPIC_API_KEY` and the same curl to confirm Claude-backed extraction returns pulse/fracture tokens.)

- [ ] **Step 5: Commit**

```bash
git add .env.example server/README.md
git commit -m "docs: extraction service env + README"
```

---

## Self-Review Notes

- **Spec coverage:** Implements the spec's "thin server-side extraction endpoint", the Claude provider (default model, structured output), and the offline fallback at the *server* layer (MockProvider when no key). The pluggable-provider seam is the existing `ExtractionProvider` interface — Azure/Bedrock/local providers are additional `server/*Provider.ts` files slotting into `createProvider` later (out of scope here). Chunking, overlap dedupe, and evidence validation already live in `extractWithProvider` (Plan 4) and run unchanged server-side. The **client** wiring (`VITE_EXTRACT_URL`, `extractRemote`, async `buildFileResult`/`loadFile`, Vite `/api` proxy) is Plan 6; the Trust UI is Plan 7.
- **Testability:** The two pieces with real logic (`mapModelTokens`, `handleExtract`) and the factory selection are TDD'd against `MockProvider` with no network. `ClaudeProvider` (SDK call) and `server/index.ts` (HTTP) are typecheck- + manual-smoke-gated, matching how `FileSource`/`LiveAudioSource` are handled elsewhere.
- **Timing integrity:** the model never supplies `startSec` — `mapModelTokens` derives it (and the fracture `speaker`) from the cited chunk utterance, so model timing errors can't corrupt the timeline; tokens citing out-of-chunk indices are dropped.
- **Placeholder scan / type consistency:** No TBD/TODO. `ModelToken` (Task 2) is consumed by `ClaudeProvider` (Task 4); `ExtractRequest`/`ExtractResponse` (Task 3) are consumed by `server/index.ts` (Task 6); `createProvider` (Task 5) returns the `ExtractionProvider` that `handleExtract` takes. The model id string `claude-opus-4-8` is used verbatim.

## Next Plans (roadmap)

6. **Client wiring** — `extractRemote` (POST to the endpoint), make `buildFileResult`/`loadFile`/`TranscriptPicker` async, call the backend when `VITE_EXTRACT_URL` is set and fall back to `HeuristicExtractor` otherwise, Vite `/api` proxy + env, README quickstart update.
7. **Trust UI** — static overview view, evidence drawer (click any flag → cited transcript lines), per-flag degraded badge (heuristic vs LLM), speaker-review/alias UI.
