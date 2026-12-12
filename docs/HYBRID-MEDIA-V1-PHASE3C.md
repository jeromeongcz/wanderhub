# Hybrid Media Production V1 — Phase 3C activation of a full-shot video (server side)

Status: **Phase 3C server side implemented**. The activation control is not in the UI: it waits for Phase 8 preview, so that preview and export show the same picture. Stop at the 3C review gate.

## What 3C does

**Activation record.** One row per shot (`shot_video_sources`, additive) records which approved full-shot video is the shot's picture: candidate, content hash, MIME type, coverage, required length, and the receipt from approval.

**Endpoints** (server only)
- `GET /api/projects/:id/shots/:shotId/source-video` returns whether a clip is active and its receipt.
- `POST /api/projects/:id/shots/:shotId/source-video` with `{candidateId}` activates a clip.
- `POST /api/projects/:id/shots/:shotId/source-video/remove` returns the shot to its native picture.

**Activation rules.** The clip must be:
- an opening-frame video, approved, with a receipt, and of entire-shot coverage;
- fitting (within one frame at 24 fps of the shot length);
- for this shot (the opening frame's shot), 404 if the shot does not exist;
- current: the shot's coverage is re-resolved from the plan, and a changed shot or opening refuses activation (409 "upload it again").

**Export.** A shot with an active clip is exported as that clip:
- the clip replaces the picture and the native layers, effects and camera are not drawn;
- the shot's dialogue and sound effects (its sequence audio) are kept, and its captions are kept in the subtitle output;
- the native picture is used for every other shot, exactly as before.

**Approvals.** The shot's signature includes the active clip only when one is active. Shots without a clip keep their existing signatures, so earlier approvals stay valid. Activating or removing a clip changes the signature, so the shot's approval and the composition approval go out of date and must be approved again. The approval cache is keyed on the activation records too.

**Native export fix.** A sequence shot that carries a clip used to be treated as a sequence, so the file was read as a still and the render failed. The native export now decides by the file: a clip is drawn as a video, and the sequence still supplies its audio and cues. This change is in `app/server/export/native.mjs` and is covered by the export test below.

## Verification

- `tests/shot-video-export.test.mjs`: 1 of 1 passes, with a real native HyperFrames render (Chrome). A 3-second 24 fps clip whose frames carry their own index is exported as a shot with a voice track and a native fog effect and character layer present in the shot description. Result: 72 of 72 output frames show the clip frame at the same time; the dialogue starts at 0.500 s; the effect and layers are not drawn.
- `tests/shot-video-activation.test.mjs`: 3 of 3 pass.
  - Activation is refused before approval, for a short clip, and for an unknown shot; it succeeds after approval, and removal returns the shot to native.
  - A clip for another shot cannot be activated.
  - The export scene for an activated shot is the clip, with its audio and captions kept, no native layers or effects, and a refused non-video clip.
- Full unit suite: 919 tests, 917 pass, 0 fail, 2 skipped (pre-existing).
- Typecheck clean. `npm run build` passes.

## Not done or not verified

1. **Activation control in the UI** — waits for Phase 8 preview, so preview and export match.
2. **Preview** does not show the clip yet (Phase 8). Until then, activation through the API would make export differ from preview; this is why the control is not in the UI.
3. **Readiness counts** are not changed: covered keyframes still count as missing in the generation counts. Only the shot's signature is changed.
4. **Captions drawn over the clip.** Subtitle output keeps the captions; the on-picture caption overlay is drawn only for native sequence shots, so a clip shot does not show it. Not verified.
5. **Approval staleness** follows from the signature change. It is not tested end to end through the approval routes (the test set-up does not approve a full export).
6. **Full-project export with an activated clip** is not run. The export test uses a constructed scene with the same shape.
7. **Trimming, speed and source audio** (Phase 6) are not available for clips.
8. **Heavy-job lock** for the clip probe and the export render: not changed.

## Modified files

- `app/server/sequence/source-video.mjs` (new): the export scene for a clip, and the active-clip record shape.
- `app/server/sequence/production.mjs`: activation table, activation and removal, the clip on compiled shots, the approval cache key, the export substitution.
- `app/server/index.mjs`: the three endpoints.
- `app/server/export/native.mjs`: a clip is drawn by its file type; a clip shot keeps its sequence audio and cues.
- `tests/shot-video-activation.test.mjs`, `tests/shot-video-export.test.mjs` (new)
- `docs/HYBRID-MEDIA-V1-PHASE3C.md` (this report), `PROGRESS.md`

Stop at the 3C review gate. Phase 8 (preview parity and the activation control) is the next dependency.

## Gaps closed after the first 3C report

- **Captions over a clip shot.** Cues are drawn over an activated shot's clip while the cue is on (`app/server/export/native.mjs`, one caption routine for sequence and clip shots). Verified by a native render: the caption box is dark while the cue is on and the clip is white outside it (`tests/shot-video-export.test.mjs`, 2 of 2).
- **Missing counts.** The keyframes of a shot whose picture is an active clip are no longer counted as missing pictures. The opening is still counted (its own approval stands). Verified in the activation test: missing pictures fall after activation.
- Still not done: the activation control in the UI (Phase 8), preview of the clip (Phase 8), and an end-to-end approval-staleness test through the approval routes.
- Full unit suite after these changes: 923 tests, 921 pass, 0 fail, 2 skipped. Typecheck and build pass.
