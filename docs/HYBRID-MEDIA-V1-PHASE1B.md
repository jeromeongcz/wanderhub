# Hybrid Media Production V1 — Phase 1B shared media infrastructure

Status: Phase 1B implemented on `feature/hybrid-media-production-v1` (PR #128). Stops at the Phase 1B review gate. No production screen, playback path or export path uses these candidates yet; that is Phases 2–4 and 8.

## What was built

- **Shared rules** (`app/shared/media-validation.ts`): supported types (PNG, JPEG, WebP, MP4, WebM), size limits, codec allow-lists, dimension and aspect checks, video duration and frame-rate limits, target key format, and non-blocking warnings. Pure functions, usable by the later client dialogs.
- **Ingest module** (`app/server/media-candidates.mjs`):
  - Streams the body to a temporary file, computing the SHA-256 while writing.
  - Sniffs the first bytes, so the file content decides the type, not its name.
  - Probes with ffprobe, checks the container matches the type, applies the shared rules, then renames into place and records the candidate in one transaction.
  - Removes the temporary and final file on any refusal.
- **Table** `media_candidates` (additive, `CREATE TABLE IF NOT EXISTS`, safe to rerun). One row per uploaded version.
- **Routes** under `/api/projects/:id/media-candidates`:
  - `GET ?target=kind:key` lists versions, newest first.
  - `POST ?target=kind:key` uploads one file (raw body, `content-type`, `x-file-name`).
  - `GET /:id` returns one version's record.
  - `GET /:id/file` serves the original with range support.
  - `GET /:id/thumbnail?t=seconds` serves a still: the original for images, one frame cached as `<id>.thumb.png` for videos.
  - `POST /:id/approve` marks one version as the approved version for its target. The previously approved version stays in history.
  - `POST /:id/discard` hides a version from review. The approved version cannot be discarded.
- **Startup sweep** (`app/server/index.mjs`): candidate files and their thumbnails are kept while their row exists. Orphaned thumbnails are removed. The existing rule for `.part` files and scene assets is unchanged.
- **Project deletion** removes candidate files with the project. The database rows go through the existing foreign-key walk, which already includes any new table that references `projects`.

## Lifecycle as built

Upload → validate → (prepare: none in 1B; originals are kept as they arrived, no derivatives) → review (list, file, thumbnail) → approve (one per target; history kept) → discard (only if not approved).

Approval never happens automatically. Approval does not activate anything: nothing in production reads the approved version yet.

## Validation rules

| Check | Rule |
|---|---|
| Type | PNG, JPEG, WebP (image); MP4, WebM (video). Declared type must match the sniffed content. |
| Container | MP4 must be an MP4 container; WebM must be a WebM container. |
| Size | Image 16 bytes to 32 MB; video 16 bytes to 128 MB. Declared size must match what arrives. |
| Codec | PNG, JPEG (MJPEG), WebP for images; H.264 in MP4; VP8 or VP9 in WebM. Others refused with an export hint. |
| Picture | Readable width and height; longest side ≤ 8192; aspect ratio ≤ 4:1; images ≤ 40 MP. |
| Video timing | Duration 0.2 s to 600 s; frame rate 1 to 120 fps. |
| Warnings (not blocking) | Irregular frame timing; clip has its own audio; rotation flag (kept, not applied). |

Original files are never cropped, stretched, rotated or re-encoded.

## Provenance recorded per version

Stored in the row and in `provenance` JSON: source (`manual-upload`), target kind and key, project, original file name, SHA-256, MIME type, byte size, width, height, duration, frame rate, codec, audio presence, rotation, variable-frame-rate flag, upload time, and warnings. External provider, actual prompt, intended style, seed, checkpoint and generation fields are stored as `null`, not invented.

Not yet recorded: scene and shot IDs as separate fields (the target key carries them), production specification revision and dependency versions. These belong with the phases that attach candidates to production.

## Verification

- `tests/media-candidates.test.mjs`: 10 tests, all pass.
  - Content-based type detection.
  - Shared rule decisions and refusal messages.
  - Probe summaries: container mismatch, variable frame rate, rotation, audio.
  - Accepted formats persist as unapproved candidates with provenance and hash. Fixtures: PNG, JPEG, WebP (committed `tests/fixtures/media/navy-64x48.webp`, because this ffmpeg build has no WebP encoder), MP4 with audio, silent MP4, WebM.
  - Refusals with reasons: unsupported codec (MPEG-4 part 2), 0.1 s clip, 400×50 image, wrong declared type, damaged file, oversize image.
  - No file left behind after a refusal; an incomplete body is refused.
  - Approval is explicit, one approved version per target, history kept, discard rules.
  - Cross-project access returns 404 for reads, files and approval.
  - Video thumbnail made on demand and cached; image thumbnail is the original.
  - Restart: candidate record, approval and original bytes survive a server stop and start (bytes compared exactly); deleting the project removes the files.
- Full unit suite: 894 tests, 891 pass, 2 skipped (pre-existing), 1 failed on the first run: `choosing a macOS narrator…` timed out under full-suite load. It passes when run alone (1.7 s). Not related to the media code; not fixed here.
- Typecheck: clean after fixing two strict-null errors in the shared rules.
- Production build (`npm run build`): passes, exit 0.

## Not done in 1B (gaps)

1. **Stale-target prevention.** Targets are validated by format only. Resolving a target against the current plan, and rejecting a request for an outdated one, belongs to Phases 2–4.
2. **Universal progress.** The upload is one request with no job record: the job table requires a scene, and a project-level upload has none. The browser shows transfer progress only. Integration with the job queue is still required before Phase 3.
3. **Heavy-job lock.** ffprobe and the thumbnail frame grab do not take the machine-wide heavy lock. Both are short, but the rule in AGENTS.md is not yet met for media preparation.
4. **Cancelling an upload in flight.** There is no cancel route. A dropped connection removes the partial file.
5. **Restoring discarded versions.** Discard hides a version; there is no route to bring it back yet.
6. **Frame import route unchanged.** `POST /api/projects/:id/sequences/import/:key` still accepts PNG only and still creates image candidates for production frames. Video is deliberately not routed there, so nothing in the current production pipeline sees video candidates.
7. **No review UI.** Candidates are reviewable through the API only. The dialogs and review panels are Phases 6–7.
8. **Mac mini not tested.** Everything here ran on this Mac.

## Modified files

- `app/shared/media-validation.ts` (new)
- `app/server/media-candidates.mjs` (new)
- `app/server/index.mjs` (module wiring, routes, startup sweep, project deletion)
- `tests/media-candidates.test.mjs` (new)
- `tests/fixtures/media/navy-64x48.webp` (new, 84 bytes)
- `docs/HYBRID-MEDIA-V1-PHASE1B.md` (this report)
- `PROGRESS.md` (Phase 1B entry)

Stop at the Phase 1B review gate. Phase 2 is not started.
