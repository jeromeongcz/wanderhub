# Hybrid Media Production V1 — Phase 6 clip trimming (part)

Status: **Phase 6 partly implemented: trimming. Playback speed and keeping source audio are not started.** Stop at the Phase 6 review gate.

## What it does

**Long clips can be used.** A clip longer than the interval it covers is approved from a start the user chooses. The start is never guessed: approval without one is refused. The start must leave the full required length (`start + required ≤ clip length`, within one frame at 24 fps). The approved clip uses exactly the required length from that start.

**The start is carried through.** It is recorded in the approval receipt (`trimStartSeconds`), stored with the shot's activated clip (`shot_video_sources.trim_start`, additive column), and used by:
- export: the clip scene's `mediaStart` is the start (`sourceVideoScene`);
- preview: the clip is read at the shot's time plus the start (`shotSourceAt`).

A clip of the exact length has start 0, as before.

**Panel.** A long clip shows a **Start at (s)** control, the span it uses, and **Approve trimmed video**.

## Verified

- Typecheck and build pass.
- `tests/clip-trim.test.mjs` (3): the export scene and shot-source rule use the start; approval refuses a missing start and a start that leaves too little length, accepts a valid one; activation keeps the start; a native render of a trimmed clip matches the source frame at the start plus its own time, 72 of 72 frames.
- `tests/media-candidates.test.mjs`, `tests/opening-video-coverage.test.mjs`, `tests/shot-video-activation.test.mjs`: pass.
- Browser: `tests/browser-shot-source.mjs`, `tests/browser-preview-clip.mjs`, `tests/browser-opening-frame.mjs`: pass.
- Full unit suite: 939 tests. One failure (approve without a body returned 415) was fixed; the affected files pass after the fix. The full suite was not rerun after that one-line fix.

## Not verified

- The start control in a real browser session (the browser tests do not drive it).
- A trimmed preview against its export frame by frame (only the export is checked).

## Not done (Phase 6 scope)

- **Playback speed.** Phase 1A found no speed support. The choice is between a retimed derivative (ffmpeg `setpts`) and a playback rate in the preview. It needs a measured frame check before choosing.
- **Source audio.** The clip's own audio is still muted in export. Keeping it needs an opt-in path through the native audio mix, and the preview would need to play it too.
