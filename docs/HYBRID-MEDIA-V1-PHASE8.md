# Hybrid Media Production V1 — Phase 8 (timeline foundation)

Status: **Phase 8 gate not met.** This step adds the timeline model only. Preview and export are unchanged, and keyframe clips still cannot become the active source.

## What this step adds

`app/shared/source-timeline.ts`:
- **validateTimeline**: reports a shot with no length, a clip that ends before it starts, a clip past the end of the shot, two overlapping clips, a boundary that is not on a frame at 24 or 30 fps, and a clip that starts before its first frame.
- **sourceAt**: the source at each shot time. A clip shows the last frame at or before that time, from its trim start, and holds its last frame at its end. Outside every clip the shot shows native animation.
- **boundaries**: each media change (native to video, video to native, the start of a video) with review notes. The notes say what to check and do not claim the two sides match, because technical metadata cannot show visual continuity.

## Verified

- `tests/source-timeline.test.mjs` (4): resolution by time, the held last frame, overlap, out-of-range and off-frame reports, and boundary notes.
- Typecheck passes.

## Not done (Phase 8 gate)

- **Keyframe clips as active sources.** Activation and the export of a shot whose interval is a clip, with native animation on either side.
- **Preview and export use the timeline.** Both still use the full-shot rule (`shotSourceAt`).
- **Simultaneous movement (8.4).** Suppressing native transforms that a clip already contains.
- **Continuity boundary previews (8.5).** Adjacent boundary frames are not shown.

## Decision needed

Native animation around a clip interval needs export to cut the shot's animation to the time before and after the clip. The options are:
1. Split the shot into separate export scenes (native, clip, native), each with its own slice of the animation.
2. Keep one scene and draw the clip over the native animation for its interval, with the animation still running underneath.

Option 1 matches the existing scene model and keeps native motion exact; option 2 is less work but duplicates motion that the clip already contains.
