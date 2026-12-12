# Hybrid Media Production V1 — Phase 10 verification

Status: **Phase 10 acceptance partly verified.** The full-project mixed-media export gate now has a local native-render check; broader audio and source combinations still need coverage.

## Motion & Animation and Scene Preview

Motion & Animation uses the existing sequence preview endpoint and `SequencePlayer`. That shared preview data carries approved full-shot and interval-video sources, so this phase does not add a separate upload workflow. The player now waits for the decoded video frame at the requested media time before drawing, for both full-shot and interval sources. `tests/browser-interval-preview.mjs` opens Motion & Animation, seeks to three points inside an approved interval clip, and checks each clip frame against the displayed playhead time. `tests/browser-preview-clip.mjs` covers continuous playback of an approved full-shot clip.

The Scene Preview path uses the same preview data and player. Existing full-shot and interval preview tests cover the same source-selection behavior; this follow-up's browser check focuses on Motion & Animation.

## Full-project native export

`tests/hybrid-project-export.test.mjs` creates a local two-shot project with approved native artwork, uploads and approves an interval clip for one shot, reviews and approves the shots and composition, then runs the application's full-project export endpoint through native HyperFrames. It checks the resulting MP4 duration and frame count, compares three output frames inside the clip interval with the corresponding stored clip frames, and checks that native artwork resumes at the interval boundary and remains the source in the following shot.

No live AI, ComfyUI request, paid API, model download, sample benchmark or external media service is used. Fixtures come from local FFmpeg generators.

## Verified

- `HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test tests/hybrid-project-export.test.mjs tests/shot-intervals.test.mjs tests/shot-video-export.test.mjs tests/window-audio.test.mjs tests/window-scene-sound.test.mjs`: 11 passed, 0 failed; includes an actual 10-second native export decoded and checked, plus full-shot and interval export/audio checks.
- `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-force-exit tests/browser-interval-preview.mjs`: 1 passed; three seek positions verified in Motion & Animation.
- `WANDERER_BROWSER=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium node --test --test-force-exit tests/browser-preview-clip.mjs`: 1 passed; full-shot clip frame follows the displayed time during playback.
- `npm run typecheck` and `npm run build`: passed. Existing large JavaScript bundle advisory remains.

## Not verified

- Full-project export with kept clip audio and dialogue together. Source audio is muted in preview by design; export audio is covered by existing unit/native-shot tests, not by this project-level fixture.
- Full-project preview-to-export comparison for every source combination (full-shot video, consecutive intervals, image-only and multiple hybrid shots). Existing targeted tests cover individual cases, but not all in one project.
- Mac mini M1 performance, and visual continuity quality beyond frame-source/timing checks.

PR #143's first CI run on commit `ea5e68a` showed the six documented baseline failures plus the new interval-preview check timing out after its two-second frame wait. The browser check now allows up to ten seconds for a paused clip seek to decode; it passes locally. CI for the current PR head (`8880c99`) is queued, so the CI result for that adjustment is not yet verified.
