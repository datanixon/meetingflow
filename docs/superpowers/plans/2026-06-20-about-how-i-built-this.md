# "How I built this" Page — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an in-app, first-person "How I built this" page that surfaces the product+data judgment in the repo, reached from the header via a store flag.

**Architecture:** No router — a new `aboutOpen` Zustand flag gates a full-width `AboutPage` that replaces the app's main layout (Header stays). A quiet header link toggles it; the page has a back link. Content is inline JSX, themed with existing CSS variables.

**Tech Stack:** React 19, TypeScript, Zustand, Tailwind utility classes + theme CSS variables. No new dependency. UI-only — tsc + build + Playwright smoke gated (no vitest; nothing pure to test).

## Global Constraints

- One page, one store flag (`aboutOpen` + `setAboutOpen`), one header link, one gate in `App.tsx`. No router, no URL scheme, no markdown renderer, no new dependency.
- `aboutOpen` is a global UI toggle — it must NOT be reset by source/scenario changes (do not add it to any reset block).
- Style only with existing theme tokens (`--bg`, `--surface`, `--fg`, `--fg-muted`, `--accent`, `--border`, `--font-display`) so it renders in all four themes (`tl-light`, `tl-dark`, `neutral-light`, `neutral-dark`).
- First-person voice; content is the drafted copy from the spec, transcribed verbatim, editable later in the component.
- Spec: `docs/superpowers/specs/2026-06-20-about-how-i-built-this-design.md`.

---

### Task 1: Navigation wiring (store flag + header link + App gate + page stub)

**Files:**
- Modify: `src/store/meetingStore.ts` (interface field, action signature, initial value, setter)
- Modify: `src/components/layout/Header.tsx` (entry link)
- Modify: `src/app/App.tsx` (gate + import)
- Create: `src/components/about/AboutPage.tsx` (stub — heading + back link; content filled in Task 2)

**Interfaces:**
- Consumes: nothing new.
- Produces: store `aboutOpen: boolean` + `setAboutOpen(open: boolean): void`; `<AboutPage />` (default-styled component, no props).

- [ ] **Step 1: Add the flag to the store interface**

In `src/store/meetingStore.ts`, find (line ~61):

```ts
  viewMode: 'replay' | 'overview';
  evidenceFor: StreamToken | null;
```

Change to:

```ts
  viewMode: 'replay' | 'overview';
  aboutOpen: boolean;
  evidenceFor: StreamToken | null;
```

In the Actions section, find (line ~87):

```ts
  setViewMode: (mode: 'replay' | 'overview') => void;
```

Add after it:

```ts
  setAboutOpen: (open: boolean) => void;
```

- [ ] **Step 2: Add the initial value + setter**

In `src/store/meetingStore.ts`, find the initial state (line ~145):

```ts
  viewMode: 'replay',
  evidenceFor: null,
```

Change to:

```ts
  viewMode: 'replay',
  aboutOpen: false,
  evidenceFor: null,
```

(There are other `viewMode: 'replay'` lines inside reset blocks — do NOT touch those; `aboutOpen` must persist across source changes.)

Find the setter (line ~201):

```ts
  setViewMode: (mode) => set({ viewMode: mode }),
```

Add after it:

```ts
  setAboutOpen: (open) => set({ aboutOpen: open }),
```

- [ ] **Step 3: Create the AboutPage stub**

Create `src/components/about/AboutPage.tsx`:

```tsx
import { useMeetingStore } from '../../store/meetingStore';

export function AboutPage() {
  const setAboutOpen = useMeetingStore(s => s.setAboutOpen);
  return (
    <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg)' }}>
      <div className="mx-auto w-full max-w-[760px] px-8 py-10">
        <button
          onClick={() => setAboutOpen(false)}
          className="text-[13px] mb-8"
          style={{ color: 'var(--fg-muted)' }}
        >
          ← Back to the app
        </button>
        <h1 className="text-3xl" style={{ fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>
          How I built this
        </h1>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Add the header entry link**

In `src/components/layout/Header.tsx`, add the store setter to the existing `useMeetingStore` selectors at the top of `Header` (after line ~39, `const loadedFilename = ...`):

```tsx
  const setAboutOpen = useMeetingStore(s => s.setAboutOpen);
```

Then in the right-side cluster — the `<div className="flex items-center gap-4">` (line ~79) — add the link as the FIRST child, immediately after that opening div and before the `{source && (` clock block:

```tsx
        <button
          onClick={() => setAboutOpen(true)}
          className="text-xs font-medium transition-colors"
          style={{ color: 'var(--fg-muted)' }}
        >
          How I built this
        </button>
```

- [ ] **Step 5: Gate the App on `aboutOpen`**

In `src/app/App.tsx`, add the import near the other component imports (after line ~14, the `SpeakerReview` import):

```tsx
import { AboutPage } from '../components/about/AboutPage';
```

Add the selector with the others (after line ~36, `const setScenarios = ...`):

```tsx
  const aboutOpen = useMeetingStore(s => s.aboutOpen);
```

Then, immediately before the main `return (` (line ~123), add an early branch:

```tsx
  if (aboutOpen) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
        <Header />
        <AboutPage />
      </div>
    );
  }
```

- [ ] **Step 6: Verify typecheck + build**

Run: `npx tsc -b && npm run build`
Expected: exit 0; build succeeds. (No vitest changes; existing suite untouched.)

- [ ] **Step 7: Commit**

```bash
git add src/store/meetingStore.ts src/components/layout/Header.tsx src/app/App.tsx src/components/about/AboutPage.tsx
git commit -m "feat: aboutOpen flag + header link + App gate + AboutPage stub (#8)"
```

---

### Task 2: Page content (skim band + deep decision log)

**Files:**
- Modify: `src/components/about/AboutPage.tsx` (replace the stub body with full content)

**Interfaces:**
- Consumes: store `setAboutOpen` (already wired in Task 1).
- Produces: the finished page. No new exports.

- [ ] **Step 1: Replace AboutPage with the full content**

Replace the entire contents of `src/components/about/AboutPage.tsx` with:

```tsx
import type { CSSProperties } from 'react';
import { useMeetingStore } from '../../store/meetingStore';

const head: CSSProperties = { fontFamily: 'var(--font-display)', color: 'var(--accent)' };
const body: CSSProperties = { color: 'var(--fg)' };
const muted: CSSProperties = { color: 'var(--fg-muted)' };

export function AboutPage() {
  const setAboutOpen = useMeetingStore(s => s.setAboutOpen);
  return (
    <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg)' }}>
      <div className="mx-auto w-full max-w-[760px] px-8 py-10">
        <button
          onClick={() => setAboutOpen(false)}
          className="text-[13px] mb-8 hover:underline"
          style={muted}
        >
          ← Back to the app
        </button>

        {/* ── Skim band ── */}
        <h1 className="text-3xl mb-3" style={{ fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>
          How I built this
        </h1>
        <p className="text-[15px] leading-relaxed mb-10" style={muted}>
          A portfolio project — and a deliberate test of one question: did I vibe-code a website,
          or use years of product and data work to make something with a point of view?
        </p>

        <h2 className="text-lg mb-2" style={head}>The bet</h2>
        <p className="text-[15px] leading-relaxed mb-8" style={body}>
          The differentiated asset here isn&rsquo;t the visualizations — anyone can render a meeting
          as art. It&rsquo;s the <em>evidence layer</em>: every claim is inspectable down to the
          transcript line behind it, and I refuse to fake the claims the data can&rsquo;t support.
          Trust over polish.
        </p>

        <h2 className="text-lg mb-3" style={head}>The flex</h2>
        <ul className="space-y-3 mb-12 text-[15px] leading-relaxed" style={body}>
          <li>
            <strong>I shipped metrics, then said which ones were weak — in the product.</strong>{' '}
            Talk-time was labeled &ldquo;influence,&rdquo; shared vocabulary was labeled
            &ldquo;divergence,&rdquo; an overview grade came from eyeballed numbers. A vibe-coded
            dashboard ships the impressive-looking number. I suppressed or honestly badged the hollow
            ones. Knowing a metric is fake and labeling it is the data-judgment part.
          </li>
          <li>
            <strong>Every flag cites its source.</strong> Click any result and the drawer shows the
            exact transcript lines behind it. That&rsquo;s the trust layer a generic AI summary
            doesn&rsquo;t have.
          </li>
          <li>
            <strong>It&rsquo;s rooted in real practice, not a trendy domain.</strong> The product
            point of view comes from an org-orientation assessment I actually run as a PM — not from
            &ldquo;AI + meetings = product.&rdquo;
          </li>
        </ul>

        {/* ── Deep band ── */}
        <div className="mb-8" style={{ borderTop: '1px solid var(--border)' }} />

        <h2 className="text-lg mb-2" style={head}>1. The pivot</h2>
        <p className="text-[15px] leading-relaxed mb-8" style={body}>
          This started as a live, run-during-the-meeting facilitation tool. I cut that. Live
          facilitation competes for everyone&rsquo;s attention mid-meeting, and the real-time signal
          isn&rsquo;t reliable enough to be worth that cost. Post-hoc transcript analysis is a calmer,
          more honest surface — you can be rigorous about evidence when you aren&rsquo;t racing the
          clock.
        </p>

        <h2 className="text-lg mb-2" style={head}>2. The honesty arc (the part I&rsquo;m most proud of)</h2>
        <p className="text-[15px] leading-relaxed mb-3" style={body}>
          I ran persona audits — product, UX, data-science, buyer — against my own build. The
          data-science pass was brutal and correct: the offline metrics are directionally weak. So I
          fixed what I could and labeled the rest:
        </p>
        <ul className="space-y-2 mb-3 text-[15px] leading-relaxed pl-5 list-disc" style={body}>
          <li>
            River&rsquo;s &ldquo;influence&rdquo; was just talk-time (duration share). Talking more
            isn&rsquo;t influence — so in offline mode it no longer claims to be, and it&rsquo;s
            badged as a directional, talk-time read.
          </li>
          <li>
            Fracture fired whenever two people shared a four-letter word — co-occurrence, not
            divergence. I gated it behind an actual disagreement cue, so it stops crying wolf.
          </li>
          <li>
            The overview&rsquo;s letter grade and 0&ndash;100 alignment score were uncalibrated magic
            numbers with no labeled data behind them. I suppressed the grade in offline mode, replaced
            eyeballed cutoffs with a participant-count-independent measure, and swapped a one-bit
            &ldquo;drift&rdquo; flag for real entropy/divergence math.
          </li>
        </ul>
        <p className="text-[15px] leading-relaxed mb-8" style={body}>
          The throughline: the senior move isn&rsquo;t shipping the impressive number — it&rsquo;s
          knowing it&rsquo;s hollow and either fixing it or labeling it. I chose label-honestly over
          look-impressive, every time. The specs, plans, and adversarial reviews for each of these
          live in <code>docs/superpowers/</code> and the closed issues on the repo.
        </p>

        <h2 className="text-lg mb-2" style={head}>3. What I kept, cut, and scoped</h2>
        <p className="text-[15px] leading-relaxed mb-8" style={body}>
          I kept all three lenses but reframed them honestly, and added a second, non-color identity
          channel — textures and shapes — so the visualizations are accessible, not just colorful. I
          scoped hard on the idea underneath: the org assessment I run is ~80% interview-and-document
          work no transcript can answer; only the ~20% that&rsquo;s &ldquo;how decisions actually
          played out in the room&rdquo; is a meeting-analysis problem. The discipline is in claiming
          only that slice.
        </p>

        <h2 className="text-lg mb-2" style={head}>4. The point of view</h2>
        <p className="text-[15px] leading-relaxed mb-8" style={body}>
          The sharpest signal isn&rsquo;t &ldquo;who talked most.&rdquo; It&rsquo;s whether a team
          genuinely shares an understanding of its goal — or only thinks it does. A product-org
          orientation audit (I lean on Marty Cagan&rsquo;s <em>Transformed</em>) asks: <em>if you
          asked random members what the goal is, would you get a consistent answer?</em> That&rsquo;s
          a divergence detector aimed at the strategy itself — exactly what the Fracture lens
          measures, pointed at the thing that matters. Overlay each speaker&rsquo;s function —
          product, engineering, design — and the lenses stop being vanity metrics:
          &ldquo;engineering held the floor on what was a product decision&rdquo; is the org&rsquo;s
          decision rights playing out, made visible and evidenced.
        </p>

        <h2 className="text-lg mb-2" style={head}>5. What&rsquo;s next</h2>
        <p className="text-[15px] leading-relaxed mb-10" style={body}>
          Build that slice: tag speakers by discipline and make false-consensus-on-the-goal the lead
          signal, with the evidence layer as the proof. The instrument for the in-the-room part of an
          org audit — not a replacement for the audit, the evidence for it.
        </p>

        <p className="text-[13px] leading-relaxed pt-6" style={{ ...muted, borderTop: '1px solid var(--border)' }}>
          Built with an AI coding agent, directed from written specs — every spec, plan, and
          adversarial review is in the repo. The typing was delegated; the judgment is mine.
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Verify typecheck + build**

Run: `npx tsc -b && npm run build`
Expected: exit 0; build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/components/about/AboutPage.tsx
git commit -m "feat: fill 'How I built this' page content — skim + decision log (#8)"
```

---

## Final Verification

- [ ] `npx tsc -b` — exit 0.
- [ ] `npm run build` — exit 0.
- [ ] `npx vitest run` — existing suite still green (no test files changed; sanity only).
- [ ] Playwright smoke (`npm run dev`):
  - Header shows "How I built this"; clicking it replaces the app with the page.
  - Page shows the skim band (the bet + three flex bullets) and the five decision-log sections + closing line.
  - "← Back to the app" returns to the previous app view.
  - Reads cleanly (legible contrast, no clipping) in all four themes: `tl-light`, `tl-dark`, `neutral-light`, `neutral-dark`.

## Notes for the implementer

- `aboutOpen` is intentionally a global toggle — it is set only by the header link and the back link, and must not appear in any source/scenario reset block.
- The early-return gate in `App.tsx` keeps the page fully self-contained: no TabBar, scenario chrome, sidebar, evidence drawer, or toasts — by design (the page is source-independent).
- All copy is editable later directly in `AboutPage.tsx`; it is transcribed verbatim from the approved spec.
- HTML entities (`&rsquo;`, `&ldquo;`, `&rdquo;`, `&ndash;`) are used for apostrophes/quotes/dashes to avoid raw-character lint/encoding issues in JSX.
