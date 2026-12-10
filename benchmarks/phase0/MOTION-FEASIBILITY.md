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

## Phase 5 addendum: can pixels gate motion? (2026-12-10)

Question: can an automatic pixel check reject crossfades used for required subject movement, and accept real movement?

Method: `src/motion-diagnostic.mjs` compares each 192×108 proxy frame (6 fps) with the previous one, per 4×4 tile, unshifted and shifted by up to ±6 px. A transition is `displaced` when a changed tile matches a shifted copy clearly better than no shift, and `blend` when it changes without displacement. Run on the six existing renders (`motion/results` MP4s, no re-render):

| Render | displaced | blend | none |
|---|---:|---:|---:|
| walk rig | 1.00 | 0.00 | 0.00 |
| walk keys (crossfade) | 0.00 | 0.52 | 0.48 |
| press rig | 0.00 | 0.35 | 0.65 |
| press keys (crossfade) | 0.00 | 0.47 | 0.53 |
| doors rig | 0.00 | 0.59 | 0.41 |
| doors keys (crossfade) | 0.00 | 0.47 | 0.53 |

Threshold sweep (displacement ratio 0.5, 0.7, 0.85) changed nothing for press and doors.

Findings:
- The walk "displaced" result comes from the scrolling ground and hedges (pure translation), not from the figure's legs. The check measures background translation.
- Press (a rotating arm) and doors (occlusion, revealed light, gradient panels) produce no block match. Their real motion is classified as `blend`, the same as a crossfade.
- So no automatic pixel rule here can reject crossfades without also rejecting real articulated motion. A pixel gate would be wrong in both directions. The tool stays a diagnostic with tests (`motion-diagnostic.test.mjs`), and it must not be used to accept or reject shots.

Phase 5 gate: not passed. Options for the next decision:
1. For procedural rigs (this repository's own renderer), export joint and state values per frame and verify the articulated action from data, not pixels. Feasible here, and it covers the walk, press and doors prototypes.
2. For imported clips or generated frames, a sub-pixel motion method would be needed, which means a new dependency. Justification required first.
3. Human review of each required-action clip at full resolution, with the crossfade and continuity metrics as supporting evidence.

Not done in Phase 5: continuous-movement improvements in the production renderer, motion editing, and changes to clip import. Scene import already accepts MP4 and WebM (README). It was not re-tested in this phase.

## Phase 5 decision: per-frame rig state (adopted)

Route chosen: verify articulated motion from per-frame rig state, not from pixels.

How it works:
- `motion/scene.js` computes numeric state for each action (`walkState`, `pressState`, `doorsState`). The drawing uses the same values. `window.__rigState(t)` exposes them. Keys mode returns the same blend the frames show, so holds are visible in the data.
- `motion/verify-rig.mjs` (`npm run verify:rig` in `benchmarks/phase0`) loads the current scene in headless Chromium and samples the state at 30 fps. It checks each action's own rules.

Results (current scene):

| Variant | Result | Failing checks |
|---|---|---|
| walk rig | PASS | none (feet on the ground, hip stride, 0.95 s period, arms opposite, knee flexion, no hold > 0.1 s) |
| press rig | PASS | none (hand reaches the button, finger depresses, lamp lights and stays lit, arm returns, no hold > 0.1 s) |
| doors rig | PASS | none (monotonic opening, fully open by 2.2 s, full travel, no hold > 0.1 s, floor 2 to 3) |
| walk keys (crossfade) | FAIL | feet lift (1.18 px gap), hip range 0.35 rad, period undefined, hold 1.00 s |
| press keys (crossfade) | FAIL | hand 29.7 px from button at 0.8 s, press peak 0.50, lamp off at 1.4 s, arm not back, hold 0.50 s |
| doors keys (crossfade) | FAIL | open 0.967 at 2.2 s, travel 172.2, hold 0.50 s, floor switch not at 0.6 s |

Controls:
- Negative control: the walk with zero hip amplitude (temporary copy, `SCENE_JS` override) fails the hip-range and period checks. The authored walk passes.
- Equivalence: the three rig variants were re-rendered after the refactor. Per-second frame change matches the committed continuity results exactly (walk 0.785 / 0.864 / 0.867 / 0.797; press 0.026 / 0.020 / 0.013; doors 0.301 / 0.493 / 0.022). Drawing did not change.

What this proves, and what it does not:
- It proves the authored articulated state of these prototypes and that keyframe crossfades fail on that state. The checks are the prototype's own rules.
- It does not prove the pixels. The rendered contact sheets were reviewed separately (Phase 0). Pixel-level validation of articulated motion is still not automatic. The displacement diagnostic from this phase is not a gate.
- It does not cover imported clips, generated frames, or the production renderer's existing sequence methods (rig, layered, frames). Those need their own state export before they can be checked this way.
- The walk's foot-contact and gait checks follow from the same formulas that draw the figure. The re-render check confirms the drawing did not change, not that every drawn pixel is correct.

Phase 5 status: the rig-state route is adopted and verified for the three prototypes. The motion gate is therefore defined for procedural rigs only. Production-renderer motion and clip import remain open.
