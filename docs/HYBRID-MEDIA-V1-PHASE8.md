# Hybrid Media Production V1 — Phase 8 preview parity and activation control

Status: **Phase 8 partly implemented**. The activation control is in the opening panel, and the preview draws an activated shot's clip. Browser playback of the preview's clip is **not verified**, and mixed-shot playback at every boundary is not verified. Stop at the Phase 8 review gate.

## What Phase 8 does

**One rule for a shot's picture** (`app/shared/shot-source.ts`). A shot whose picture is an active approved clip shows that clip at the shot's own time: no trim, no speed change, held on the last picture past the end. Otherwise the shot shows its native picture. Preview and export both use this decision: export through the clip scene (Phase 3C), preview through the same rule in the player.

**Preview draws the clip.** The shot preview carries the clip's file address. The player draws the clip frame onto the same canvas as the native pictures, seeks the clip when it is out of step with the shot time, and waits for a frame instead of skipping it. Native picture frames are not loaded for a clip shot, and the shot's audio and captions keep playing as before.

**Activation control.** On the opening frame's row, each approved entire-shot clip that is current shows **Use for this shot**. The clip in use shows **Used for this shot** and **Stop using this clip**. Activation and removal use the Phase 3C endpoints. Activation changes what preview and export show, and approvals for the shot must be given again (Phase 3C).

**Readiness for a clip shot.** A shot whose picture is an active clip does not need its native artwork to compile for preview: the clip replaces it. Without a clip, the shot needs its artwork again, and its preview is refused with "Approve missing artwork" (verified).

## Verification

- `tests/shot-source.test.mjs` is folded into `tests/shot-preview-clip.test.mjs`: the rule gives the clip at the shot time, holds the last picture past the end, and gives the native picture otherwise (1 of 1 unit assertion set).
- `tests/shot-preview-clip.test.mjs`: 2 of 2 pass. The preview of an activated shot carries the clip address; after removal the shot's preview is refused until its artwork is approved.
- `tests/browser-shot-source.mjs`: 1 of 1 passes. A user can use an approved clip for its shot from the opening panel, see the confirmation, stop using it, and the page reports no errors.
- Earlier tests still pass, including the native export frame check (72 of 72) and the caption check.
- Full unit suite: 925 tests, 923 pass, 0 fail, 2 skipped. Typecheck clean. `npm run build` passes.

## Not verified

1. **Browser playback of the preview's clip.** The player's clip path runs in the browser code but was not driven through the preview in a test. Frame alignment between preview and export is not measured in a browser.
2. **Mixed shots at every source boundary** (clip to native to clip, between shots, and scene boundaries): not tested.
3. **Scrubbing and seeking accuracy** of the preview's clip: not measured.
4. **Preview and export pixel comparison** at equal timestamps: not measured (export frames are verified separately against the clip).

## Not done

1. **Keyframe clips in the shot:** combining keyframe clips with native animation, and switching a keyframe between image and video (Phase 4 items).
2. **Continuity guidance** at media boundaries (Phase 8.5): not built.
3. **Overlap and gap validation** across the shot timeline (Phase 8.3) beyond the existing checks.
4. **Heavy-job lock** for probing and the preview frame work: unchanged.
5. **Trimming and speed** (Phase 6).

## Modified files

- `app/shared/shot-source.ts` (new): the shot picture rule.
- `app/server/sequence/assemble.mjs`: a clip shot does not need its native artwork to be ready.
- `app/server/sequence/production.mjs`: the preview carries the clip's file address; compile passes the clip shots to assembly.
- `app/client/sequence-production.tsx`: the player draws the clip; the opening panel's Use / Stop controls.
- `app/client/api.ts`: `shotSourceVideo`, `useShotSourceVideo`, `stopShotSourceVideo`.
- `tests/shot-preview-clip.test.mjs`, `tests/browser-shot-source.mjs` (new)
- `docs/HYBRID-MEDIA-V1-PHASE8.md` (this report), `PROGRESS.md`

Stop at the Phase 8 review gate.
