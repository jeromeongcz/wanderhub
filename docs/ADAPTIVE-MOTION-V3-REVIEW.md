# Adaptive Motion V3 — Phase 5 visual-state review

Status: implemented for review on `feature/adaptive-motion-review`. The user authorized Phase 5 only. No merge, Phase 6 work or live generation is authorized.

Baseline: `main` at `720df1f` (Phase 4 `bdb02ed` and the Phase 0–3 commits are merged). Phase 5 is branched from there.

## What is implemented

One pure module, [app/shared/motion-review.ts](../app/shared/motion-review.ts), plus a readout section in the existing **Action-aware motion plan** ([motion-planning-readout.tsx](../app/client/motion-planning-readout.tsx)).

- **Visual-state timeline.** One row per state: time window, the movements that overlap it, subject assignments with phase and action, expected change, and artwork status. Artwork status is `unknown` unless the saved-artwork check has supplied it.
- **Insert a state** at a chosen time. Existing state IDs and manual directions move with their states. The inserted state gets a new ID.
- **Adjust timing** of one state. It must stay between its neighbours; the text and ID are unchanged.
- **Record a limited-animation decision** or alternative as text in the shot's existing planning note. It does not change timing, states, coverage findings or approvals.
- **Proposal diff** (pure function): added, removed, retimed and reworded states by ID, and the count of new artwork. Compatibility with existing artwork is reported as `unknown` whenever a state is added or reworded.
- **Stale-proposal check**: a proposal records a basis hash of its sequence; a change to the sequence makes it stale and it is refused.

Every edit goes through the shot editor's existing change path, so it is an unsaved draft edit until saved. An unsaved edit disables the saved-artwork cost check, as before.

## Not implemented (blocked or deferred)

- **AI expansion for a selected movement.** The existing scoped repair (`scopedRepair`, `creative.tsx`) generates proposals per **shot**, not per movement, and its preview/apply flow lives in the large `creative.tsx` surface. Scoping it to one movement and wiring a preview with accept/reject is the remaining Phase 5 work. No AI request was added.
- **Suggest additional states locally.** Not built. The policy's phase suggestions are shown as text; no filler state is generated.
- **Replan a selected movement** as a separate action. The readout recalculates its recommendation from the current shot on each render, but there is no separate replan control.
- **Artwork cost of an applied edit** is not computed. The proposal diff counts new states, but compatibility with approved artwork is `unknown`; the saved-artwork planner is the authority and was not re-run for edits.
- **Approval invalidation after an edit** was not verified through the artwork pipeline. The module keeps state IDs stable, but whether saved frames are reused is left to the existing fingerprints and was not tested here.

## Verification

- `tests/motion-review-v3.test.mjs` (8 tests, synthetic sequences): timeline windows and movement overlap; insertion keeps IDs and manual directions; invalid insert times, duplicates, still sequences and the 24-state limit are refused; timing moves only within neighbours; a moved state stays technically valid at its new time; proposal diff categories and artwork counts; stale proposal refusal; limited-animation text is bounded.
- `tests/browser-adaptive-motion-planning.mjs` extended: at 1440 and 390 px the timeline is shown, a refused insertion is explained, a valid insertion adds a row, an unsaved edit disables the artwork check, and the saved plan is unchanged.
- Not run: the full unit suite and full browser suite (AGENTS asks for targeted checks during incremental work). Inherited native-export parity failures on Linux CI are unchanged.

## Preservation

Approved narration and dialogue, shot duration, unchanged state IDs and manual directions are not modified by any function here. No artwork is generated, deleted or re-approved. No live AI request, ComfyUI generation, sample video or new dependency was added.
