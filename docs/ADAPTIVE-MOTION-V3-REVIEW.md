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

## Continuation: the items previously listed as not built

- **Movement-scoped AI expansion.** `scopedRepair` accepts an optional list of sequence IDs. A named full-frame movement is expanded even when its coverage is already adequate, because the person asked for more states. Every other sequence in the shot is left out of the request. The start request (`sequenceIds`) reaches the same confirmed, single-job repair path as before. No automatic repair loop was added.
- **Expansion checks.** An expansion may skip the "must gain coverage" rule, but timing validity, presentation at 24/30 fps, the 24-state limit and the regression check (no movement that worked may stop working) still apply.
- **Preview and acceptance.** Each proposed change carries a diff (added, removed, retimed, reworded, unchanged, new artwork, compatibility) and a basis hash of its movement. The readout shows the preview and an **Accept this movement's change** button, which applies only that sequence through the existing per-sequence apply path. Accepting is never automatic.
- **Stale proposals are refused on apply.** A proposal whose movement changed after it was made is rejected with a `stale_proposal` conflict before any change is applied.
- **Local state suggestions.** The readout lists where a state may be missing: a gap inside a movement longer than the advisory hold threshold. Only a time is suggested, with a button that fills the insert time. The description is written by the person. No filler state is produced.
- **Replan.** The readout has a "Recalculate this movement's advisory plan" control. It recalculates the local recommendation from the current shot and changes nothing. It is a refresh, not a new planner.

## Gap closure (second continuation)

- **Shot summary**: seconds, planned state occurrences, movements with complexity, advisory range and findings, and the artwork cost. The cost reads `unknown` until the saved-artwork check has run, then shows the shot's new-image count from that check.
- **Preview by state**: every state in a proposal, with its status (added, removed, retimed, reworded, unchanged) and the times it moves between. It names how many changed states need review and states that other shots are not changed by the movement.
- **Artwork status and thumbnails** in the timeline, from the saved sequence sheet. The status is loaded on request and is refused, with the server's reason, when the plan is not approved.
- **Preservation, tested**: an applied expansion keeps the shot's duration, dialogue and other fields, and every other shot, unchanged. A recorded decision leaves the movement's technical status unchanged.
- **Approval integrity, tested through the draft save that apply uses**: changing one shot withdraws only that shot's approved artwork. The other shot keeps its approval.
- **Browser flow**: `tests/browser-motion-expansion.mjs` drives request, preview and accept at 1440 and 390 px with the provider mocked at the HTTP layer. It also checks the refused artwork status message.

## Still not verified

- **Retiming an approved state.** The fixture that could approve a frames movement fails to approve, so a retime's effect on saved artwork is not measured. Whether an unchanged picture stays compatible after a retime is unknown.
- **Artwork status with an approved plan.** The status view was checked only in its refused case.
- **Engine-level apply with a real provider response.** No provider is called or stubbed; the apply path is covered by reading the code and by the draft-save test.

## Verification

- `tests/motion-review-v3.test.mjs` (9 tests, synthetic sequences): timeline windows and movement overlap; insertion keeps IDs and manual directions; invalid insert times, duplicates, still sequences and the 24-state limit are refused; timing moves only within neighbours; a moved state stays technically valid at its new time; proposal diff categories and artwork counts; stale proposal refusal; limited-animation text is bounded.
- `tests/browser-adaptive-motion-planning.mjs` extended: at 1440 and 390 px the timeline is shown, a refused insertion is explained, a valid insertion adds a row, an unsaved edit disables the artwork check, and the saved plan is unchanged.
- Not run: the full unit suite and full browser suite (AGENTS asks for targeted checks during incremental work). Inherited native-export parity failures on Linux CI are unchanged.

- `tests/motion-expansion-v3.test.mjs` (4 tests): movement-scoped requests name only the chosen sequence; an accepted expansion records its diff, new artwork and basis; invalid or empty expansions are refused with a reason and leave the draft unchanged; a changed movement makes its proposal stale.

## Preservation

Approved narration and dialogue, shot duration, unchanged state IDs and manual directions are not modified by any function here. No artwork is generated, deleted or re-approved. No live AI request, ComfyUI generation, sample video or new dependency was added.
