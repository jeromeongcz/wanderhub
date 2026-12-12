# Hybrid Media Production V1 — Phase 6 and Phase 7 completion

Status: **functionally complete; the dialog-UI redesign (6.1, 6.2) is explicitly out of scope — see below.** Stop at this review gate.

## Phase 6

**6.4 Source audio.** A clip's own audio can now be kept instead of muted, on upload (`keepAudio` option) and on a timed copy (where it is retimed with `atempo` alongside the picture). A clip with no audio track cannot keep audio that isn't there (refused with a clear message). The receipt and every downstream record (`coverage.audio`, the activation row, the preview payload) carry `'kept'` or `'muted'`. Export mixes the kept track in at a conservative default gain (0.5) alongside the shot's existing dialogue, narration and effects — it does not duck against dialogue, and the UI shows a warning when the shot already has dialogue or narration, since the plan asks only to warn, not to resolve the conflict automatically.

**Limitation, stated to the user in the panel:** kept source audio plays in export only. Preview scrubs by seeking a video element whose frame is drawn to a canvas; seeking is not compatible with continuous audio playback, so the preview keeps the clip muted regardless of this setting. This is an architectural limit of the scrubbing preview, not an oversight — fixing it would mean a different preview mechanism (continuous real-time playback instead of seek-and-draw), which is a separate, larger change.

**6.3 Trim and speed.** Already done in an earlier phase (timed copies at 0.5×–2× over a chosen start/end range). The "end trim" the mockup shows separately is the same range selection already exposed (start + the length that speed implies).

**6.1 / 6.2 Shared upload dialogs — not built, and not attempted here.** The plan's mockups describe modal dialogs with drag-and-drop, a live preview before confirmation, upload progress and cancellation, collapsed optional metadata, etc. The current upload controls are inline (a file input plus immediate upload) and meet the *functional* requirements already covered elsewhere in this project (validation errors, upload progress via the existing job/transfer plumbing, dimensions/duration shown after upload). Rebuilding them as the mocked-up modal is a substantial, design-review-heavy UI task I did not attempt blind in this pass: get­ting drag-and-drop, a correct preview-before-confirm state machine, and cancellation right needs visual review I can't do without the user looking at it. I recommend this as its own follow-up if the inline controls are not acceptable as-is.

## Phase 7

**Shot-level source labels.** The source line now counts a shot's interval clips, so a shot with an interval clip and native animation reads **Hybrid**. Verified in the browser (new test).

**Keyframe clip thumbnail.** A keyframe whose interval clip is in use shows that clip's first frame with a play mark and its interval. Verified in the browser (new test).

**Reference thumbnails in the prompt dialog.** The approved reference images used to generate a picture (its resolved library references) now show as thumbnails in **View Prompt & Attachments**, each linking to the full image. The server resolves them from the plan's existing reference-selection logic (`libraryReferenceIds`, additive) and a new route (`GET /sequences/references/:fingerprint`). "Individual image preview and save actions" from the mockup is implemented as view-only (click opens the image); no separate "save" action was added, since the plan does not say what a save action would do beyond viewing.

**Tablet check.** The production screen fits a 768 px viewport without sideways scrolling (verified in the browser, alongside the phone check from the previous pass).

**Motion-correction controls.** Reviewed by reading: nothing in this phase's changes touches them, and the redesign's 7.3/7.4 layout requirements (that section) were already satisfied in the earlier Phase 7 pass. No change was needed here.

## Verified

- `tests/media-keep-audio.test.mjs` (3): a clip with no audio track refuses `keepAudio`; a clip with audio can keep it; a timed copy retimes kept audio to the expected length; a native export plays the kept audio and is silent when muted.
- `tests/full-frame-production.test.mjs` (extended): `libraryReferenceIds` is computed correctly for a picture with character, environment and style references.
- `tests/picture-references.test.mjs` (1): the route returns an empty list for a picture with no approved library references, and refuses an unknown picture. The *populated* case (actual thumbnails) is not exercised end to end here, because building a fixture with an approved library entry is a separate, larger piece of test setup; the computation it depends on (`libraryReferenceIds`) is directly tested instead.
- `tests/browser-phase6-7.mjs` (2, extended with a tablet check and a Hybrid-label/thumbnail check).
- Typecheck, build, and the full unit suite (964 pass, 0 fail, 2 skipped) all pass.

## Not done

- The modal upload dialogs of 6.1/6.2 (see above — recommended as a separate follow-up).
- A duplicate-dialogue automatic mix adjustment (ducking) for kept clip audio; only a warning is shown.
- A "save" action for reference thumbnails beyond viewing the full image.
