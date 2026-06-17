# Live Transcript Panel — Design

**Date:** 2026-06-17
**Status:** Approved (brainstorm), pending implementation plan

## Overview

During replay, the app currently surfaces only a one-line strip under each
visualization (`tooltipRef`) showing hover/event text. There is unused screen
space. This feature adds a **live transcript panel** in a right-hand rail,
beside every lens (River Delta / Pulse / Fracture Map), that scrolls and
highlights the line at the current playback moment. Clicking a line opens the
existing Evidence drawer.

The panel works in both intake modes that replay:

- **File mode** — shows the real spoken utterances (the actual transcript).
- **Scenario mode** — shows the synthetic event log (token labels + type tags),
  since scenarios have no underlying words.

It is the same panel across all three lenses, and is hidden in Overview view.

## Goals

- A transcript/event feed that runs in sync with replay for any lens, both modes.
- Reuse existing infrastructure: store token buffers, `utterances`, `elapsedSec`,
  `showEvidence`/`EvidenceDrawer`. **No store schema changes.**
- Pure, testable derivation of the feed (TDD per repo conventions).

## Non-goals (YAGNI)

- Seeking playback by clicking a line (sources have no `seek()` — out of scope).
- Transcript search / filter.
- List virtualization (scenarios ~25 lines; files typically hundreds — acceptable
  without virtualization; revisit only if a real transcript causes scroll jank).
- Showing un-emitted "future" lines in scenario mode (store holds only emitted
  tokens). File mode naturally shows the full transcript because all utterances
  are already in the store.

## Layout (Option A — approved)

Right rail, vertical stack, within the existing `max-w-[1200px]` content column:

```
[ viz column (flex-1) ]  [ right rail ~300px ]
                          ┌─────────────────┐
                          │ TRANSCRIPT       │ ← flex-1, scrolls, autoscroll
                          │  (current=gold)  │
                          ├─────────────────┤
                          │ Analytics        │ ← existing renderSidebar() content
                          └─────────────────┘
```

- Rail width ~300px (transcript needs a touch more than today's 260px to read).
  At the 1200px cap: viz ≈ 836px → SVG height ≈ 488px. Fits.
- Transcript area: `flex-1 min-h-0 overflow-y-auto`; analytics sits below at
  natural height. Rail height tracks the viz height.
- The existing per-viz hover strip (`tooltipRef`) stays — it still shows
  hover-specific node detail; the panel is the running feed.

## Data model

A pure module derives a uniform entry list the panel renders:

```ts
// src/transcript/buildTranscript.ts
export interface TranscriptEntry {
  key: string;            // stable React key
  timeSec?: number;       // MM:SS stamp; omit/hide when the source has no timing
  speaker?: string;       // resolved display name (undefined for topic-only pulse)
  text: string;           // utterance text OR humanized token label
  tag?: string;           // e.g. "new", "build→Alex", "redirect", "fracture"
  token: StreamToken;     // the token to pass to showEvidence on click
  cited?: boolean;        // file mode: is this line cited by the current token?
}
```

### Derivation

**Scenario mode** — `buildScenarioTranscript(tokens, participants)`:
- Input = the merged emitted token buffers (`riverTokens` ∪ `pulseTokens` ∪
  `fractureTokens`), sorted by `startSec`.
- One entry per token. `text` = humanized label:
  - river: `token.label`, tag = `new` | `build→{targetSpeaker}` | `redirect`
  - pulse: `token.topic` (+ `marker` if present), tag = weight
  - fracture: `token.meaning ?? token.concept`, tag = `token.action`
- `speaker` resolved via participants map (river/fracture have `speaker`; pulse
  may not).
- Reveal-as-emitted: the buffer only grows as replay fires tokens, so the feed
  naturally reveals line-by-line. The **last** entry is "current".

**File mode** — `buildFileTranscript(utterances, tokens, currentToken)`:
- Input = the full `utterances` array (already in the store).
- One entry per utterance: `text` = `utterance.text`, `speaker` =
  `utterance.speaker`, `timeSec` = `utterance.startSec` (may be undefined).
- `token` for click = the analysis token whose `evidence.sourceIndices` include
  this utterance's index (first match), if any. Lines with no citing token are
  not clickable.
- `cited` = true when this utterance index is in the **most recently emitted
  token**'s `evidence.sourceIndices`. The current/highlight set is driven by token
  emission, not by `utterance.startSec` — this works even for `.txt`/`.md` files
  that carry no real timing.

### Synthetic evidence (keeps EvidenceDrawer unchanged)

`EvidenceDrawer` reads `evidenceFor.evidence`. Scenario tokens have no
`evidence`. So when building a scenario entry's clickable `token`, attach a
synthetic `evidence: { sourceIndices: [], quote: text }`. The drawer then shows
the event label as its quote and an empty cited-lines list (correct — scenarios
have no source). File-mode entries already point at real tokens with real
evidence.

## Sync / highlight behavior

- **Current line:** gold background + accent left-border.
  - Scenario: the last entry in the (growing) list.
  - File: every entry with `cited === true` (the lines the latest token cites).
- **Autoscroll:** when the current line changes, `scrollIntoView({ block:
  'nearest' })` on the panel's scroll container (not the window).
- Subscribes to `elapsedSec` (scenario reveal) and the active token buffers
  (file citation). Re-derivation is cheap; memoize on the relevant inputs.

## Click → show evidence

`onClick(entry)` → `showEvidence(entry.token)`. The existing drawer opens with
the quote and (file mode) the cited source lines highlighted. Esc / backdrop
close as today.

## Components & files

**New**
- `src/transcript/buildTranscript.ts` — pure derivation (the two builders +
  humanize/tag helpers). **TDD'd** (vitest, node env).
- `src/transcript/buildTranscript.test.ts`.
- `src/components/shared/TranscriptPanel.tsx` — thin component: selects store
  state, calls the builder, renders the scrollable list, wires click + autoscroll.

**Modified**
- `src/app/App.tsx` — restructure the main row's right side into a vertical rail:
  `TranscriptPanel` (top) over the existing analytics (`renderSidebar()` content).
  Render the panel only when `viewMode === 'replay'` and a `source` exists.

**Unchanged**
- Store, sources, EvidenceDrawer, the three viz components, D3 modules.

## Store reads (no writes added)

`mode`, `source`, `viewMode`, `activeTab`, `participants`, `utterances`,
`riverTokens`, `pulseTokens`, `fractureTokens`, `elapsedSec`, `showEvidence`.

## Testing

- **Unit (TDD):** `buildTranscript`
  - scenario: river/pulse/fracture → correct text, tag, speaker, ordering by
    `startSec`; merged multi-stream ordering; last entry is current.
  - file: utterance → entry mapping; `token` resolved from citing token's
    `sourceIndices`; `cited` set from a given "current token"; untimed files still
    produce entries.
  - synthetic evidence attached to scenario entry tokens.
- **Manual / Playwright smoke:** panel renders in the right rail for each lens;
  current line highlights and autoscrolls during replay; click opens the drawer;
  panel hidden in Overview; layout holds at 1024px and 1920px (no overflow / no
  bottom cutoff).

## Edge cases

- Empty buffers / no utterances yet → empty panel with a muted placeholder.
- Pulse tokens with no speaker → omit the speaker span.
- File with no timing (`hasRealTiming === false`) → highlight driven by token
  citation (handled by design); the time stamp is hidden when `startSec` is
  undefined.
- Lens switch mid-replay → file-mode feed is lens-independent (same utterances);
  scenario feed reflects whatever streams that scenario emits.
- Long real transcript → no virtualization (non-goal); autoscroll uses
  `block:'nearest'` to avoid scroll fights.
```
