# MeetingFlow — Milestone Detail (the thread collection)

The audit trail behind `repo-events.jsonl`. Every number here is summed directly from `git log --no-merges --numstat` on the default branch and is reproducible (see `README.md` → *Validate*). Commit counts are non-overlapping: **each of the 153 non-merge commits is assigned to exactly one milestone**, so milestone insertions/deletions sum to the repository total with no double-counting.

**Repo span:** 2026-06-12 → 2026-06-21 (9 days). **Non-merge commits:** 153 (+ 18 merge commits = 171 on HEAD). **Total line churn:** +30,505 / −1,155 = 31,660.

---

## Zero-build lens prototypes + React/TS app scaffold

`git:meetingflow:simulator-prototypes-and-app-scaffold` · **type:** build · **date:** 2026-06-12 · span 2026-06-12→2026-06-12

- **Metrics (exact):** 1 commits · 53 files · +11,007 / −0 · magnitude **11,007**
- **Overnight share (00:00–05:59):** 100%  _(tagged `overnight`)_
- **Path clusters:** `package-lock.json` (+4157/−0), `src/engine` (+1011/−0), `meeting-divergence-detection.html` (+767/−0), `meeting-river-delta.html` (+760/−0), `src/components` (+696/−0), `src/viz` (+696/−0)
- **Why these group:** A single bootstrap commit: the three zero-build HTML lens prototypes, the React/Vite app skeleton, the PRD, and the build prompt landed together as the public seed.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `7f7fc21` | 06-12 00:19 | 11007 | 0 | Initial public release |

## File intake + offline extraction pipeline

`git:meetingflow:file-intake-and-offline-extraction` · **type:** build · **date:** 2026-06-13 · span 2026-06-13→2026-06-13

- **Metrics (exact):** 35 commits · 44 files · +3,812 / −69 · magnitude **3,881**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+2263/−4), `src/extraction` (+538/−43), `package-lock.json` (+364/−1), `src/intake` (+337/−6), `src/sources` (+196/−3), `src/components` (+66/−2)
- **Why these group:** All 06-13 evening work on the transcript→token path: parse → canonical Utterance → heuristic extractors → FileSource replay. Grouped by the src/intake + src/extraction + src/sources paths and a single continuous build session.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `ce093cd` | 06-13 19:36 | 2 | 2 | Fix outdated repo name in README Quickstart |
| `805f36c` | 06-13 20:01 | 194 | 0 | Add design spec: file intake & extraction engine |
| `54787b0` | 06-13 20:03 | 34 | 4 | Add no-LLM offline fallback to file-intake design |
| `3238a7a` | 06-13 20:08 | 622 | 0 | Add implementation plan: file intake foundation |
| `0d76a56` | 06-13 20:12 | 374 | 3 | chore: add vitest test runner |
| `15cd4e8` | 06-13 20:13 | 78 | 0 | feat: canonical Utterance model + plain-text transcript parser |
| `b3bad2a` | 06-13 20:16 | 14 | 2 | refactor: dedupe speaker trim + cover Unknown-continuation and CRLF |
| `c85c577` | 06-13 20:18 | 118 | 0 | feat: VTT/SRT cue parser with timestamp handling |
| `8851a94` | 06-13 20:21 | 8 | 1 | test: cover multi-line cue body; normalize all commas in timestamp |
| `0b8e922` | 06-13 20:22 | 38 | 0 | feat: synthesize timeline for untimed transcripts |
| `43d9e86` | 06-13 20:24 | 66 | 0 | feat: transcript format detection and dispatch |
| `54a22aa` | 06-13 20:27 | 7 | 2 | fix: derive hasRealTiming from format; cover SRT sniff + contiguous timing |
| `e8199ad` | 06-13 20:28 | 8 | 1 | feat: intake module barrel export |
| `d06e42a` | 06-13 21:47 | 805 | 0 | Add implementation plan: offline extraction engine (Plan 2) |
| `507b62b` | 06-13 21:54 | 11 | 0 | feat: add optional evidence + degraded fields to stream tokens |
| `2d6cbc7` | 06-13 21:55 | 35 | 0 | feat: content-word tokenizer for extraction |
| `3598d49` | 06-13 21:57 | 113 | 0 | feat: heuristic river (participation) extractor |
| `e9be1c5` | 06-13 22:04 | 7 | 10 | refactor: fix river redirect cues and self-target edge |
| `f743059` | 06-13 22:06 | 124 | 3 | feat: heuristic topic (pulse) extractor + PulseWeight alias |
| `4fb26bb` | 06-13 22:13 | 8 | 7 | refactor: cache tokenization and drop redundant topic label map |
| `8b205ff` | 06-13 22:14 | 127 | 0 | feat: heuristic concept-divergence (fracture) extractor |
| `36f5a5e` | 06-13 22:25 | 9 | 14 | refactor: share cap helper and drop redundant concept freq filter |
| `244ce47` | 06-13 22:27 | 101 | 0 | feat: HeuristicExtractor aggregating river/pulse/fracture into ExtractionResult |
| `c47c30e` | 06-13 22:34 | 8 | 6 | test: tighten HeuristicExtractor integration assertions |
| `b176fb2` | 06-13 22:46 | 11 | 6 | fix: river token ids for arc rendering; align fracture evidence; cache concept tokenization |
| `2f919bc` | 06-13 23:06 | 608 | 0 | Add implementation plan: file source + app wiring (Plan 3) |
| `d459143` | 06-13 23:13 | 30 | 0 | feat: dueUntil timeline scheduling helper for file replay |
| `ed035ca` | 06-13 23:15 | 37 | 0 | feat: buildFileResult glue (parse + extract + title) |
| `6691921` | 06-13 23:21 | 8 | 1 | refactor: clearer empty-transcript guard and message |
| `0b7d7d1` | 06-13 23:22 | 108 | 0 | feat: FileSource replays an ExtractionResult on a startSec timeline |
| `a73369f` | 06-13 23:24 | 14 | 1 | feat: file source mode + loadFile store action |
| `d8c5e49` | 06-13 23:25 | 59 | 0 | feat: TranscriptPicker intake component for file mode |
| `1ba406e` | 06-13 23:26 | 8 | 3 | feat: wire file mode into Header and App |
| `7a79c64` | 06-13 23:26 | 10 | 0 | chore: sample transcript for file-mode smoke testing |
| `9051368` | 06-13 23:36 | 8 | 3 | fix: clean replay after completion; keep filename on failed reload; size guard; drop caveat from description |

## LLM extraction: provider core + Claude service + client wiring

`git:meetingflow:llm-extraction-core-and-claude-service` · **type:** build · **date:** 2026-06-14 · span 2026-06-14→2026-06-14

- **Metrics (exact):** 32 commits · 43 files · +3,785 / −45 · magnitude **3,830**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+2105/−0), `package-lock.json` (+580/−4), `src/extraction` (+517/−11), `server` (+353/−8), `src/sources` (+177/−14), `README.md` (+15/−0)
- **Why these group:** The 06-14 morning block that adds the optional LLM path end-to-end: provider interface + chunk/validate/dedupe (src/extraction), the server/ service, and the client extractRemote wiring. Three sequenced plans (4/5/6) executed back-to-back.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `ff92470` | 06-14 06:33 | 835 | 0 | Add implementation plan: LLM extraction core (Plan 4) |
| `b98732e` | 06-14 06:36 | 18 | 6 | refactor: share shortLabel helper from tokenize |
| `591fc53` | 06-14 06:37 | 15 | 0 | feat: ExtractionProvider interface |
| `770fb36` | 06-14 06:38 | 55 | 0 | feat: chunkUtterances overlapping windows |
| `1000d11` | 06-14 06:39 | 54 | 0 | feat: validateTokens evidence-mandatory filter |
| `e68f2f3` | 06-14 06:41 | 55 | 0 | feat: dedupeTokens cross-chunk dedupe |
| `3778751` | 06-14 06:43 | 77 | 0 | feat: build Topic/Concept context lists from provider tokens |
| `9260ccb` | 06-14 06:54 | 233 | 1 | feat: extractWithProvider orchestrator + MockProvider + barrel exports |
| `722f211` | 06-14 07:01 | 2 | 3 | fix: give each MockProvider token its own evidence object |
| `d73d52a` | 06-14 07:09 | 8 | 1 | fix: order-insensitive fracture dedup key |
| `aa91364` | 06-14 07:29 | 652 | 0 | Add implementation plan: Claude extraction service (Plan 5) |
| `1c0504c` | 06-14 07:33 | 71 | 0 | docs: session handoff for Plan 5 execution |
| `1d9bbae` | 06-14 07:35 | 601 | 6 | chore: add anthropic sdk + zod + tsx, server tsconfig, server test glob |
| `b3f8f5a` | 06-14 07:37 | 84 | 0 | feat: map model token output to StreamTokens with server-filled timing |
| `ff9f8e8` | 06-14 07:44 | 9 | 0 | test: cover startSec fallback for untimed utterances in mapModelTokens |
| `b6c47dc` | 06-14 07:45 | 55 | 0 | feat: pure extract request handler (provider-injected) |
| `2ccf91b` | 06-14 07:53 | 72 | 0 | feat: ClaudeProvider — structured Pulse/Fracture extraction via Anthropic SDK |
| `f1f05dc` | 06-14 07:54 | 36 | 0 | feat: env-selected provider factory (Mock default, Claude with key) |
| `ee9d09e` | 06-14 07:56 | 38 | 0 | feat: thin /api/extract HTTP entry |
| `f3f110a` | 06-14 07:57 | 38 | 0 | docs: extraction service env + README |
| `6fb3994` | 06-14 08:06 | 14 | 8 | harden: fix PORT empty-string, CORS methods, stream-read in try, reuse Anthropic client |
| `014178b` | 06-14 08:22 | 547 | 0 | docs: add implementation plan for client extraction wiring (Plan 6) |
| `96a25da` | 06-14 08:24 | 99 | 0 | feat: extractRemote — POST transcript to extraction endpoint, unwrap result |
| `94fd9e0` | 06-14 08:27 | 10 | 1 | test: cover the json-parse-failure branch in extractRemote |
| `b4cdc09` | 06-14 08:30 | 54 | 12 | feat: async buildFileResult — remote extraction when VITE_EXTRACT_URL set, heuristic otherwise |
| `26e9a51` | 06-14 08:31 | 1 | 1 | fix: cast non-overlapping mock Response through unknown (tsc -b) |
| `679f70c` | 06-14 08:38 | 9 | 1 | harden: reject malformed extract envelope missing result.context |
| `87d9875` | 06-14 08:39 | 6 | 2 | feat: Extracting… busy state on TranscriptPicker during async extraction |
| `f75bc8b` | 06-14 08:39 | 11 | 0 | feat: vite /api dev proxy + VITE_EXTRACT_URL example |
| `6078474` | 06-14 08:47 | 15 | 0 | docs: quickstart note for optional LLM-grade File extraction |
| `e7a7679` | 06-14 08:47 | 3 | 0 | chore: gitignore playwright-mcp smoke artifacts |
| `c774040` | 06-14 08:53 | 8 | 3 | harden: reject extract envelope whose result lacks a tokens array |

## Trust UI: post-run overview + click-to-evidence drawer

`git:meetingflow:trust-ui-overview-and-evidence-drawer` · **type:** build · **date:** 2026-06-14 · span 2026-06-14→2026-06-14

- **Metrics (exact):** 11 commits · 22 files · +1,792 / −66 · magnitude **1,858**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+1199/−46), `src/overview` (+262/−0), `src/components` (+227/−9), `src/app` (+31/−5), `src/store` (+30/−0), `src/extraction` (+25/−3)
- **Why these group:** The 06-14 midday Plan-7 block: src/overview derivations + the overview view, evidence drawer, and degraded badge. Grouped by the overview/evidence deliverable.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `8968a9b` | 06-14 11:39 | 136 | 0 | docs: Trust UI design spec (Plan 7) |
| `4c208ad` | 06-14 11:46 | 969 | 0 | docs: add Trust UI implementation plan (Plan 7) |
| `cf8d7eb` | 06-14 11:51 | 26 | 3 | feat: carry raw utterances on ExtractionResult for evidence display |
| `912eab1` | 06-14 11:58 | 16 | 3 | harden: validate utterances at the extract trust boundary + fixture parity |
| `aa4d343` | 06-14 11:59 | 28 | 0 | feat: store utterances + viewMode + evidenceFor for the Trust UI |
| `9e5eee3` | 06-14 12:03 | 262 | 0 | feat: pure overview derivations + evidence line mapping |
| `69e91fd` | 06-14 12:05 | 31 | 4 | feat: degraded (heuristic — no LLM) badge on Pulse + Fracture sidebars |
| `ccb30b0` | 06-14 12:06 | 101 | 0 | feat: evidence drawer — cited transcript lines for any flag |
| `e8f01f1` | 06-14 12:07 | 118 | 1 | feat: static overview view + Replay/Overview toggle |
| `c2548cd` | 06-14 12:21 | 11 | 9 | harden: reset trust state on stop, overview wins over tab guard, drawer findIndex, assert server utterances |
| `bfe2c1d` | 06-14 12:29 | 94 | 46 | docs: refresh handoff — Plans 5-7 complete, Plan 8 (speaker review) next |

## Speaker review & normalization (pre-extraction)

`git:meetingflow:speaker-review-normalization` · **type:** build · **date:** 2026-06-14 · span 2026-06-14→2026-06-14

- **Metrics (exact):** 13 commits · 23 files · +1,785 / −388 · magnitude **2,173**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+1052/−39), `PRD.md` (+221/−313), `src/components` (+153/−7), `src/intake` (+142/−0), `src/store` (+64/−5), `README.md` (+41/−10)
- **Why these group:** The 06-14 afternoon Plan-8 block: suggestAliases + normalizeUtterances (src/intake) and the SpeakerReview component, plus the doc commit bringing PRD/README current with the finished pivot.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `dd2a70b` | 06-14 12:43 | 141 | 0 | docs: Speaker review / alias design spec (Plan 8) |
| `e58857e` | 06-14 12:56 | 880 | 0 | docs: add Speaker review / alias implementation plan (Plan 8) |
| `9ea9e78` | 06-14 12:59 | 93 | 0 | feat: suggestAliases — heuristic speaker-merge grouping |
| `80eb427` | 06-14 13:03 | 49 | 0 | feat: normalizeUtterances — apply alias/exclude plan, re-index |
| `9c635ac` | 06-14 13:05 | 43 | 6 | feat: buildFileResult + extractRemote carry an optional normalization plan |
| `196eeff` | 06-14 13:08 | 32 | 3 | feat: server applies the normalization plan before extraction |
| `2178835` | 06-14 13:10 | 53 | 4 | feat: store parse/review/confirm flow replacing atomic loadFile |
| `c92e401` | 06-14 13:11 | 147 | 0 | feat: SpeakerReview — merge/rename/exclude speakers before analysis |
| `0a4aa73` | 06-14 13:12 | 8 | 2 | feat: TranscriptPicker uses parseFile; App renders SpeakerReview during review |
| `296f59e` | 06-14 13:22 | 6 | 0 | test: dupe-speaker fixture + verify speaker review end-to-end |
| `0ea81bd` | 06-14 13:32 | 17 | 7 | harden: remount review on re-pick, store-driven picker filename, clear pending on auto-confirm failure |
| `4b32f6d` | 06-14 13:34 | 31 | 39 | docs: handoff — Plan 8 complete, no planned work remaining |
| `808162d` | 06-14 19:49 | 285 | 327 | docs: bring PRD + README + CLAUDE.md current with the transcript-analyzer pivot |

## Truth Layer design system + four-theme switching

`git:meetingflow:truth-layer-design-system-theming` · **type:** design · **date:** 2026-06-17 · span 2026-06-16→2026-06-17

- **Metrics (exact):** 4 commits · 37 files · +1,004 / −345 · magnitude **1,349**
- **Overnight share (00:00–05:59):** 25%
- **Path clusters:** `src/components` (+505/−216), `src/styles` (+191/−59), `src/viz` (+108/−53), `src/overview` (+122/−0), `src/store` (+55/−0), `src/app` (+19/−14)
- **Why these group:** The 06-16→17 visual-identity burst: design tokens, four-theme switching, lens palette swap, and the Horizon mark. A distinct effort after a two-day gap, touching components + styles + viz broadly.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `2bf2f8c` | 06-16 12:49 | 294 | 19 | Truth Layer tokens + four-theme switching |
| `628f349` | 06-16 13:27 | 651 | 285 | Restyle components to Truth Layer tokens + swap lens palettes |
| `2df7fbc` | 06-16 13:37 | 42 | 7 | Add Horizon mark + loaded-source chip to header |
| `8d3a151` | 06-17 02:01 | 17 | 34 | Fix Tailwind v4 utilities being overridden by unlayered reset |

## Legibility wave: live transcript panel + per-lens legends

`git:meetingflow:legibility-transcript-panel-and-legends` · **type:** build · **date:** 2026-06-17 · span 2026-06-17→2026-06-17

- **Metrics (exact):** 14 commits · 21 files · +1,751 / −31 · magnitude **1,782**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+1208/−0), `src/components` (+303/−16), `src/transcript` (+178/−2), `src/store` (+35/−2), `src/app` (+24/−11), `.gitignore` (+3/−0)
- **Why these group:** The 06-17 'make it readable' work: the live transcript panel (src/transcript builders + component) and the per-lens 'how to read this' legends. Two same-day specs/plans toward one legibility goal.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `d785fa5` | 06-17 07:05 | 179 | 0 | docs: spec for live transcript panel |
| `d643af9` | 06-17 07:09 | 571 | 0 | docs: implementation plan for live transcript panel |
| `259821e` | 06-17 07:12 | 117 | 0 | feat: scenario transcript builder for the live transcript panel |
| `4a32217` | 06-17 07:15 | 1 | 1 | fix: non-null assert token in transcript test to satisfy strict typecheck |
| `3ace803` | 06-17 07:38 | 60 | 1 | feat: file transcript builder (utterances + token citation) |
| `8708c67` | 06-17 07:40 | 108 | 0 | feat: TranscriptPanel component |
| `d40c6b1` | 06-17 07:41 | 23 | 10 | feat: stack transcript panel over analytics in the right rail |
| `a59917a` | 06-17 07:45 | 7 | 5 | fix: cap content width + bound viz height so visuals stop overflowing |
| `0dbb7dc` | 06-17 08:18 | 64 | 14 | fix: honest heuristic mode + post-hoc framing (audit tier 1) |
| `70e127f` | 06-17 08:43 | 76 | 0 | docs: spec for per-lens "how to read this" legend |
| `fd67c6d` | 06-17 13:15 | 385 | 0 | docs: implementation plan for per-lens legend |
| `0d5d5d5` | 06-17 17:28 | 31 | 0 | feat: LegendKey component for per-lens legends |
| `4bdbc9b` | 06-17 17:28 | 120 | 0 | feat: per-lens legend entries + glyphs |
| `cc72f21` | 06-17 17:29 | 9 | 0 | feat: show per-lens how-to-read key in each sidebar |

## Honest heuristic signals: River influence + Fracture precision

`git:meetingflow:honest-heuristic-signals-river-fracture` · **type:** refactor · **date:** 2026-06-18 · span 2026-06-18→2026-06-18

- **Metrics (exact):** 10 commits · 16 files · +996 / −21 · magnitude **1,017**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+841/−0), `src/viz` (+71/−9), `src/extraction` (+55/−7), `src/components` (+29/−5)
- **Why these group:** The 06-18 precision pass (issues #4/#5): River reframed as an honest talk-time read and Fracture gated behind a real disagreement cue. Reworking existing signals for honesty — refactor, not new surface.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `df98d9d` | 06-18 06:57 | 88 | 0 | docs: spec for honest River influence in heuristic mode (#4) |
| `12673e0` | 06-18 07:02 | 407 | 0 | docs: implementation plan for honest River influence (#4) |
| `fec103f` | 06-18 07:07 | 7 | 0 | feat: flag file-mode river tokens degraded (heuristic) (#4) |
| `302d848` | 06-18 07:08 | 60 | 0 | feat: pure riverNodeTooltip helper (mode-aware wording) (#4) |
| `6fc1cf4` | 06-18 07:09 | 11 | 9 | refactor: d3-river uses riverNodeTooltip for mode-aware tooltips (#4) |
| `b52102f` | 06-18 07:10 | 29 | 5 | feat: heuristic river legend variant + badge in sidebar (#4) |
| `f8c6bcb` | 06-18 20:44 | 86 | 0 | docs: spec for fracture disagreement-cue precision (#5) |
| `1d72821` | 06-18 21:15 | 260 | 0 | docs: implementation plan for fracture disagreement-cue precision (#5) |
| `15779d1` | 06-18 21:17 | 31 | 0 | feat: hasDisagreementCue helper for fracture precision (#5) |
| `720e507` | 06-18 21:18 | 17 | 7 | feat: fracture only on a cross-speaker disagreement cue (#5) |

## Principled overview grades + documented thresholds

`git:meetingflow:principled-overview-grades-thresholds` · **type:** build · **date:** 2026-06-19 · span 2026-06-19→2026-06-19

- **Metrics (exact):** 9 commits · 14 files · +1,333 / −77 · magnitude **1,410**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+1031/−1), `src/engine` (+220/−43), `src/overview` (+62/−26), `src/components` (+14/−5), `src/sources` (+3/−1), `src/store` (+3/−1)
- **Why these group:** The 06-19 morning block (#6): real metrics (entropy, JS divergence, normalized dominance) sourced from one documented thresholds module, replacing eyeballed cutoffs.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `9e93063` | 06-19 06:49 | 221 | 0 | docs: spec for principled overview grade + thresholds (#6) |
| `de2be89` | 06-19 06:56 | 810 | 1 | docs: implementation plan for overview grade + thresholds (#6) |
| `4aaba3f` | 06-19 07:00 | 143 | 0 | feat: pure metrics — entropy, JS divergence, relative dominance, topic drift (#6) |
| `7119fac` | 06-19 07:05 | 47 | 0 | feat: central thresholds module with documented basis (#6) |
| `5e6c60e` | 06-19 07:07 | 8 | 16 | refactor: source concept + alert constants from thresholds (#6) |
| `5990ab5` | 06-19 07:11 | 26 | 21 | feat: normalized dominance + real topic measures on engine snapshots (#6) |
| `e258387` | 06-19 07:16 | 35 | 37 | feat: overview + pulse legend use normalized dominance and real drift (#6) |
| `5aab062` | 06-19 07:19 | 18 | 0 | test: regression — near-fair share is not 'dominated' (#6) |
| `4e55ed6` | 06-19 07:28 | 25 | 2 | fix: wire topicEntropy into Pulse legend; metrics edge-case docs/tests (#6) |

## Accessibility: non-color encoding + WCAG contrast audit

`git:meetingflow:accessibility-non-color-encoding-contrast` · **type:** build · **date:** 2026-06-19 · span 2026-06-19→2026-06-19

- **Metrics (exact):** 8 commits · 15 files · +1,051 / −19 · magnitude **1,070**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+771/−0), `src/viz` (+251/−10), `src/components` (+29/−9)
- **Why these group:** The 06-19 evening block (#7): WCAG contrast math auditing all four themes + non-color identity channels (symbols, shapes, textures). Grouped by the a11y deliverable.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `15ff74c` | 06-19 21:20 | 119 | 0 | docs: spec for non-color identity channels + contrast audit (#7) |
| `2e5b254` | 06-19 21:27 | 652 | 0 | docs: implementation plan for non-color encoding + contrast (#7) |
| `5b53207` | 06-19 21:43 | 55 | 0 | feat: WCAG contrast math (relativeLuminance, contrastRatio) (#7) |
| `67f100b` | 06-19 21:46 | 75 | 0 | feat: non-color encoding channels — symbols, patterns, labelInk (#7) |
| `6de91ea` | 06-19 21:51 | 42 | 3 | test: WCAG contrast audit over the 4 themes; fix failing palette values (#7) |
| `d3e9d5b` | 06-19 21:56 | 90 | 5 | feat: Pulse bands get textures + on-band labels; legend mirrors the pattern (#7) |
| `42f2418` | 06-19 22:00 | 11 | 10 | feat: River nodes use per-speaker shapes; sidebar swatch mirrors the shape (#7) |
| `0326ec3` | 06-19 22:08 | 7 | 1 | fix: pulse legend wording + redirect glyph backdrop on shape nodes (#7) |

## 'How I built this' narrative page + viewport-bounded shell

`git:meetingflow:how-i-built-this-page-and-viewport-shell` · **type:** write · **date:** 2026-06-20 · span 2026-06-20→2026-06-20

- **Metrics (exact):** 7 commits · 8 files · +853 / −8 · magnitude **861**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+683/−0), `src/components` (+149/−3), `src/app` (+16/−5), `src/store` (+5/−0)
- **Why these group:** The 06-20 morning work (#8 about + the viewport fix): the narrative 'How I built this' page and the viewport-bounded shell so transcript/legend scroll internally.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `b116a9f` | 06-20 08:49 | 102 | 0 | docs: spec for in-app "How I built this" narrative page (#8) |
| `b28dc5d` | 06-20 08:53 | 366 | 0 | docs: implementation plan for "How I built this" page (#8) |
| `944e817` | 06-20 08:55 | 45 | 0 | feat: aboutOpen flag + header link + App gate + AboutPage stub (#8) |
| `4abcafc` | 06-20 08:56 | 120 | 3 | feat: fill 'How I built this' page content — skim + decision log (#8) |
| `91cd247` | 06-20 09:10 | 69 | 0 | docs: spec for viewport-bounded app shell (transcript UX fix) |
| `aee07ab` | 06-20 09:13 | 146 | 0 | docs: implementation plan for viewport-bounded shell |
| `a1e4531` | 06-20 09:15 | 5 | 5 | fix: viewport-bounded shell — transcript/legend scroll internally |

## Speaker-discipline overlay

`git:meetingflow:speaker-discipline-overlay` · **type:** build · **date:** 2026-06-20 · span 2026-06-20→2026-06-20

- **Metrics (exact):** 6 commits · 12 files · +801 / −24 · magnitude **825**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `docs/superpowers` (+607/−0), `src/overview` (+103/−0), `src/components` (+68/−10), `src/engine` (+14/−14), `src/store` (+6/−0), `src/intake` (+3/−0)
- **Why these group:** The 06-20 midday block (#8 discipline slice): capture each speaker's function and overlay disciplineShares/conceptDisciplines on River/Fracture/Overview.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `7e0e185` | 06-20 09:52 | 125 | 0 | docs: spec for speaker-discipline overlay (audit slice, #8) |
| `efa020a` | 06-20 10:54 | 482 | 0 | docs: implementation plan for speaker-discipline overlay (#8) |
| `c18b331` | 06-20 10:56 | 109 | 0 | feat: Discipline type + disciplineShares/conceptDisciplines helpers (#8) |
| `c3bda08` | 06-20 10:59 | 38 | 16 | feat: capture speaker discipline (review picker + scenario authoring) (#8) |
| `ee8f183` | 06-20 11:03 | 45 | 7 | feat: overlay discipline on River/Fracture sidebars + Overview (#8) |
| `c7978e8` | 06-20 11:10 | 2 | 1 | fix: Fracture discipline split falls back to N frags when no discipline resolves (#8) |

## Replay layout refactor + sample transcripts & WhisperX tooling

`git:meetingflow:replay-layout-samples-whisperx-tooling` · **type:** tooling · **date:** 2026-06-21 · span 2026-06-21→2026-06-21

- **Metrics (exact):** 3 commits · 25 files · +535 / −62 · magnitude **597**
- **Overnight share (00:00–05:59):** 0%
- **Path clusters:** `samples` (+329/−0), `src/components` (+116/−32), `src/app` (+50/−25), `src/sources` (+29/−2), `src/extraction` (+3/−2), `src/store` (+4/−0)
- **Why these group:** The 06-21 final session: end-to-end sample transcripts in four formats + the offline WhisperX audio→transcript pipeline, plus tab-nav/badge fixes and a replay-layout refactor.

| sha | date | + | − | subject |
|-----|------|---|---|---------|
| `567c47a` | 06-21 09:40 | 123 | 19 | fix: tab nav + extraction-source visibility |
| `0ee842d` | 06-21 09:40 | 329 | 0 | test: sample transcripts + WhisperX audio-to-transcript tooling |
| `6891217` | 06-21 10:11 | 83 | 43 | feat: replay layout refactor + fit viz without scrolling |

---

## Coverage & what's uncovered

- **Coverage:** Σ milestone magnitudes = **31,660** of **31,660** total line churn = **100%**. Every non-merge commit is assigned, so coverage is 100% by construction — the milestones *are* a partition of the history.
- **Vendored / not authored line-by-line:** `package-lock.json` accounts for **5,106** of those lines (16% of total), almost all inside the bootstrap commit. These are dependency-resolution lines, not authored code.
- **The bootstrap caveat:** the `Initial public release` commit (11,007 lines / 53 files, 100% additions) is a one-shot import of pre-existing work — the three HTML simulators (~2,174 lines), the PRD + build prompt (~900), the app scaffold, and the lockfile (4,157). It is the largest milestone by raw magnitude but represents bulk-committed prior art, **not** 11k lines authored in this repo's 10-day window. The showcase weights it by raw magnitude for honesty but does **not** treat it as the headliner; the *authored* heart of the project is the extraction pipeline.
- **Merge commits (18):** excluded from `--no-merges` numstat; they carry no independent line authorship.
- **Renames:** git numstat counts a rename's content as add+delete on the new path; a handful of component moves during the Truth-Layer restyle inflate that milestone's deletions modestly. Not separately broken out.
