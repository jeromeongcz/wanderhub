# Hybrid Media Production V1 — Phases 8 and 9 (status)

Status: **Phase 9 partly implemented. Phase 8 gate not met.** This is a status note, not a completion claim.

## Phase 9 (partly)

**Generate Missing skips covered keyframes.** A keyframe whose shot plays an approved entire-shot video is covered, so Generate Missing does not make it again (`generationTargets` with the covered set). Explicit choices (Generate All, or one picture) still include covered pictures, as the plan asks for an explicit scope.

**Gallery counts.** The gallery status shows **N to generate** without covered keyframes, and **N covered by video** for them. Readiness counts (`inspect`, `planningBudget`) already excluded them.

**Already in place, not changed here:** approval separation (a manual upload is a candidate and nothing is approved automatically); shot approvals depend on the active source (approval signatures include `shot_video_sources`, so changing the active clip requires a new approval).

**Not done in Phase 9:** the inactive-historical-artwork count; dependency invalidation for contextual (non-generation) relationships; scene-level revalidation tests after a source change.

## Phase 8 (gate not met)

**Built earlier:** the full-shot source rule (`shotSourceAt`), one export path for preview and export (`sourceVideoScene`), and a trimmed clip's start (Phase 6).

**Not built:**
- Interval video activation. A keyframe clip cannot be made the active source, so hybrid playback (an interval video with native animation for the rest) does not exist.
- Timeline validation of coverage, gaps and ordering (8.3). With one full-shot source per shot there is nothing to conflict, but no validator runs.
- Continuity guidance at media boundaries (8.5). No boundary previews and no warnings.
- Simultaneous movement handling (8.4): suppressing native transforms that the clip already bakes in.
- Playback speed (Phase 6 item).

## Verified

- Typecheck and build pass.
- `tests/generation-covered.test.mjs` (1): Generate Missing skips covered keyframes; other intents and unchanged cases behave as before.
- Full unit suite: 943 tests, 941 pass, 0 fail, 2 skipped.
- Browser: `tests/browser-shot-source.mjs`, `tests/browser-opening-frame.mjs`, `tests/browser-preview-clip.mjs` pass.

## Not verified

- The gallery's "covered by video" count in a browser (not asserted by a test).

## Phase 9 (counts with interval clips)

A keyframe is covered when the approved clips on both sides of it play: the interval before it and the interval after it (`keyframeCovered` in `app/shared/interval-coverage.ts`). A keyframe next to native animation is still needed, because native animation needs its picture at that point. A keyframe of a shot with an active full-shot video is covered as before. The opening is never covered by this rule.

The server marks each picture as covered (`covered` on each artwork row of the sequence report). Generate Missing, the readiness counts, and the gallery all use that one rule, so they agree.

Already in place: a manual upload is only a candidate until it is approved, and activation needs an approved clip (9.1); changing a shot's clips changes its compiled form, so its approval must be given again (9.4).

Not done: the count of inactive historical artwork, and dependency invalidation for contextual (non-generation) relationships (9.3).

Verified: `tests/interval-coverage.test.mjs` (1), `tests/keyframe-coverage-counts.test.mjs` (1: the second of two keyframes between clips is covered, the first is not, the opening never is), the full unit suite (960 pass, 0 fail, 2 skipped), and the gallery, shot-source, opening-frame and preview browser tests.
