# MeetingFlow — Feature Log

A three-layer record of what was built in this repo, with **every number exact from
git** and reconciled at 100% coverage. Built to lead with the work and the judgment,
not the line count.

```
feature-log/
  repo-events.jsonl          # canonical rolled-up milestone events (exact git)
  repo-events.wrapped.jsonl  # the same events + showcase_weight / showcase_role
  milestones-detail.md       # the commit-level thread collection behind the events
  wrapped.html               # self-contained visual "Build Wrapped" showcase
  assets/                    # real Playwright screenshots of the running app
  README.md                  # this file
```

## The three layers

1. **`repo-events.jsonl`** — 13 milestone events, one JSON object per line. Each clusters
   a set of commits by deliverable + time window; its `metrics` (commits / files /
   insertions / deletions) are summed directly from `git log --no-merges --numstat`.
2. **`milestones-detail.md`** — the audit trail: every commit in every milestone
   (sha · date · ±lines · subject), path clusters, overnight share, and why the commits
   group together. This is what makes the rolled-up numbers checkable.
3. **`wrapped.html`** — a self-contained scroll-deck showcase (fonts + data inlined; opens
   offline with no build or network). Leads with the product screenshots and the judgment
   calls; demotes volume to a footnote. `repo-events.wrapped.jsonl` is its data feed.

## Milestone table

| Date | Milestone | Type | Commits | +ins / −del | Magnitude |
|------|-----------|------|--------:|------------:|----------:|
| 06-12 | Zero-build lens prototypes + React/TS app scaffold *(bootstrap import)* | build | 1 | 11,007 / 0 | 11,007 |
| 06-13 | **File intake + offline extraction pipeline** *(headliner)* | build | 35 | 3,812 / 69 | 3,881 |
| 06-14 | LLM extraction: provider core + Claude service + client wiring | build | 32 | 3,785 / 45 | 3,830 |
| 06-14 | Trust UI: post-run overview + click-to-evidence drawer | build | 11 | 1,792 / 66 | 1,858 |
| 06-14 | Speaker review & normalization (pre-extraction) | build | 13 | 1,785 / 388 | 2,173 |
| 06-17 | Truth Layer design system + four-theme switching | design | 4 | 1,004 / 345 | 1,349 |
| 06-17 | Legibility wave: live transcript panel + per-lens legends | build | 14 | 1,751 / 31 | 1,782 |
| 06-18 | Honest heuristic signals: River influence + Fracture precision | refactor | 10 | 996 / 21 | 1,017 |
| 06-19 | Principled overview grades + documented thresholds | build | 9 | 1,333 / 77 | 1,410 |
| 06-19 | Accessibility: non-color encoding + WCAG contrast audit | build | 8 | 1,051 / 19 | 1,070 |
| 06-20 | "How I built this" narrative page + viewport-bounded shell | write | 7 | 853 / 8 | 861 |
| 06-20 | Speaker-discipline overlay | build | 6 | 801 / 24 | 825 |
| 06-21 | Replay layout refactor + sample transcripts & WhisperX tooling | tooling | 3 | 535 / 62 | 597 |

Totals reconcile exactly to `git log --no-merges --numstat` on the default branch:
**153 non-merge commits · +30,505 / −1,155 = 31,660 lines · 100% coverage** (every commit
is assigned to exactly one milestone).

## Methodology

- **Source of truth:** `git log --no-merges --numstat --date=iso-strict` over the full
  default-branch history. Insertions/deletions are summed per file in code; nothing is
  estimated or rounded.
- **Clustering:** commits are grouped into milestones by **path** (`src/intake` ≠
  `server/` ≠ `src/viz`) and **time** (a burst after a gap is its own effort). The repo's
  own dated specs/plans in `docs/superpowers/` map almost 1:1 onto these waves, which makes
  the boundaries non-arbitrary.
- **`type`** reflects what the work *produced*, not a commit-message verb: tests/fixtures →
  `tooling`, signal-correctness rework → `refactor`, narrative content → `write`, etc.
- **`overnight`** tags any milestone whose commits are mostly authored 00:00–05:59 (only the
  bootstrap import qualifies here — a single 00:19 commit).
- **Showcase feed:** `repo-events.wrapped.jsonl` adds `showcase_weight` (0–100, linear-
  normalized to the largest magnitude) and `showcase_role`. **Deliberate deviation:** the raw-
  biggest milestone is the bootstrap *import*, so `headliner` is assigned to the largest
  greenfield authored deliverable — the **file-intake + offline-extraction pipeline** — rather
  than to a bulk commit. This is the one place the role label departs from "biggest by
  magnitude," and it's called out here for transparency. Weights remain mechanical.

## Integrity note

- **Not a shallow clone.** `git rev-parse --is-shallow-repository` → `false`; local history
  matches the GitHub repo (created 2026-06-12T00:31Z; HEAD `6891217` confirmed via the GitHub
  API). No `--unshallow` was needed.
- **The bootstrap caveat.** The first commit, *Initial public release* (2026-06-12, 11,007
  lines / 53 files, 100% additions), is a one-shot import of pre-existing work — three HTML
  prototypes (~2,174 lines), the PRD + build prompt (~900), the app scaffold, and a vendored
  `package-lock.json` (4,157). It is the largest milestone by raw magnitude but is **not**
  10 days of authored deltas, and the showcase treats it accordingly (dimmed, footnoted, not
  the headliner).
- **Vendored lines.** `package-lock.json` accounts for **5,106** lines (16% of total churn),
  almost all in the bootstrap commit — dependency resolution, not authored code.
- **Outcomes.** This is a private, not-yet-deployed portfolio repo: no CI workflow, no deploy
  config, no analytics. The verification claims (210 tests, clean `tsc`/`build`) are real and
  local; "deployed / in use" is **not** claimed. Analytics appear as visible `[add]` slots,
  never fabricated.
- **Since this snapshot** the app was deployed on 2026-10-06 at meetingflow.thetruthlayer.dev,
  and the repo is now public. The Outcomes paragraph above describes the repo as it stood on
  2026-06-21. Every commit this log cites keeps its hash in this repository, so this log's
  counts can still be checked.

## Consume

- Open `wrapped.html` directly in a browser — it is fully self-contained (fonts and data
  inlined). The gallery references the PNGs in `assets/` by relative path and auto-hides any
  image that fails to load.
- Stream the events: `cat repo-events.jsonl` (canonical) or `repo-events.wrapped.jsonl`
  (showcase feed, sorted biggest-first).

## Validate

Reproduce the headline totals from a full clone, at the snapshot commit `6891217`:

```sh
# non-merge commit count
git log --no-merges --oneline 6891217 | wc -l               # → 153

# total insertions / deletions (sum the numstat columns)
git log --no-merges --numstat --pretty=tformat: 6891217 \
  | awk 'NF==3 && $1!="-" {i+=$1} NF==3 && $2!="-" {d+=$2} END{print i" insertions, "d" deletions"}'
#   → 30505 insertions, 1155 deletions

# a single milestone, e.g. the headliner pipeline
git log --no-merges --numstat --since=2026-06-13 --until=2026-06-14 6891217 \
  -- src/intake src/extraction src/sources

# verification gates (run at the captured commit)
npm test               # 210 passing across 35 files
npx tsc -b             # exit 0
npm run typecheck:server  # exit 0
npm run build          # exit 0
```

The screenshots were captured with Playwright (1440×900 @2×) against `npm run dev` on the
app's own scenario and sample-transcript data — no mockups, no deployed environment.

*Generated by repo-collector v0.2 from `meetingflow@6891217`. Date range 2026-06-12 →
2026-06-21.*
