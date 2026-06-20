# Viewport-bounded app shell (transcript panel UX fix) — Design

**Date:** 2026-06-20
**Status:** Approved (brainstorm), pending implementation plan
**Direction:** Bound the app to the viewport so panes scroll internally, instead of the page growing as the transcript fills.

## Problem

During replay the transcript panel grows without bound: as tokens stream in, the right sidebar (`TranscriptPanel` + the lens legend below it) extends down the page, pushing the legend further and further down. Verified in `src/app/App.tsx`: the shell root is `min-h-screen`, so the flex column grows past the viewport when content is tall. `TranscriptPanel` is already built to scroll internally (`flex-1 min-h-0 overflow-y-auto`), but its scroll never engages because no ancestor has a bounded height to fill — `flex-1` always has more room as the page grows. The legend (`flex-shrink-0`) rides down with the growth.

## Goal

The page never scrolls. The app fills the viewport; the main visualization pane and the right sidebar each scroll internally within their bounds. The transcript scrolls in place; the legend stays visible below it (and uses the full sidebar height in Overview mode, where there is no transcript). The long Overview view also scrolls within the viz pane rather than growing the page.

Scope: vertical bounding only. No change to horizontal responsiveness (the fixed `w-[300px]` sidebar + centered `max-w-[1200px]` layout is unchanged), no new component, no new dependency. `EvidenceDrawer` and `ToastStack` are `position: fixed` overlays and are unaffected by root `overflow-hidden`.

## Mechanism

All changes are class-string edits in `src/app/App.tsx`.

### 1. Shell root → viewport height (both render branches)

The `aboutOpen` early-return branch and the main return share a root `<div className="min-h-screen flex flex-col" ...>`. Change both to:

```
h-screen overflow-hidden flex flex-col
```

`h-screen` fixes the column to the viewport; `overflow-hidden` stops the page itself from scrolling. The fixed chrome (Header, TabBar, mode row, optional scenario card) takes natural height; the content row (`flex flex-1 ... min-h-0`, already correct) takes the remainder.

### 2. Main viz pane scrolls internally

The viz column `<div className="flex-1 min-w-0">` becomes:

```
flex-1 min-w-0 min-h-0 overflow-y-auto
```

So a tall view (Overview) scrolls within the pane instead of overflowing. The D3 lenses already cap themselves with `vh`-based max-heights, so they fit; this only matters for long content.

### 3. Sidebar: both areas bounded, 2:1 split, both scroll

In the `<aside className="w-[300px] flex-shrink-0 flex flex-col min-h-0 gap-4">`:

- Transcript wrapper (shown when `viewMode === 'replay' && source`): `flex-1 min-h-0` → **`flex-[2] min-h-0`**. `TranscriptPanel`'s own internal `overflow-y-auto` then scrolls in place.
- Legend wrapper: `flex-shrink-0` → **`flex-1 min-h-0 overflow-y-auto`**. It keeps its existing conditional `style` (the `borderTop`/`paddingTop` applied when replay + source).

Effect: when both are present, the sidebar splits ~2:1 (transcript : legend) and each scrolls independently, so the legend is always visible and never pushed off. When the transcript is absent (Overview mode, or no source), the legend is the only flex child and `flex-1` fills the full sidebar height, scrolling if its content is tall — no wasted space.

## Testing

UI/layout only — no pure logic, so the repo convention applies: `tsc -b` + `npm run build` + Playwright smoke. No vitest.

Smoke (must verify the actual fix, not just that it renders):
- Scenarios mode → load a scenario → **play to completion at 2×**. Confirm: the page (document) does **not** grow a scrollbar; the transcript panel scrolls **internally**; the legend below it stays visible the whole time (never pushed down).
- Toggle to **Overview** (File mode, after loading `public/sample-meeting.txt`): the Overview content scrolls within the viz pane; the sidebar legend fills its area.
- Open the **evidence drawer** (click a flag) and confirm it still overlays correctly (not clipped).
- "How I built this" page still scrolls internally within the viewport.
- Spot-check one short and one normal viewport height; confirm no clipping of the content row's panes.

## Scope guards

- Only `src/app/App.tsx` changes — class strings on the shell root (both branches), the viz pane, and the two sidebar wrappers.
- No change to `TranscriptPanel` (already scroll-ready), the lenses, the store, or any logic.
- No horizontal/responsive changes; no new component or dependency.

## Files

- Modify: `src/app/App.tsx` (root class on both branches; viz pane class; transcript + legend wrapper classes in the aside).
