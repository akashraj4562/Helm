# UX Designer Review - Cutoff Wall

**Feature:** CutoffWall (M7) - today's dispatch slots  
**Files reviewed:** `src/surfaces/fulfilment/CutoffWall.tsx`, `src/lib/cutoffSlots.ts`, `src/styles/tokens.css`, `src/components/primitives.tsx`  
**Review date:** 2026-06-23  
**Reviewer:** UX Designer (Product Staff)

---

## What the component does

A card showing 6 side-by-side dispatch-slot columns, each with a cutoff time, delivery speed, a vertical stacked bar (orders-in / processed / pending / cancelled), numeric labels, cancel rate %, and a status tag. A 4-stat summary sits above the columns. A legend + prose note sit below. One slot is "live" (accent ring); the rest are done or upcoming.

---

## Issue #1 - The stacked bar encodes load but cannot encode health at a glance

**Severity:** Major  
**Heuristic violated:** Cognitive load; preattentive processing (Treisman 1985)  
**Observed:** The bar height represents orders-in (good - load is encoded in height). The bar fill is split green/blue/red top-to-bottom. The elevated-cancel slot (12:00-14:00, 9% cancel rate) turns its bottom segment red - but that segment is proportionally thin (~7 pixels on a 116px bar), and it sits at the top visually (the bar renders cancelled first, then pending, then processed - processed is the bottom/dominant fill). The `seg()` function rounds to integers; at small orders-in the red sliver can round to 2-3px.  
**Problem:** The owner's stated need - "see all this at a glance" - requires that a problem slot SCREAMS. A 3-7px red sliver at the top of a green-dominant bar does not scream. Under the Treisman preattentive model, colour + area together drive pop-out; the red area is too small to trigger pop-out against 6 columns. The user must scan down to the `{s.cancelRatePct}%` text label to discover the problem - that is recall, not recognition.  
**Recommendation:** See Issue #5 (highest-impact single change).

---

## Issue #2 - Slot-column text density is at the ceiling for a 116px column

**Severity:** Major  
**Heuristic violated:** Miller's Law (cognitive load); typography legibility  
**Observed:** Inside each `flex-1` column, reading top to bottom: cutoff time (11px mono dim), speed label (9px uppercase mute), stacked bar (116px fixed), orders-in (text-sm 14px bold), processed/pending (10px mute mono), cancel rate % (10px mute or escalate mono), done/live/upcoming tag (9-11px). Seven distinct data layers in a column that on a typical 1280px viewport is approximately 160-170px wide.  
**Problem:** 9px text is below the 11px practical minimum for non-icon UI text. The speed label ("Same-Day", "Next-Day", "Standard") at `text-[9px] uppercase tracking-wide` is illegible at normal viewing distance on a non-Retina display and marginal on Retina. The processed/pending pair `{s.processed}/{s.pending}` at 10px is a two-number compound requiring parsing. Total cognitive load per column: 7 layers, two at sub-legible size. Miller's Law ceiling is 5 layers for a single glance.  
**Recommendation:** Reduce to 5 layers per column. Candidates to collapse or remove: (a) merge processed/pending as a single "Processed: N" (pending is implied by ordersIn - processed - cancelled); (b) remove the speed label from inside the column - it is already implicit from the time window and adds no operational decision signal for a slot-health wall.

---

## Issue #3 - The live-slot highlight is present but not prominent enough

**Severity:** Minor  
**Heuristic violated:** Preattentive pop-out; figure-ground  
**Observed:** The live slot gets `border-accent bg-accent-bg`. The `--accent-bg` token is `rgba(79, 140, 255, 0.12)` - a 12% opacity tint over `--surface-2` (#141d2e). The computed background difference between a live column and a done/upcoming column (#141d2e vs. effectively #1b2540 at 12% overlay) is approximately 7-8 luminance points. The next-cutoff chip in the header is styled with `--review` (amber) and `--review-bg` - a different colour family from the live-column accent (blue). These two live-state signals are not visually unified.  
**Problem:** At a mid-day glance, the seller's first task is orienting: "which slot am I in now?" The accent ring / background tint is the right mechanism, but 12% opacity over a dark surface produces a subtle distinction that requires active scanning rather than instant pop-out. The colour mismatch between the header chip (amber) and the column highlight (blue) adds a second cognitive decode step: "are these the same slot?"  
**Recommendation:** Two targeted fixes: (1) unify the live-state colour - either make the header chip use `--accent` instead of `--review`, or add an explicit `[LIVE]` badge inside the column header area that uses the same accent; (2) raise `bg-accent-bg` on the live column to at least 18-20% opacity (a one-token local override, not a global token change).

---

## Issue #4 - Summary stats and legend/note create a visual sandwich that dilutes the columns

**Severity:** Minor  
**Heuristic violated:** Gestalt proximity; progressive disclosure  
**Observed:** The layout is: [header row] -> [4-stat summary grid] -> [6 slot columns] -> [legend + prose note]. The 4-stat summary is in a `grid-cols-4 gap-3` using the `Stat` primitive, which renders full-height `rounded-[10px] border border-line bg-surface px-4 py-3` cards with `text-xl` values. The legend is 3 colour swatches + a prose annotation ("Per-slot cancel rate is a leading promise-integrity signal - the 12:00-14:00 slot is elevated (phantom stock)."). That prose note is duplicative with the visual data already encoded in the cancel-rate row inside each column.  
**Problem:** The prose note at `text-[11px] text-mute ml-auto` is right-aligned as a single inline span. On a constrained viewport it will wrap unpredictably. More importantly: it names the problem slot explicitly ("12:00-14:00 slot is elevated") - meaning the wall itself fails to communicate this without the footnote. A glanceable wall should not require a footnote to find its most important signal. The note also uses a parenthetical aside with a description ("phantom stock") that is jargon requiring separate knowledge.  
**Recommendation:** Remove the prose note. If the 9% cancel-rate slot cannot be spotted without a footnote, that is a design problem (see Issue #1/#5 for the fix). Shorten the legend to a horizontal strip of 3 swatch-label pairs with consistent 8px gap; no prose.

---

## Issue #5 - No empty/stale state and no data-provenance on the live-slot countdown

**Severity:** Minor  
**Heuristic violated:** Error prevention; mark-doubt-not-AI doctrine  
**Observed:** The component renders from `cutoffBoard(sellerId)`. The data is deterministic seed data (no real API call, no loading or error state). The `asOf` timestamp is hardcoded to "14:20 IST" in the data layer. The live dot (`animate-pulse rounded-full bg-auto`) visually asserts live data, but the timestamp is static.  
**Problem:** The pulsing green dot signals "this is live" - a promise the static seed data cannot keep. Per doctrine: measured facts render plain, projected/uncertain values are marked. The `asOf` time is a measured fact when real, but its static implementation makes it a projected/stale value. If the data refresh fails or is delayed, there is no stale indicator. The countdown chip also does not mark that the countdown is computed, not pushed.  
**Recommendation:** This is a data-layer concern as much as a UX concern, but the component should defensively handle a `staleAsOf` flag: if last refresh > 5 minutes ago, replace the green pulsing dot with a grey static dot and change "live" to "stale - last updated HH:MM". This is a one-line conditional, not a redesign.

---

## 8-pt grid and token compliance check

**Spacing:** The component uses Tailwind spacing throughout. `p-4` (16px), `mb-3` (12px), `mb-4` (16px), `gap-3` (12px), `gap-2` (8px), `px-1.5 py-2` (6px / 8px), `mt-1.5` (6px), `mt-1` (4px). The `px-1.5` (6px) and `mt-1` (4px) values break the 8-pt grid. These are minor but visible as slightly cramped column padding. The `mt-1.5` (6px) gap between the bar and the orders-in label is also off-grid.

**Token compliance:** All colour references use semantic tokens (`text-auto`, `text-onetap`, `text-escalate`, `text-review`, `border-accent`, `bg-accent-bg`, `var(--auto)`, `var(--onetap)`, `var(--escalate)`). No raw hex. Legend uses `var(--auto)` etc. as inline `background` style - correct. The `text-dim` class used for cutoff time is the right choice (`--text-dim` #9db0c6). No drift detected.

**Component re-use:** `Stat` and `Tag` primitives are used correctly. The `SlotColumn` and `Legend` are correctly extracted as local sub-components.

---

## Single highest-impact visual change

**Replace the vertical stacked bar with a dual-row heat encoding.**

The vertical stacked bar is doing two jobs simultaneously and doing neither perfectly: encoding load (height) and encoding health (colour split). The problem is that health (the 9% cancel-rate problem) lives in a visually thin segment that cannot pop out against the dominant green fill.

The highest-impact single change is to **split the encoding into two explicit visual layers** per column:

```
CURRENT (one bar, three segments stacked):

  [cancelled  ]   <- thin red top, ~7px
  [  pending  ]   <- blue middle
  [processed  ]   <- green bottom, dominant
        |
        v height = ordersIn

PROPOSED (bar + health dot):

  [  health indicator: single dot, large, prominent  ]
       green=ok / amber=watch / red=elevated
  [   single-color fill bar: height = ordersIn       ]
       all one color (--onetap blue) -- load only
  [   ordersIn number below                          ]
```

Concretely: keep the height-encoded bar but render it as a single solid colour (`--onetap` or `--text-dim`) that encodes only load. Atop the column header area, render a single prominent 10px dot with colour derived from cancel rate: green (<= 4%), amber (4-7%), red (> 7%). This dot is preattentively processed in under 200ms across all 6 columns simultaneously - no segment-size math required, no footnote needed.

This change addresses Issue #1 (the primary glanceability failure) without touching any other part of the layout, uses only existing tokens (`--auto`, `--review`, `--escalate`), and can be implemented in approximately 10 lines of code change.

---

## ASCII sketch - current vs. proposed column header

```
CURRENT per column:
+------------------+
| 16:00            |  <- 11px mono, --text-dim
| STANDARD         |  <- 9px uppercase, --text-mute   [too small]
|                  |
| +-+              |
| | |  <- cancelled (red, thin)
| | |  <- pending  (blue)
| | |  <- processed (green, tall)  <- load + health mixed
| +-+
|                  |
| 346              |  <- text-sm bold (good)
| 197/132          |  <- 10px mute    [compound, small]
| 9.0%             |  <- 10px escalate [correct colour]
| [live]           |  <- Tag, accent
+------------------+

PROPOSED per column (health dot split out):
+------------------+
| (O)  16:00       |  <- health dot (10px, left) + time (11px)
|      Standard    |  <- 10px mute (removed all-caps, saved 1px)
|                  |
| +-+              |
| | |              |
| | |  <- single-color load bar (--onetap),
| | |     height = ordersIn
| +-+
|                  |
| 346              |  <- unchanged
| 197 proc         |  <- "197 proc" removes the slash ambiguity
| [live]           |  <- unchanged
+------------------+

Health dot colour key (uses existing tokens):
  (O) green  = --auto      : cancel rate <= 4%
  (O) amber  = --review    : cancel rate 4-7%
  (O) red    = --escalate  : cancel rate > 7%   <- POPS at a glance
```

Legend becomes: [O] health (cancel rate) | [bar height] order volume | colours: green ok / amber watch / red elevated

---

## Summary

The Cutoff Wall is structurally sound. It uses the right primitives, correct semantic tokens, and consistent colour usage. The core architecture (6 columns, stacked bar, live accent, countdown chip, summary stats) is solid. The primary failure is an encoding mismatch: the stacked bar conflates two signals (load + health) in a single visual that cannot preattentively surface the health problem. Secondary issues are sub-legible text at 9px, a redundant prose footnote that compensates for the encoding failure, and a mild 8-pt grid violation in column padding.

---

### UX Designer verdict: CONDITIONAL PASS

---

## P0/P1 contributions

**P0 findings from this reviewer:** None. The feature is functional and renders without error. No blocking usability failures (users can still read the data, just not at a glance).

**P1 findings:**

| # | Finding | Issue ref |
|---|---|---|
| P1-UX-1 | Replace stacked bar with single-color load bar + per-column health dot (--auto/--review/--escalate by cancel rate). This is the single highest-impact change - removes the prose-note crutch and makes the 9% cancel-rate slot preattentively visible across all 6 columns. | Issue #1 + highest-impact recommendation |
| P1-UX-2 | Remove the `ml-auto` prose note from the legend row. The wall must communicate its own signal; a footnote naming the problem slot is a design smell. | Issue #4 |
| P1-UX-3 | Raise live-column bg opacity from 12% to 18-20% and unify live-state colour (header chip should use --accent, not --review, or vice versa - pick one). | Issue #3 |
| P1-UX-4 | Remove or merge processed/pending compound label (10px, 2 values separated by slash). Replace with "N proc" single value; pending is recoverable from context. Removes one of seven density layers per column. | Issue #2 |
| P1-UX-5 | Fix 6px padding violations (px-1.5 -> px-2, mt-1 -> mt-2 or remove) to restore 8-pt grid. | Grid compliance |
| P1-UX-6 | Add stale-data state: if last refresh > 5 minutes, replace pulsing dot with static grey dot + "stale" label. Defensively correct for when the component is wired to a real API. | Issue #5 |
