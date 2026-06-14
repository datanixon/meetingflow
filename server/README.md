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
