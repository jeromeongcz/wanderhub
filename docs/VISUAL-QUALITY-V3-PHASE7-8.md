# Visual Production Quality V3 — Phases 7 and 8

## Phase 7 — Hardware audit and controlled experiments

**Status: audit and measurement gap report done. Controlled experiments NOT run. They need explicit authorization.**

### Hardware baseline (Mac mini M1, 16 GB)

| Priority in the spec | What the app does now | Evidence |
|---|---|---|
| One local image or render job at a time | A machine-wide heavy lock covers generation, export, audio and landmark work; a second heavy job waits or is refused | `tests/heavy-lock-machine.test.mjs` (6 tests) |
| One primary identity reference per generation | `selectShotReference` picks one identity; others are textual guidance and the workflow says so | `tests/visual-quality-v3-baseline.test.mjs`, `tests/visual-quality-v3-multi-character.test.mjs` |
| Selective facial reference creation | Face references are optional and created only when asked | `tests/visual-quality-v3-face.test.mjs` |
| Reference and artwork reuse | Approved references and approved pictures are reused; outdated ones are regenerated | `tests/artwork-lifecycle.test.mjs`, `tests/approval-acceptance.test.mjs` |
| Compact prompts | Shot prompts are capped at 3,800 characters and 300 words | `app/shared/prompt-assembly.ts` (`promptLimits`) |
| Targeted regeneration | Corrections regenerate selected keyframes only | `tests/structured-correction.test.mjs` |
| Bounded local inspection | Pixel checks sample a 16×16 grid and an area grid of 32×32 | `app/server/imagegen/inspection.mjs` |

### Deferred items (checked, not built)

- Multiple simultaneous IP-Adapters: not present (one adapter per image).
- Mandatory ControlNet or OpenPose: not present. Pose guidance is optional and needs a chosen local guide.
- Automatic face restoration or face-detailing models: not present.
- Local video diffusion: not present.
- Large global resolution increases: not made; sizes are unchanged.

### Measurements the app records today, and gaps

| Required measurement | Recorded now | Gap |
|---|---|---|
| Generation time | Yes: job timings and per-model averages (`estimateGeneration`) | Not per accepted image |
| Memory pressure, swap growth | **No** | Needs a macOS memory sampler, not built |
| Checkpoint and workflow | Yes: recorded with each picture (`meta.checkpoint`, dispatched workflow) | — |
| Resolution | Yes (`width`, `height`) | — |
| Conditioning method | Yes (`method`, reference purpose and weight) | — |
| Visual identity, facial clarity, action visibility acceptance | Yes, as human look-review criteria (Phase 6) | Only for pictures actually reviewed |
| Number of regeneration attempts | Partly: candidates per frame | Not summarised per accepted image |
| Processing cost per accepted image | **No** | Needs a combined calculation over time and attempts |

### Controlled experiments (not run)

The spec lists six comparisons: body vs facial reference, standard vs stronger identity conditioning, source-based vs
independent keyframes, denoise settings, structured vs generic state prompts, and single-pass vs regional refinement.
Each needs live ComfyUI generations on this Mac, which the standing rules forbid without explicit authorization.
**No memory-pressure threshold has been agreed**, so the "stop at the threshold" rule cannot yet be applied.
No performance number or artistic improvement is claimed.

## Phase 8 — End-to-end verification coverage

Mandatory checks are run on the branch: typecheck, production build, unit tests, browser tests, smoke test and
HyperFrames export parity (`tests/browser-export-parity.mjs`, `tests/export-12s.test.mjs`). Known: on Linux CI the
two export parity browser tests at 24 and 30 fps already fail on `main` and are not caused by V3.

| Spec item | Covered by | Status |
|---|---|---|
| All 18 rendering styles | `tests/visual-quality-v3-styles.test.mjs`, `tests/image-generation-v2.test.mjs` (count) | Covered |
| Every supported regeneration action | `tests/regeneration-reliability.test.mjs`, `tests/structured-correction.test.mjs` | Covered by existing tests; not re-audited action by action |
| Reference approval and replacement | `tests/approval-acceptance.test.mjs`, `tests/image-generation-v2.test.mjs` | Covered |
| Facial-reference lifecycle | `tests/visual-quality-v3-face.test.mjs` | Covered |
| Framing-aware reference selection | `tests/visual-quality-v3-face.test.mjs` (`wantsFace`), `tests/visual-quality-v3-baseline.test.mjs` | Covered |
| Multiple visible characters | `tests/visual-quality-v3-multi-character.test.mjs` | Covered |
| Crowd classification | `tests/visual-quality-v3-multi-character.test.mjs` (extras and crowds never conditioned) | Covered |
| Structured visual-state requirements | `tests/visual-quality-v3-baseline.test.mjs`, `tests/browser-visual-planning.mjs` | Covered |
| Targeted motion correction | `tests/structured-correction.test.mjs`, `tests/visual-quality-v3-review.test.mjs` | Covered |
| Regional refinement | **Not implemented**, so nothing to test | Not applicable yet |
| Queue and retry safety | `tests/generation-reliability.test.mjs`, `tests/image-queue.test.mjs`, `tests/queue.test.mjs` | Covered |
| Prompt-budget protection | `tests/prompt-generation.test.mjs`, `tests/visual-quality-v3-styles.test.mjs` | Covered |
| Compatibility and outdated artwork | `tests/artwork-lifecycle.test.mjs`, `tests/visual-quality-v3-review.test.mjs` | Covered |
| Approval invalidation | `tests/visual-quality-v3-review.test.mjs` (withdrawal on wrong approved picture) | Covered |
| Historical artwork recovery | `tests/sequence-artwork-recovery.test.mjs`, `tests/action-schedule-recovery.test.mjs` | Covered |
| Desktop and mobile layouts | Browser tests at 1280 and 390 px (`tests/browser-visual-planning.mjs`), other browser suites | Partly: not every screen |
| Preview and native HyperFrames export consistency | `tests/browser-export-parity.mjs` (fails on Linux CI, see above), `tests/export-12s.test.mjs` | Covered, with the known CI failure |
| Native HyperFrames regression | `tests/browser-action-render.mjs`, `tests/browser-repair-render.mjs` | Covered |

### Artistic acceptance — NOT done

Requires **separate authorization**. It needs live generation and an exported benchmark video with the six scenes
the spec lists (portrait, two-character interaction, crowd, physical action, expression change, targeted
regeneration). No artistic claim is made. Multi-character consistency, facial quality and movement fidelity are
**not** claimed as solved.
