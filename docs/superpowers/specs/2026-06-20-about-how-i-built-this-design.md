# "How I built this" — in-app product-judgment narrative — Design

**Date:** 2026-06-20
**Status:** Approved (brainstorm), pending implementation plan
**Issue:** #8 (strategic) — surfaces the product judgment the repo already contains
**Direction:** Add an in-app page that makes the product+data judgment legible to a professional-reference audience, so the artifact reads as senior product work rather than a vibe-coded demo. Layered: skim band over a deeper decision log. First-person voice.

## Problem

MeetingFlow's *substance* demonstrates senior product+data judgment — the honest-mode work (#4–#7: recognizing weak metrics and suppressing/labeling them), the evidence/click-to-source trust layer, the spec→plan→adversarial-review discipline, the Cagan-audit rooting. But that judgment is **invisible at the surface**: it lives in commit messages, `docs/superpowers/`, and closed GitHub issues. A viewer who spends 90 seconds sees three D3 visualizations + an upload box — indistinguishable from a weekend AI project — and leaves before finding the depth. The gap is not skill; it is surfacing.

This is a portfolio artifact whose goal is professional reference. The success metric is "reads as evidence of judgment," not "has a buyer."

## Goal

An in-app **"How I built this"** page, reachable from the header, that surfaces the product judgment in first-person:
- **Skim band** (above the fold): the bet + the flex in three bullets — readable in ~2 minutes.
- **Deep band** (scroll): a decision log — the pivot, the honesty arc, what was cut/scoped, the point of view, what's next.
- Renders in all four themes via existing tokens; no new dependency.

Out of scope: the audit-slice *feature* (separate spec/plan — this issue's follow-on), a router/URL scheme, markdown rendering, new animations.

## Mechanism

### 1. Navigation (Zustand, no router)

The app has no router; view state is store-driven. Add one slice flag:
- `aboutOpen: boolean` (default `false`)
- `setAboutOpen(open: boolean): void`

Following the existing store pattern (`activeTab`/`viewMode` + their setters in `src/store/meetingStore.ts`, typed in `src/store/types.ts`).

### 2. Entry point — header link

A quiet text link **"How I built this"** in `src/components/layout/Header.tsx`, placed far-right near the theme controls (always visible, source-independent). `onClick` → `setAboutOpen(true)`.

### 3. App gating

In `src/app/App.tsx`, gate at the top of the returned tree: when `aboutOpen` is true, render `<Header />` + `<AboutPage />` only — skipping `TabBar`, the scenario/picker chrome, the main+sidebar grid, `EvidenceDrawer`, and `ToastStack` (the page is self-contained and source-independent). When false, render the existing layout unchanged. The header link remains visible in both states.

### 4. `AboutPage` component

`src/components/about/AboutPage.tsx` — a scrollable, max-width page styled entirely with existing theme tokens (`--bg`, `--surface`, `--fg`, `--fg-muted`, `--accent`, `--border`, `--font-display`) so it works in all four themes. Content is inline JSX (no markdown-renderer dependency). Structure:
- A top "← Back to the app" link → `setAboutOpen(false)`.
- **Skim band**: title, one-line framing, "the bet" paragraph, "the flex" three bullets.
- **Deep band**: five decision-log sections (pivot, honesty arc, cut/scoped, point of view, what's next), each a short heading + prose, with inline links to the repo artifacts (`docs/superpowers/`, closed issues #4–#7).

First-person throughout.

## Content (draft — editable copy)

The implementer transcribes this verbatim into the component. Justin edits the words later directly in `AboutPage.tsx`.

### Skim band

**Title:** How I built this

**Framing line:** A portfolio project — and a deliberate test of one question: did I vibe-code a website, or use years of product and data work to make something with a point of view?

**The bet:** The differentiated asset here isn't the visualizations — anyone can render a meeting as art. It's the *evidence layer*: every claim is inspectable down to the transcript line behind it, and I refuse to fake the claims the data can't support. Trust over polish.

**The flex (three bullets):**
- **I shipped metrics, then said which ones were weak — in the product.** Talk-time was labeled "influence," shared vocabulary was labeled "divergence," an overview grade came from eyeballed numbers. A vibe-coded dashboard ships the impressive-looking number. I suppressed or honestly badged the hollow ones. Knowing a metric is fake and labeling it is the data-judgment part.
- **Every flag cites its source.** Click any result and the drawer shows the exact transcript lines behind it. That's the trust layer a generic AI summary doesn't have.
- **It's rooted in real practice, not a trendy domain.** The product point of view comes from an org-orientation assessment I actually run as a PM — not from "AI + meetings = product."

### Deep band — decision log

**1. The pivot.** This started as a live, run-during-the-meeting facilitation tool. I cut that. Live facilitation competes for everyone's attention mid-meeting, and the real-time signal isn't reliable enough to be worth that cost. Post-hoc transcript analysis is a calmer, more honest surface — you can be rigorous about evidence when you aren't racing the clock.

**2. The honesty arc (the part I'm most proud of).** I ran persona audits — product, UX, data-science, buyer — against my own build. The data-science pass was brutal and correct: the offline metrics are directionally weak. So I fixed what I could and labeled the rest:
- River's "influence" was just talk-time (duration share). Talking more isn't influence — so in offline mode it no longer claims to be, and it's badged as a directional, talk-time read.
- Fracture fired whenever two people shared a four-letter word — co-occurrence, not divergence. I gated it behind an actual disagreement cue, so it stops crying wolf.
- The overview's letter grade and 0–100 alignment score were uncalibrated magic numbers with no labeled data behind them. I suppressed the grade in offline mode, replaced eyeballed cutoffs with a participant-count-independent measure, and swapped a one-bit "drift" flag for real entropy/divergence math.

The throughline: the senior move isn't shipping the impressive number — it's knowing it's hollow and either fixing it or labeling it. I chose label-honestly over look-impressive, every time. (The specs, plans, and adversarial reviews for each of these are in `docs/superpowers/` and the closed issues.)

**3. What I kept, cut, and scoped.** I kept all three lenses but reframed them honestly, and added a second, non-color identity channel — textures and shapes — so the visualizations are accessible, not just colorful. I scoped hard on the idea underneath: the org assessment I run is ~80% interview-and-document work no transcript can answer; only the ~20% that's "how decisions actually played out in the room" is a meeting-analysis problem. The discipline is in claiming only that slice.

**4. The point of view.** The sharpest signal isn't "who talked most." It's whether a team genuinely shares an understanding of its goal — or only thinks it does. A product-org orientation audit (I lean on Marty Cagan's *Transformed*) asks: *if you asked random members what the goal is, would you get a consistent answer?* That's a divergence detector aimed at the strategy itself — exactly what the Fracture lens measures, pointed at the thing that matters. Overlay each speaker's function — product, engineering, design — and the lenses stop being vanity metrics: "engineering held the floor on what was a product decision" is the org's decision rights playing out, made visible and evidenced.

**5. What's next.** Build that slice: tag speakers by discipline and make false-consensus-on-the-goal the lead signal, with the evidence layer as the proof. The instrument for the in-the-room part of an org audit — not a replacement for the audit, the evidence for it.

**Closing line:** Built with an AI coding agent, directed from written specs — every spec, plan, and adversarial review is in the repo. The typing was delegated; the judgment is mine.

## Testing

Pure UI/content — no logic to unit-test, so the repo convention applies: `tsc -b` + `npm run build` + Playwright smoke. Smoke: open the app, click "How I built this" in the header, confirm the page renders (skim + deep bands), the back link returns to the app, and it reads cleanly in all four themes (`tl-light`, `tl-dark`, `neutral-light`, `neutral-dark`). No vitest (nothing pure).

## Scope guards

- One page, one store flag, one header link, one gate in `App.tsx`. No router, no URL, no markdown renderer, no new dependency.
- Content is inline JSX so Justin can edit copy directly in the component.
- The audit-slice feature (function tagging + false-consensus-on-goal signal) is explicitly a separate, later spec/plan — this page only *describes* it as "what's next."
- No change to extraction/engine/store analysis logic beyond the additive `aboutOpen` flag.

## Files

- Modify: `src/store/meetingStore.ts` and `src/store/types.ts` (`aboutOpen` + `setAboutOpen`).
- Modify: `src/components/layout/Header.tsx` (entry link).
- Modify: `src/app/App.tsx` (render `<AboutPage />` when `aboutOpen`).
- Create: `src/components/about/AboutPage.tsx` (page + drafted content).
