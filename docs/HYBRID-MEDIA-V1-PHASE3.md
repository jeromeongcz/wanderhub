# Hybrid Media Production V1 — Phase 3 opening frame

Status: **Phase 3A implemented**. Phase 3B (full-shot and opening-interval video uploads) and Phase 3C (activation of an approved full-shot video in export) are **not started**. Stop at the 3A review gate.

## Why the split

The Phase 3 brief combines three things with different dependencies:

- Opening image upload needs only the existing frame import path and a PNG derivative for JPEG and WebP. (3A)
- Copy Prompt for an opening frame in the brief means the external prompt compiler, which is Phase 5. Phase 3A copies the authored prompt instead, as described below. (3A, partial)
- Full-shot video upload needs candidates, coverage rules and explicit approval. Activating it in export needs the Phase 8 source resolver and export wiring. (3B and 3C)

## What 3A does

**Upload image (opening frame).**
- The frame import route (`POST /api/projects/:id/sequences/import/:key`) now accepts PNG, JPEG and WebP for production frames. Before, it accepted PNG only.
- A JPEG or WebP is converted to a PNG of the same size with FFmpeg, decoded once, and no crop, scale or rotation is applied. The converted PNG is the production picture, and it goes through the existing candidate, preparation and approval path. The uploaded file is kept as its own asset, named "Original · <file name>".
- The candidate records `original` (asset, MIME, bytes) and `normalization` (from, to, method, colour conversion). A JPEG records that its YUV colours were converted to RGB by the decoder.
- A conversion that changes the picture size is refused. A file that cannot be read is refused with a reason. A failed upload removes both the converted and the original file.
- Nothing is approved automatically. The candidate is `binding: null` until the existing approval action is used.

**Copy prompt (opening frame).**
- `GET /api/projects/:id/sequences/prompt/:key` returns the frame's authored prompt and negative prompt, unchanged, with `omitted: []`.
- No AI request, no ComfyUI, no image-generation budget. Deterministic.
- Limitation: this is the authored prompt, not the Phase 5 compiled external prompt. Native generation can add style guidance that is not in the copied text. Whether the authored prompt already names the rendering style has not been verified for every frame.

**Opening-frame controls.** On the opening frame's row only: Upload image (PNG, JPEG, WebP) and Copy prompt, as two equal buttons. A selectable prompt box appears when the clipboard is not available. "Prompt copied" appears only after a real copy.

**Uploaded picture label.** An uploaded candidate is labelled "Uploaded image · not generated" instead of showing an empty seed. This also applies to reference candidates from Phase 2.

## Verification

- `tests/opening-upload-copy.test.mjs`: 3 of 3 pass.
  - A JPEG upload becomes a PNG candidate of the same size, with the original kept and its bytes identical.
  - A WebP upload is accepted; a video upload is refused for a production frame.
  - The authored prompt is copied the same way every time, with no omission, and an unknown frame returns 404.
- `tests/browser-opening-frame.mjs`: 1 of 1 passes. The opening frame's Upload image and Copy prompt are present, equal in height, and Copy prompt shows its confirmation or the selectable box. The test opens the collapsed sections with script, so it checks presence and visibility of the controls, not the click path a user takes through the sections.
- Full unit suite: 909 tests, 907 pass, 0 fail, 2 skipped (pre-existing).
- Typecheck clean. `npm run build` passes.

## Not verified

- Preparing and approving an uploaded opening picture end to end with the existing review steps. The import route and candidate record are tested; approval is not.
- The converted picture's visual fidelity beyond size and format (no visual review of colours).
- Mac mini M1 performance. FFmpeg conversion of a 32 MB image has not been timed.

## Gaps and open items

1. **Phase 3B** (full-shot and opening-interval video candidates in `media_candidates`, coverage recorded, explicit approval, nothing activated) — not started.
2. **Phase 3C** (activation of an approved full-shot video in export, with readiness counts) — not started, depends on Phase 8.
3. **Copy video prompt** — not started. Needs the Phase 5 video profile.
4. **External compiled prompt for opening frames** (Phase 5) — 3A copies the authored prompt instead.
5. **Heavy-job lock** for the FFmpeg conversion — not taken, same gap as Phases 1B and 2.
6. **Upload progress** shows as a busy label, not in the job queue.

## Modified files

- `app/server/index.mjs` (frame route accepts JPEG and WebP; conversion; prompt route)
- `app/server/sequence/production.mjs` (`externalFramePrompt`)
- `app/client/api.ts` (`uploadOpeningImage`, `openingPrompt`)
- `app/client/sequence-production.tsx` (opening-row controls)
- `app/client/imagegen-inspector.tsx` (uploaded-image label)
- `tests/opening-upload-copy.test.mjs`, `tests/browser-opening-frame.mjs` (new)
- `docs/HYBRID-MEDIA-V1-PHASE3.md` (this report), `PROGRESS.md`

Stop at the 3A review gate. Phase 3B is not started.
