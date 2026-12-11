# Adaptive Motion V3 — Phase 8 offline verification

Status: offline verification run on `test/adaptive-motion-v3` from `main` at `dd1e2fb` (Phases 0–7 merged). No code was changed for Phase 8 beyond the test-suite list entry and this report. Artistic acceptance was **not** run and needs separate authorization.

## Mandatory checks (local, macOS)

| Check | Result |
| --- | --- |
| Typecheck | 0 errors |
| Production build | passes |
| Unit tests (`npm test`) | 877 tests: 875 pass, 0 fail, 2 skipped, 0 todo |
| Smoke (`tests/browser.mjs`) | passes |
| Browser suite (`npm run test:browser` list) | 62 of 62 pass |
| Export parity and native HyperFrames tests | `tests/browser-export-parity.mjs` is in the browser list and passes here; `tests/export*.test.mjs` run in unit tests |

## Browser tests outside the suite

- `tests/browser-motion-expansion.mjs` (Phase 5): 2 of 2 pass at 1440 and 390 px. It is now added to the `test:browser` list in `package.json`.
- `tests/browser-production-capability.mjs`: **not in the suite and not run**. Its 4 tests were already failing before this phase: the test predates two product changes. The visual-specification gate (`0c926f3`) blocks scene work until approved, and the "Edit" control it expects is no longer shown. I added approval setup and then stopped, because fixing its UI steps would mean rewriting the test. The change was reverted, so the file is unchanged.

## Inherited and known differences

- GitHub Linux CI runs the export parity tests at 24 and 30 fps. Those two tests have failed in CI on `main` since before these phases; this run passed them locally on macOS. The CI difference was not investigated and is not caused by Adaptive Motion V3.
- Earlier PRs were merged while CI was pending. CI results for #116–#118 were not re-read here.

## What the offline suite covers for V3

- Motion coverage, policy, scene planning, settings, baseline and coverage (`tests/motion-coverage-v3`, `adaptive-motion-*`, `motion-planning-*`).
- Review and expansion: `motion-review-v3`, `motion-expansion-v3`, `motion-apply-integrity-v3`, and the browser expansion test.
- Speech and face checks: `speech-planning-v3`.
- Production timing and cost: `adaptive-motion-production-v3`.
- Face references, multi-character, visual-state, review and style tests from Visual Production Quality V3.

## Not verified

- Artistic acceptance: whether the planned states look like the intended movement in generated images or exported video. Requires separate authorization and live generation.
- Live provider behaviour: no provider was called in any test.
- Measured M1 memory, swap and generation cost: no sampler or measured samples exist.
- Lip-sync or facial animation: not claimed; mouth movement is outside the renderer's verified capabilities.
- Retiming an approved state's effect on saved artwork (Phase 5).
