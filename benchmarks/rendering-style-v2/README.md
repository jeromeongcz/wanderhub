# Rendering Style Consistency V2 — Phase 0 baseline

Captured from `main` at `ab90879`. No AI request and no image generation: production compilers and the test suite's mock ComfyUI.
Nothing here says the pictures look consistent; **live artistic verification is unverified**.

- `compile.mjs`, `capture.mjs` → `baseline.json`: compiled prompts and checkpoint routing for all 18 styles.
- `capture-dispatch.mjs` → `dispatched.json`: checkpoint and CLIP text each workflow received.
- `tests/rendering-style-baseline.test.mjs`: passing tests lock current behaviour; `todo` tests are the gaps below.

## Generation paths

| Path | Where the prompt is built | Style source |
| --- | --- | --- |
| Reference: missing, all, another | `reference-prompt.ts`, through `engine.requirementPrompt` | project config |
| Reference: reuse settings, hand correction | client sends the whole prompt as an override | whatever the sent text says |
| Opening frame, keyframes, regenerations | `sequence/assets.mjs` → `visual-spec.compileFullFrameVisual` → `engine.resolveItems` | project config |
| Motion correction | `sequence-production.tsx` `generateShotArtwork` | stored compiled prompt, cut at 3300 characters, plus the correction |
| Single scene picture | `engine.prompt` → `compileImagePrompt` | project config |
| Failed job retry | `engine.retryJob`, `sequences.retryJob` | saved recipe, guarded by signature or dispatch revision |

Checkpoint routing with SDXL and Animagine installed: Anime and 2D Cartoon go to Animagine XL, the other 16 to SDXL.

## Gaps, each with a `todo` test

| Phase | Gap |
| --- | --- |
| 1 | Script, missing-script and scene-shot planning requests omit the registry's style guidance (the full plan request includes it). |
| 2 | Object references say "product photograph" in every style. |
| 2 | Full-frame shot prompts state the style after about 60 words, behind identity and continuity text. |
| 3 | A hand correction replaces the whole positive prompt, so the style can be dropped. |
| 3 | Reusing a candidate's settings after a style change resends the old style's wording; the result is labelled with the new style. |
| 4 | A candidate made in another style still counts as ready for review. |
| 4 | After a style change an approved reference is flagged stale but its status reads "review", not "outdated". |

## Found by reading the code, not yet tested

- Motion correction sends its text as an explicit prompt, which skips checkpoint formatting; its 3300-character cut would remove the style first, since the style is last.
- Reference candidates without style metadata are treated as compatible (`engine.referenceCompatibility`).
- References get Animagine quality tags whenever routed to Animagine; shot frames get them only for Anime.
- Script writing proposes an "Art style" without being told the selected style, and art-direction prompt text is appended to shot prompts, so the two can conflict.
- Retry of a failed *shot* job after a style change, Prompt Inspector, Version History and Jobs displays were not examined.

## Works today

All 18 styles reach the positive and negative conditioning of reference and shot workflows. A style change flags approved references stale,
keeps their history and gives shot frames new fingerprints. A failed reference job cannot be retried after a style change.
