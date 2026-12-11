# Adaptive Motion V3 — Phase 7 production integration (offline part)

Status: implemented for review on `feature/adaptive-motion-production`. Only the parts that can be checked without live generation or rendering are here. No merge, Phase 8 or live generation is authorized.

Baseline: `main` at `f88e563` (Phases 0–6 merged).

## What is implemented

- **Export timing for planned states** (`tests/adaptive-motion-production-v3.test.mjs`): every benchmark state sequence passes the shared presentation check at both 24 and 30 fps. A state that shares its presentation frame with the next one is refused. This uses the same half-open evaluator as the native export; it is **not** a rendered export.
- **Cost per accepted image** ([production-cost.ts](../app/shared/production-cost.ts)): attempts per accepted image, and seconds only when the generation estimate is measured. With no accepted image, or only the planning fallback, the cost is reported as unknown or none, never invented.

## What already existed and was not changed

- The optional opening-frame approval gate is unchanged. Phase 7 does not make it mandatory.
- The single-heavy-job lock covers image generation and rendering as before.
- The regeneration recipe and its revision checks are unchanged; this phase did not add a new one.

## Not verified

- **Real export.** No video was rendered. Playback and export at 24/30 fps are verified only by the offline timing check.
- **Real cost.** No generation was run, so no measured seconds exist. The planning fallback remains a fallback.
- **M1 memory and swap** under production load: no sampler or threshold exists, as the Phase 0 hardware audit recorded.
- **Recipe reuse across regeneration** on real artwork.
- **Opening gate interaction** with adaptive shots on a live project.
