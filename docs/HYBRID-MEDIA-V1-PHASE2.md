# Hybrid Media Production V1 — Phase 2 reference artwork

Status: Phase 2 implemented on `feature/hybrid-media-production-v1` (PR #128). Stops at the Phase 2 review gate. Phase 3 is not started.

## What was built

**Upload Image** on every reference card (characters, environments, objects; not on cards that share another card's identity).
- `POST /api/asset-list/:id/upload` with the raw picture as the body, `content-type` and `x-file-name`.
- The picture becomes a **candidate of that asset** in the existing reference workflow (`imagegen_results` with `requirement_id`). It appears in the card's review area and version history, can be approved with the existing "Approve this reference" action, can be restored, and the approved picture is used for conditioning through the existing `localAsset` path.
- Nothing is approved automatically. An upload whose identity has changed since it was uploaded is refused approval until confirmed, the same as a generated picture.
- Accepted: PNG, JPEG, WebP. Refused with a reason: video and other types, mismatched content, damaged files, empty or incomplete bodies, anything over 16 MB (the limit at which conditioning can read an image), and projects with no scene (uploads are stored against a scene, as generated pictures are).
- A completed job row records each upload, so it appears in the job list.

**Copy Prompt** on every reference card.
- `GET /api/asset-list/:id/external-prompt` returns the external prompt: same identity, style and composition as the native prompt, with no word budget and no omission for length.
- Deterministic: no AI request, no ComfyUI, no image-generation budget. Works with ComfyUI offline.
- The UI copies the text and shows success only after the clipboard accepts it. If the clipboard is unavailable, a selectable text box opens instead.

**Card layout.** Upload image and Copy prompt are two equal outlined buttons in one row, below the generation action. Generation stays the primary action.

## Decisions

1. **Reference uploads use the existing reference tables, not `media_candidates` from Phase 1B.** Reference approval, history, restoration and conditioning are built on `imagegen_results`, `asset_requirements` and `assets`. A second candidate table would split them. `media_candidates` stays for targets that have no existing workflow (later phases).
2. **Recorded style is not claimed.** An upload's `renderingStyle` is `null` ("No recorded style; check it by eye" in the UI). The project's selected style is recorded as `intendedStyle`. The existing style-match rule treats an unrecorded style as unverified, not as a mismatch, so uploads are not blocked by it.
3. **Identity is recorded at upload.** An upload records the identity revision it was made for, so editing the character later makes it outdated until someone confirms it.
4. **Inspection.** The same pixel checks as generated pictures run on uploads. JPEG and WebP are decoded to a temporary PNG of the same size for the check only; the stored file is untouched.
5. **Native prompts are unchanged.** Both native and external prompts now come from one function (`referencePromptPlan` in `app/shared/reference-prompt.ts`). The native record keeps its exact shape, because it is stored with generated pictures and read by approval checks.
6. **Field selection is unchanged in both profiles.** The external profile differs only in its word budget. Fields the native compiler already leaves out ("Relative scale", "Appearance restrictions") and a character description that is replaced by appearance fields stay out of both. Confirm this is the intended behaviour for external copies.

## Verification

- **Native prompts byte-identical.** A snapshot of 162 cases × 2 model families (324 comparisons) was captured before the refactor and is checked by `tests/reference-prompt-profiles.test.mjs`: 0 differences after the change. Cases cover every rendering style, all three kinds, face on and off, tags on and off, long descriptions, visible-text requests and hand-written prompts.
- **External profile.** Keeps every sentence of a long description, has no word budget, is deterministic, and copies hand-written prompts as written.
- `tests/reference-upload.test.mjs`: 7 of 7 pass. Covers candidate creation with no automatic approval, approval, a second version and restoring the first, JPEG and WebP accepted, video and mismatched content refused, the 16 MB limit refused before reading, the identity-change confirmation, the scene requirement, the copied prompt's determinism, and 404 for unknown assets.
- `tests/browser-reference-upload.mjs`: 2 of 2 pass at 1280 px and 390 px. The two buttons have equal height and width and sit in one row; Copy prompt shows the success message or the fallback text box; an uploaded picture becomes a candidate labelled "Uploaded image · not generated" and never shows an empty seed. Run against the built client with no ComfyUI.
- Full unit suite: 906 tests, 904 pass, 0 fail, 2 skipped (pre-existing).
- Typecheck clean. `npm run build` passes.

## Not done in Phase 2 (gaps)

1. **New-candidate indicator** when an approved reference already exists (the gate asks for it). Not built.
2. **Upload progress in the job queue.** The upload is one request. The card shows a busy label while it runs, and a completed job appears afterwards; in-flight progress is not in the job queue.
3. **Source information** in the candidate details. The candidate shows "Uploaded image · not generated" and the Generation Evidence popup says the style is not recorded, but there is no separate "uploaded from file X" line.
4. **Heavy-job lock.** The probe and the JPEG/WebP inspection decode do not take the machine-wide lock. Both are short.
5. **Upload cancel and restore of discarded versions** (carried from 1B).
6. **Mac mini not tested.**

## Modified files

- `app/shared/reference-prompt.ts` (external profile, shared plan function; native output unchanged)
- `app/server/imagegen/engine.mjs` (native prompt through the shared plan; `externalPrompt`)
- `app/server/imagegen/reference-upload.mjs` (new)
- `app/server/index.mjs` (two routes, upload module wiring)
- `app/client/api.ts` (`uploadReference`)
- `app/client/imagegen-inspector.tsx` (buttons, handlers, copy fallback, uploaded-image label)
- `app/client/studio.css` (button row)
- `tests/reference-prompt-profiles.test.mjs`, `tests/reference-upload.test.mjs`, `tests/browser-reference-upload.mjs` (new)
- `tests/fixtures/reference-prompt-cases.json`, `tests/fixtures/reference-prompt-native.snapshot.json` (new)
- `docs/HYBRID-MEDIA-V1-PHASE2.md` (this report), `PROGRESS.md`

Stop at the Phase 2 review gate. Phase 3 is not started.
