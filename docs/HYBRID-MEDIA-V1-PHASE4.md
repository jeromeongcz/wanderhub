# Hybrid Media Production V1 — Phase 4 individual keyframes

Status: **Phase 4 implemented for keyframes as candidates**. Using keyframe clips in the shot, combining them with native animation, and switching a keyframe between image and video are **not** done: they need the Phase 8 resolver and composition, the same dependency as Phase 3C. Stop at the Phase 4 review gate.

## What Phase 4 does

**Upload image (keyframe).** Each keyframe row offers an image upload (PNG, JPEG or WebP). JPEG and WebP become a same-size PNG, and the original is kept, as for the opening (Phase 3A). Nothing is approved automatically.

**Copy prompt (keyframe).** Each keyframe row offers Copy prompt: the authored prompt and negative prompt, unchanged, with no word budget and no AI request.

**Upload video (keyframe).** A keyframe video covers that keyframe's own interval, resolved from the schedule:
- it starts at the keyframe's time;
- it ends at the next keyframe's time, or at the end of its sequence for the last keyframe;
- the server works this out from the approved plan. If the schedule cannot define the interval, the upload is refused with a message to upload the picture instead.

The fit, approval, receipt and outdated rules are the same as for opening videos (Phase 3B): a clip fits within one frame at 24 fps; only a fitting, current clip can be approved; a changed plan marks the clip outdated.

**Activation is not available for keyframe clips.** Only an opening's entire-shot clip can be activated (Phase 3C). A keyframe clip is refused for activation with a 409.

## Verification

- `tests/keyframe-media.test.mjs`: 3 of 3 pass.
  - A keyframe clip's coverage starts at its keyframe time and ends at the next; a clip of exactly that length fits and can be approved, and its receipt says `keyframe`.
  - A clip of the wrong length is refused for approval, and a keyframe clip is refused for activation.
  - The keyframe's authored prompt is copied (`profile: authored`), and a JPEG keyframe picture is accepted with its original kept and nothing approved.
- Earlier tests still pass after the change to the opening count: `opening-video-coverage`, `shot-video-activation`, `opening-upload-copy` (12 of 12 in the regression run).
- `tests/browser-opening-frame.mjs` extended: the keyframe rows offer Copy prompt and a video upload. Passes.
- Full unit suite: 922 tests, 920 pass, 0 fail, 2 skipped (pre-existing).
- Typecheck clean. `npm run build` passes.

## Also changed

- The opening's coverage now uses the same frame count as the keyframe times that the production screen shows (the planned pictures of the sequence), so the opening interval and the keyframe intervals agree.

## Not done

1. **Combining uploaded keyframe clips with native animation** in the same shot, and suppressing native transforms for a covered interval: needs the Phase 8 composition.
2. **Switching a keyframe between approved image and approved video** and activating a keyframe clip: needs the Phase 8 source resolver.
3. **Readiness and generation counts** for keyframes covered by a video: not changed.
4. **Overlapping movements in one interval:** a keyframe clip must show every action in its interval (Phase 4.3). The clip's content is not checked; only its length is.
5. **Keyframes of other kinds** (partial-frame or non-animated sequences) are not offered video coverage: the schedule for them is not defined here.
6. **Preview** of a keyframe clip: not shown (Phase 8).
7. **Trimming and speed** (Phase 6): long clips cannot be approved.

## Modified files

- `app/server/sequence/production.mjs` (`keyframeCoverage`; opening count aligned with the keyframe times)
- `app/server/index.mjs` (coverage dispatch: keyframe or opening)
- `app/server/media-candidates.mjs` (keyframe targets accept video with keyframe coverage)
- `app/client/api.ts` (`uploadFrameVideo`, `frameVideos`)
- `app/client/sequence-production.tsx` (keyframe rows offer Upload image, Copy prompt and video; the image upload accepts PNG, JPEG and WebP)
- `tests/keyframe-media.test.mjs` (new); `tests/browser-opening-frame.mjs` (extended)
- `docs/HYBRID-MEDIA-V1-PHASE4.md` (this report), `PROGRESS.md`

Stop at the Phase 4 review gate.
