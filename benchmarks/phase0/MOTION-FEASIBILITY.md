# Phase 0 motion feasibility (2026-12-10)

**Status: technical render and measured motion complete. Cinematic acceptance not granted; human review of the MP4s is pending.** No live generation, provider calls, paid APIs or model downloads were used.

## Setup

- Host: Mac mini (Macmini9,1), Apple M1, 16 GB. This is the target machine in the scene-first spec.
- Renderer: pinned native HyperFrames 0.10.4 CLI through the existing `benchmarks/phase0` pipeline. One worker, software GPU, 1920×1080, 30 fps, H.264.
- Browser: Chrome for Testing 1228 from the Playwright cache, passed through `HYPERFRAMES_BROWSER_PATH`. No browser download.
- Assets: none. Every prototype is procedural: vector shapes drawn on canvas and driven by the same paused GSAP clock as `src/scene.js`.
- Variants per action:
  - `rig`: continuous procedural motion (joint angles, two-bone arm IK, mechanical movement).
  - `keys`: the same scene sampled at keyframes that are held and then crossfaded. This tests keyframe interpolation between independently generated stills.
- Scripts: `motion/template.html`, `motion/scene.js`, `motion/run.mjs`. Metrics: `motion/results/*.json`.
- MP4s and contact sheets are generated media and are kept outside the repository (scratchpad `motion/` folder). They are not committed.

## Results

Measured on a 160×90 grayscale proxy at 30 fps. "Static" means a frame-to-frame change below 0.01 gray levels (a hold). The existing verifier (`src/verify.mjs`) runs on every render.

| Variant | Length | Render | Existing verifier | Static frames | Longest hold | Mean change per second | Reading |
|---|---:|---:|---|---:|---:|---|---|
| walk rig | 4 s | 9.7 s | pass | 0% | 0.00 s | 0.79, 0.86, 0.87, 0.80 | Continuous gait, scrolling ground |
| walk keys | 4 s | 10.2 s | pass | 61% | 0.97 s | 0.68, 0.69, 0.69, 0.01 | Holds and crossfade ghosting |
| press rig | 3 s | 7.8 s | **fail** | 44% | 0.60 s | 0.03, 0.02, 0.01 | Action legible; whole-frame change is small |
| press keys | 3 s | 7.9 s | pass | 65% | 0.50 s | 0.13, 0.13, 0.00 | Holds and crossfade |
| doors rig | 3 s | 8.3 s | pass | 37% | 0.77 s | 0.30, 0.49, 0.02 | Continuous opening; hold after doors stop |
| doors keys | 3 s | 8.4 s | pass | 66% | 0.97 s | 0.32, 0.45, 0.00 | Holds and crossfade |

Render speed is about 2.4× realtime for the walk and about 2.7× for the press and door clips, with one worker.

### Per action

- **Walking (rig).** The contact sheet shows an alternating two-leg gait with opposing arm swing, body bob, and background scrolling under the figure. Continuity holds with no static frames. Limits: a plain silhouette, no measured foot-slide check, and no full-resolution human review.
- **Button press (rig).** On the contact sheet the arm reaches, the finger presses, the lamp lights, and the arm returns. The existing verifier **fails** this clip. The reason is the verifier, not the render: it checks whole-frame activity, and a small local action barely moves the full frame (median change 0.015 gray levels on the proxy). Localized actions need a region-scoped motion check before the Phase 5 gate.
- **Elevator doors (rig).** Panels slide on a timed ease and the cabin light spills onto the floor. Motion is continuous until the doors stop at 2.2 s, as designed.
- **Keyframe crossfade (keys variants).** The verifier passes, but the motion is wrong for required action. The walk holds for almost 1 s at a time and then blends between poses. The contact sheet shows ghosted limbs. The frame-change spike at the seams is 1.74 against a steady 0.84 for the rig. This confirms the spec's warning: crossfading between stills is not subject movement and must not stand in for required action.

## Not tested

- Compatible keyframe morphing between poses. Only crossfade was tested.
- The imported-clip path (for example a Flow-generated clip). No clip was provided, so this is unverified.
- Motion of the existing raster artwork (B02–B04 from the earlier phase0 suite). Not re-run here; no live generation was authorized.
- Human review of the three rig MP4s at full resolution on the Mac mini.
- Audio and speech timing for these prototypes (none were added).

## Recommended next steps (for review at the Phase 0 boundary)

1. Accept procedural rigs for simple subjects and mechanical objects. The walk, the door and the button all pass the measured continuity check and read on the sheet.
2. Decide the route for character-quality acting. Options: an artist-authored rig, or a test of the imported-clip path with a real clip supplied by you.
3. Add region-scoped action checks to the verifier, so a localized action such as a press is not rejected as static.
4. Review the three rig MP4s at full resolution on the Mac mini before approving Phase 1.

Phase 1 is not started. Waiting for your approval.
