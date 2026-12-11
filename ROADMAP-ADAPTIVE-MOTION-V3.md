# Adaptive Motion & Visual State Planning V3

Repository: `jeromeongcz/wanderhub`. Target: Mac mini M1, 16 GB unified memory.

## Authorization and current status

Phases 0–4 are merged to `main`. The user authorized Phase 5 on `feature/adaptive-motion-review`; it is implemented in part and stops for review. Phase 6 is not authorized. See [coverage implementation and evidence](docs/ADAPTIVE-MOTION-V3-COVERAGE.md). The existing validator now distinguishes technical validity, planned adequacy and artistic verification. Stop at the Phase 4 PR; no Phase 5, merge or live generation is authorized.

Baseline: `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`. Findings, capability matrix, proposed schema, existing mechanisms, known failures and verification: [Phase 0 report](docs/ADAPTIVE-MOTION-V3-BASELINE.md).

## Phase gates

| Phase | Branch | Scope | Status |
| --- | --- | --- | --- |
| 0 | `feature/adaptive-motion-baseline` | Source/settings/capability audit; regression fixtures; additive proposal | Audit and fixtures complete; review pending |
| 1 | `feature/adaptive-motion-settings` | Optional persistent detail/planning/facial/multi-character preferences; correct quality wording; consistent request context | Implemented; review pending |
| 2 | `feature/adaptive-motion-policy` | Explainable shared action/duration/framing/budget recommendations and movement phases; advisory ranges | Implemented; review pending |
| 3 | `feature/adaptive-motion-scene-planning` | Staged planner integration, meaningful subject-specific states, approved speech/timing preservation | Implemented; review pending |
| 4 | `feature/adaptive-motion-coverage` | Separate technical validity, planned adequacy and artistic verification; extend existing validator | Implemented; review pending |
| 5 | `feature/adaptive-motion-review` | Reviewable targeted state expansion; preserve IDs/artwork; explicit acceptance | Implemented; review pending. Timeline, insert, timing, decision, proposal diff, movement-scoped AI expansion with per-movement accept, local suggestions and replan done. Not verified: expansion UI in a browser; artwork-cost and approval invalidation after an applied expansion. See [Phase 5 review](docs/ADAPTIVE-MOTION-V3-REVIEW.md) |
| 6 | `feature/adaptive-motion-dialogue` | Subject-matched speech/facial/concurrent-action planning within verified renderer capabilities | Implemented for review: speech and face checks and planner wording. No lip-sync claimed; mouth technique unverified. See [Phase 6](docs/ADAPTIVE-MOTION-V3-DIALOGUE.md) |
| 7 | `feature/adaptive-motion-production` | Existing recipe, opening gates, cost and native playback/export integration | Offline part implemented: export timing checks at 24/30 fps and cost per accepted image. Live export, measured cost and M1 resources not verified. See [Phase 7](docs/ADAPTIVE-MOTION-V3-PRODUCTION.md) |
| 8 | `test/adaptive-motion-v3` | Comprehensive offline regression/browser/native verification; optional separately authorized artistic tests | Offline verification run: typecheck, build, 875 unit pass, smoke, 62 browser pass, expansion browser test added to the suite. Artistic acceptance not run. See [verification](docs/ADAPTIVE-MOTION-V3-VERIFICATION.md) |

Each phase starts from latest applicable main after its predecessor is reviewed/merged with explicit authorization, uses one feature branch and PR to main, and stops for review. Never merge automatically. Claude Code is the proposed implementation agent for subsequent authorized phases.

## Non-negotiable constraints

- Reuse full-frame ComfyUI artwork, existing planner/asset fingerprints, motion coverage, shared timing evaluator and native HyperFrames. No parallel production engine.
- Advisory state ranges must not become mandatory image counts. A deliberate still remains one image; more images do not guarantee smooth motion.
- Preserve required creative motion, approved scripts/narration/dialogue, state IDs, compatible artwork, approvals and history. Budget conflicts require an explicit reviewed alternative, never silent removal of movement phases.
- Distinguish repeated state occurrences, unique artwork requirements, new images and exported video frames.
- Facial and multi-character preferences cannot promise rigs, interpolation or accurate full-frame lip-sync. Keep anonymous crowds collective rather than inventing per-person identities.
- Coordinate with Visual Production Quality V3 authored subject/review fields and Regeneration Reliability V2.1 authoritative recipes/revision protection.
- Retain existing optional opening-frame approval behavior and single-heavy-job safeguards. No new mandatory models, nodes, paid APIs or live generation without separate approval.
- Artistic acceptance and M1 resource performance remain separately verified, never inferred from passing structural tests. Keep Wander Studio untouched.
