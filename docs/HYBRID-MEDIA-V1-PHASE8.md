# Hybrid Media Production V1 — Phase 8 preview parity and activation control

Status: **Phase 8 partly implemented**. The activation control is in the opening panel, and the preview draws an activated shot's clip; browser playback of the clip is verified for a single shot. Mixed-shot boundaries and scrubbing are not verified. Stop at the Phase 8 review gate.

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

## Browser playback check (closed gap)

`tests/browser-preview-clip.mjs` (1 of 1 passes) opens the scene preview of a single activated shot, presses Play, and reads the preview canvas eight times while it plays. Each read decodes the clip's own frame index from the canvas and compares it with the time the player shows. Eight reads between 0.37 s and 3.2 s each matched the clip frame for their displayed time within one frame. The page reports no errors.

Export of the same clip is checked frame by frame against the clip (72 of 72 frames, `tests/shot-video-export.test.mjs`). Both match the clip at the same times, so preview and export agree on the picture; they are checked separately, not in the same run.

## Not verified

1. **Clip-to-native and clip-to-clip boundaries** in one preview: the check uses a single-shot scene, because a second shot needs approved artwork that this fixture does not have.
2. **Scrubbing and seeking accuracy** of the preview's clip: not measured (the scene player has no timeline control; the shot-card timeline is for native shots).
3. **Preview-to-export pixel comparison in one run**: not measured.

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

## Step 1: a window of a shot's animation (export)

A native scene can now play a window of its shot's animation. `animationOffset` is the shot time the window starts at, and `animationSeconds` is the shot's full animation length, so the camera moves as it does in the full shot. Animation, effects and captions use the shot's time. Scenes without these fields render exactly as before.

Verified: `tests/window-animation.test.mjs` (1). A two-second window starting at two seconds matches frames 48 to 95 of the full four-second shot within a grey difference of 1, and its first frame differs from the shot's first frame. Full unit suite: 942 pass, 0 fail, 2 skipped.

Not yet: audio and captions are not windowed (steps 2 and 3); preview is unchanged (step 4).

## Step 2: audio and captions of a window

In a windowed scene (Step 1), a sequence audio track keeps only the part inside the window, moved to window time (`windowTrack` in `app/shared/shot-window.ts`). Its media position moves with the cut, so the sound at a given moment is the same as in the full shot. Subtitles of a windowed scene show only the cues inside the window, at window time (`windowCue`). The on-screen captions already used the shot's time from Step 1.

Verified: `tests/window-audio.test.mjs` (3). The full shot plays a one-second beep at three seconds; a window from two seconds plays it at one second; a window of the first two seconds plays nothing. Full unit suite: 944 pass, 0 fail, 2 skipped.

Not yet: scene sound (voice and effects tracks of raster shots) is not windowed, and SRT subtitles of a window are not covered by a test; preview is unchanged (step 4).

## Step 3: scene sound and captions of a raster window

A window of a raster shot plays the parts of its scene sound (voice, bed and effects) that fall inside the window, at window time. Each part is cut with the same rule as sequence audio, so a voice that starts before the window plays its later part at the start of the window. Voice captions show only while they are inside the window (SRT output included). The track placement was split into pieces and a window renderer; for scenes that are not windowed the output is unchanged (checked against the previous code for 864 combinations of track, ducking, offset, duration and length).

Verified: `tests/window-scene-sound.test.mjs` (2): a voice at three seconds plays at one second of a window from two seconds, a window that does not cover it is silent, and an SRT caption inside the window appears at window time while one outside does not. Full unit suite: 946 pass, 0 fail, 2 skipped.

Not yet: preview is unchanged (step 4).

## Foundation: source timeline model

`app/shared/source-timeline.ts` (pure): the source at each shot time (`sourceAt`), validation of clip segments (overlap, range, frame alignment, trim) (`validateTimeline`), and the review notes at each media boundary (`boundaries`). The notes describe what to check and do not claim that the two sides match. Verified by `tests/source-timeline.test.mjs` (4).

## Interval clips (Phase 8)

An approved clip for a keyframe, or for the opening interval, can now own its interval of a shot. Activation (`POST /api/projects/:id/shots/:shotId/source-intervals`, remove at `/source-intervals/remove`) uses the same rules as the full-shot clip: approved, fitting (or trimmed), current against the plan, for this shot. An interval may not overlap another interval, and a full-shot video and intervals do not share a shot.

Export: a shot with intervals becomes native windows and clip windows in order (`hybridScenes`). Each window keeps the shot's full animation length and its own start, so the moments match the shot. The timeline is checked for frame alignment at the export rate before rendering. Preview: the player shows each interval clip inside its interval and native animation elsewhere, using the same timeline rule (`sourceAt`).

Approvals: the shot's compiled form carries its intervals, so changing them changes the shot's approval, which must be given again.

Verified:
- `tests/shot-intervals.test.mjs` (3): activation rules (unapproved refused, other shot refused, full-shot conflict refused, removal), window construction, and a native render of a mixed shot in which every frame of the interval shows the clip frame at its moment.
- `tests/browser-interval-preview.mjs` (1): the preview shows the interval clip's frame inside its interval at the displayed time.
- `tests/source-timeline.test.mjs` (4) and the window tests.
- Full unit suite: 951 pass, 0 fail, 2 skipped.

Not done:
- Continuity guidance and boundary-frame previews (8.5).
- Suppressing native motion that the clip already contains (8.4).
- Interval overlap refusal has no test; readiness counts still require every keyframe picture (Phase 9 owns that decision).
- SRT subtitles of interval shots are not tested.

## Continuity review and simultaneous movement (8.4, 8.5)

At each media boundary of a shot, the panel names the boundary by what sits on each side: **Opening image to video**, **Keyframe image to video**, **Video to keyframe image**, or **Video to video**. Each boundary carries the guidance to check identity, pose, framing and environment, and states that no visual comparison was run. Each interval clip shows the first and last frame it plays, and the plan’s changes across it: visible subjects and framing, when the plan states them. The notes come from the plan, so they can say what to look at but never that two sides match.

Simultaneous movement (8.4): an interval clip carries its own motion, so the native camera is off while it plays. The mixed-shot export test shows each clip frame exactly, which means no native transform is added to the clip window. The panel states this for each shot with a clip.

Verified: `tests/continuity.test.mjs` (2) for the rules, `tests/continuity-notes.test.mjs` (1) for a shot with an interval clip (labels, the boundary time, the guidance wording, the movement note), and the full unit suite (956 pass, 0 fail, 2 skipped).

Not done: boundary-frame previews of the native side (the panel shows the clip’s frames only), and comparisons of the images themselves. Those would need a visual review, which the plan does not require.
