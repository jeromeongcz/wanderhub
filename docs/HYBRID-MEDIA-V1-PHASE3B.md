# Hybrid Media Production V1 — Phase 3B opening video candidates

Status: **Phase 3B implemented**. Nothing is activated: approval records a clip, and production is unchanged. Phase 3C (activating an approved full-shot video in export) is not started and depends on Phase 8. Stop at the 3B review gate.

## What 3B does

**Upload video (opening frame)** with a coverage choice: **Entire shot** or **Opening interval**.
- `POST /api/projects/:id/media-candidates?target=opening:<fingerprint>&coverage=shot|opening` stores an MP4 or WebM clip in the media candidate table from Phase 1B.
- The coverage is resolved from the approved plan on the server, not from the browser:
  - **Entire shot:** from 0 s to the shot length.
  - **Opening interval:** from the opening's start to the next visual-state boundary, read from the schedule with the existing keyframe timing. If the schedule cannot define a boundary inside the shot, the request is refused and the user is told to use the entire shot. Nothing is guessed.
- Targets are checked against the approved plan. A fingerprint that is not an opening frame is refused with 404. A picture (not video) on an opening target is refused with 415, pointing to Upload image.

**Fit.** Each clip records its length and the required length. It **fits** when the difference is within one frame at 24 fps (about 0.04 s), **short** when it is shorter, and **long** when it is longer. Trimming is a Phase 6 feature, so a long clip cannot be approved yet.

**Approval.** Only a fitting, current clip can be approved. Approval writes a **receipt**: content hash, MIME type, bytes, coverage, required and clip lengths, fit, audio policy (muted), and `activated: false`. One approved video per opening frame; approving another replaces it in the approved state, and the earlier clip stays in history.

**Outdated.** Each clip is compared with the plan's current coverage on every read. If the shot or opening changed after the upload, the clip is marked outdated, and it cannot be approved until it is uploaded again. Nothing regenerates automatically.

**Audio.** Source audio is recorded as muted by default. It is not mixed anywhere in 3B.

**Nothing is activated.** The opening frame, its approval and its candidates are unchanged by a video upload or approval. The sequence report is compared before and after approval in a test.

## Verification

- `tests/opening-video-coverage.test.mjs`: 6 of 6 pass.
  - Entire-shot clip of the right length fits and can be approved, with a receipt that says `activated: false` and audio muted.
  - Short entire-shot clip is refused for approval.
  - Opening-interval coverage ends at the schedule boundary; a 9 s clip is "long" and refused for approval.
  - Picture on an opening target refused; missing coverage refused; unknown opening frame refused.
  - Clip is not outdated for the current plan.
  - Approval leaves the opening frame and its approval status unchanged, and the clip file is kept.
  - A module-level test changes the resolved coverage and checks that the clip is marked outdated while its earlier approval stays visible.
- `tests/browser-opening-frame.mjs` extended: the coverage choice shows "Entire shot" and "Opening interval", and the upload accepts MP4 and WebM. Passes.
- Full unit suite: 915 tests, 914 pass, 0 fail, 1 skipped. The skipped count was 2 before 3B; the change in skips has not been investigated.
- Typecheck clean. `npm run build` passes.

## Not verified

- Approval of a clip against the real export: not started (3C).
- Clip content, frame accuracy and playback: not checked. Only length is measured.
- An opening-interval clip with a real multi-state opening schedule was tested only through its boundary value, not by playing it back.
- Mac mini M1 timing for probing large clips.

## Gaps

1. **Trimming and speed** (Phase 6). Long clips cannot be approved until trimming exists, and speed is not available.
2. **Activation** (3C, depends on Phase 8): an approved full-shot video is not yet used by preview or export.
3. **Keyframe-interval clips** (Phase 4): not part of 3B.
4. **Video prompts** (Phase 5): not started.
5. **Heavy-job lock** for probing: not taken, same gap as earlier phases.
6. **Upload progress** shows as the picker's state, not in the job queue.

## Modified files

- `app/server/media-candidates.mjs` (coverage, fit, receipts, outdated; additive `coverage` and `receipt` columns)
- `app/server/sequence/production.mjs` (`openingCoverage`)
- `app/server/index.mjs` (coverage parameter; resolver wired lazily)
- `app/client/api.ts` (`uploadOpeningVideo`, `openingVideos`, `approveOpeningVideo`)
- `app/client/sequence-production.tsx` (`OpeningVideos` control on the opening row)
- `tests/opening-video-coverage.test.mjs` (new); `tests/browser-opening-frame.mjs` (extended)
- `docs/HYBRID-MEDIA-V1-PHASE3B.md` (this report), `PROGRESS.md`

Stop at the 3B review gate. Phase 3C is not started.
