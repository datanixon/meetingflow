# Viewport-bounded App Shell — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bound the app to the viewport so the main viz pane and the right sidebar scroll internally, instead of the page growing as the transcript fills and pushing the legend down.

**Architecture:** Pure CSS-class edits in `src/app/App.tsx`: root `min-h-screen` → `h-screen overflow-hidden` (both render branches), viz pane gets internal scroll, and the sidebar splits transcript:legend ~2:1 with each scrolling independently. `TranscriptPanel` already scrolls internally; no other file changes.

**Tech Stack:** React 19, Tailwind utility classes. UI/layout only — tsc + build + Playwright smoke gated (no vitest; nothing pure).

## Global Constraints

- The page (document) must not scroll; the viz pane and the sidebar scroll internally.
- Vertical bounding only — no change to horizontal/responsive layout, no new component, no new dependency.
- `EvidenceDrawer` and `ToastStack` are `position: fixed` overlays — must remain unclipped (root `overflow-hidden` does not affect fixed elements).
- Only `src/app/App.tsx` changes. No change to `TranscriptPanel`, the lenses, the store, or any logic.
- Spec: `docs/superpowers/specs/2026-06-20-viewport-bounded-shell-design.md`.

---

### Task 1: Bound the shell to the viewport

**Files:**
- Modify: `src/app/App.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: no API change — layout-only.

- [ ] **Step 1: Root → viewport height (both branches)**

Both the `aboutOpen` early-return branch and the main return open with `<div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>`. Replace **all** occurrences of the exact class string:

```
min-h-screen flex flex-col
```

with:

```
h-screen overflow-hidden flex flex-col
```

(There are two — the About branch and the main branch. Both get the same change; a replace-all of this exact substring is correct.)

- [ ] **Step 2: Main viz pane scrolls internally**

Find the viz column:

```tsx
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
```

Change the opening div to:

```tsx
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto">
          <AnimatePresence mode="wait" initial={false}>
```

- [ ] **Step 3: Transcript wrapper → weighted flex**

Find the transcript wrapper in the `<aside>`:

```tsx
          {viewMode === 'replay' && source && (
            <div className="flex-1 min-h-0">
              <TranscriptPanel />
            </div>
          )}
```

Change the wrapper class from `flex-1 min-h-0` to `flex-[2] min-h-0`:

```tsx
          {viewMode === 'replay' && source && (
            <div className="flex-[2] min-h-0">
              <TranscriptPanel />
            </div>
          )}
```

- [ ] **Step 4: Legend wrapper → bounded + scroll**

Find the legend wrapper (immediately after the transcript block):

```tsx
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
```

Change only the className (keep the conditional `style` exactly as-is):

```tsx
          <div
            className="flex-1 min-h-0 overflow-y-auto"
            style={
              viewMode === 'replay' && source
                ? { borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }
                : undefined
            }
          >
            {renderSidebar()}
          </div>
```

(When both are present the sidebar splits ~2:1 transcript:legend, each scrolling. When the transcript is absent — Overview mode or no source — the legend is the only flex child and `flex-1` fills the full sidebar height.)

- [ ] **Step 5: Verify typecheck + build**

Run: `npx tsc -b && npm run build`
Expected: exit 0; build succeeds.

- [ ] **Step 6: Commit**

```bash
git add src/app/App.tsx
git commit -m "fix: viewport-bounded shell — transcript/legend scroll internally"
```

---

## Final Verification

- [ ] `npx tsc -b` — exit 0.
- [ ] `npm run build` — exit 0.
- [ ] `npx vitest run` — existing suite still green (no test files changed; sanity only).
- [ ] Playwright smoke (`npm run dev`), verifying the actual fix:
  - Scenarios mode → load a scenario → play to completion at 2×. The document does **not** grow a scrollbar; the transcript scrolls **internally**; the legend stays visible the whole time.
  - File mode → load `public/sample-meeting.txt` → toggle **Overview**: content scrolls within the viz pane; the legend fills its sidebar area.
  - Click a flag → the evidence drawer overlays correctly (not clipped).
  - "How I built this" page still scrolls internally within the viewport.

## Notes for the implementer

- This is the *only* file that changes. `TranscriptPanel` is already `flex flex-col h-full min-h-0` with an inner `flex-1 min-h-0 overflow-y-auto`; the fix is purely giving its ancestors a bounded height to fill.
- The fix is visual — the build/tsc gates only prove it compiles. The Playwright smoke (page-does-not-scroll, transcript-scrolls-in-place, legend-stays) is the real acceptance test.
