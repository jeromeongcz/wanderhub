# Phase 9: local 60-second end-to-end measurement

Run: `npm run quality:60s` in the repository root (opt-in; it is skipped in `npm test`). Results: [results.json](results.json).

## What is measured

A 60-second production of six scenes of 10 seconds each, with twelve shots (6 s and 4 s), taken through the same API steps as the app: creative plan, artwork preparation, shot and composition approval, master export at 720p, 30 fps, draft quality.

Measured on this Mac mini (Apple M1, 16 GB):

| Measure | Result |
|---|---|
| Duration and frames | 60.0 s, 1800 frames, 1280×720, H.264 |
| Export time (two real renders) | 80.8 s and 80.3 s |
| Export repeatability | Identical 160×90 gray frame-content hash for both renders, on this host |
| Peak memory (server plus render children) | about 1.6 GB resident |
| Failed jobs | 0 |
| Manual UI actions | 0; 14 scripted API calls |
| Provider requests and tokens | 0; no provider was called |

Stage times for planning, preparation and approval were under 0.1 s each, because they use local fixtures.

## What this does not measure (Phase 9 gate not met)

- **Publishable story and artwork quality.** The artwork is one local synthetic PNG (`artworkImages: 1`). The background is shared across all twelve shots, so the production has no visual variety. Motion quality, character consistency and visual continuity cannot be judged from this run.
- **Generation time and tokens with real providers.** No ComfyUI image generation and no Codex, Claude Code or OpenRouter request ran. Their time and token costs are unmeasured. Live generation needs explicit authorization.
- **Cross-host reliability.** Repeatability is checked on this host only.
- **Retries under real load.** No artwork, provider or render failure was induced, so retry behaviour is not exercised here.

Phase 9 therefore delivers the measurement harness and the local baseline. The publishable 60-second story still needs live artwork and provider runs, which need your explicit go-ahead.
