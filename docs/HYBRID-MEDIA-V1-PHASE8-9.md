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

## Phase 9 (completion)

**Counts.** The sequence report carries `artworkCounts`: missing, pending review, approved, outdated, covered, and inactive historical. A covered picture that still has saved artwork is inactive history; a covered picture is never counted as missing. The categories add up to every picture (`tests/artwork-counts.test.mjs`).

**Clips against the plan (9.3).** Each clip is checked against the plan's interval when the shot compiles. A clip whose interval no longer matches is stale: it is not used in preview, and export refuses the shot until the clip is removed or uploaded again. Nothing is regenerated, and the stale clip’s file is kept. The report lists `staleClips`.

**Approvals (9.4).** A shot's approval fingerprint includes its clips, so activating or removing a clip changes it and an earlier approval no longer applies. Testing this exposed a real bug, now fixed: the approval cache key did not include the interval table, so an approval could be served from cache after an interval changed.

**Contextual relationships (9.3).** A clip's validity depends on the plan's interval only, not on the picture that suggested it, so changing an opening picture does not mark an interval clip stale.

**Not tested.** The stale path (a clip whose interval the plan no longer gives; export refuses it) is implemented but has no test: this test setup cannot change a shot's timing after a clip is used. Treat it as reviewed by reading, not verified.

## Follow-up verification

- Added an API-level regression check that a second approved clip for the same interval is refused while the first is active.
- Added an SRT timing check for a cue inside a clip-owned interval; it remains at the same shot-relative timestamps after windowing.
- Verified with the focused Phase 8/9 suite: 14 passed, 0 failed, 2 skipped. The skips require Chrome for native HyperFrames output. The stale-after-plan-change path remains implemented but untested; native-side boundary thumbnails are also not present.
