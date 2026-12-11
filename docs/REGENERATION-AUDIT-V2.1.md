# Regeneration reliability V2.1 — Phase 0 baseline

Recorded on `main` at `d025dcc`, before any change to prompt compilation. No image or AI request was made.

## Existing failures

| Test | Cause | Kind | Change |
| --- | --- | --- | --- |
| `sequence-production`: reviewed endpoint repair | Approved full-frame shots without the motion review made mandatory in `1cfd80f` | Outdated fixture | Confirms motion per shot; asserts approval is refused until then |
| `browser-repair-render` | Same | Outdated fixture | Same |
| `browser-artwork-scope` (1280, 390) | Opening-image box and "View Opening Frame" button replaced by the shot player; dialog and button wording changed | Outdated fixture | Follows the current workflow |
| `browser-artwork-scope` (1280) | The shot player was wider than its column and clipped its text and controls | **Application defect** | `studio.css`: the player's column can shrink, controls wrap; the test now fails on clipping |

## Entry points

Every route ends in `engine.startJob`, which runs `resolveItems` (checkpoint routing, formatting, style protection) at inspection and at dispatch.

| Action | Client | Server | Recipe built from |
| --- | --- | --- | --- |
| Reference: missing, all, outdated | `sequence-production.tsx` `startBatch` | `imagegen/plan` then `imagegen/batch` | current requirement |
| Reference: generate another | `imagegen-inspector.tsx` → `ReferenceInspectDialog` | same | current requirement |
| Reference: regenerate with these settings | `imagegen-inspector.tsx` | same, with `overrides` | **the old candidate's whole prompt and model** |
| Reference: regenerate with suggestion | `artwork-review.tsx` | same, with `overrides` | **the suggested whole prompt** |
| Opening frame, keyframes, generate another | `sequence-production.tsx` `generate` | `POST /sequences` | current frame requirement |
| Motion correction | `generateShotArtwork` | `POST /sequences` with `corrections` | **the stored prompt cut at 3300 characters** |
| Frame: AI suggestion, prompt inspector | `ImagePromptInspector` | `POST /sequences` | **the edited whole prompt** |
| Single scene picture | `imagegen.tsx` | `scenes/:id/imagegen/generate` | typed prompt |
| Retry | Jobs | `jobs/:id/image-retry`, `sequence-retry` | saved items |

## Gaps (`tests/regeneration-reliability.test.mjs`)

These seven were derived from the V2.1 plan; the V2 code review itself was not available to this work.

| # | Gap | Phase | State |
| --- | --- | --- | --- |
| 1 | A motion correction can drop the current visual state and identity | 2 | reproduced |
| 2 | One style phrase counts as complete protection | 1 | reproduced |
| 3 | A negative prompt can exclude the project style | 2 | reproduced |
| 4 | Incompatible previous settings are only refused, with no choice | 3 | reproduced |
| 5 | A style change does not stop the rest of a running reference batch | 4 | **not reproduced**: already stopped, with and without edited prompts |
| 6 | A failed-inspection candidate is missing on screen but not to the server | 5 | reproduced |
| 7 | Retry never compares the dispatched conditioning | 4 | reproduced |
