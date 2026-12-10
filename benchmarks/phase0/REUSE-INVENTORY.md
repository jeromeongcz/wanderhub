# Phase 0 reuse inventory and architectural conflicts (2026-12-10)

Scope: the reuse candidates listed in `SCENE-FIRST-PRODUCTION.md`. Each path was checked in the imported tree at `583cb22`; line counts are from that tree. Behavior is **not audited** here. Only the structure visible from the file list, the store and the step model was read.

## Existing paths (all present)

| Area | Paths (lines) | Phase 0 reading |
|---|---|---|
| Shell and navigation | `app/client/studio.tsx` (567), `step-bar.tsx` (21), `studio.css` (1933) | Top navigation has Home, Create Video, Projects, Assets, Series, Settings. Workflow steps are a floating `StepBar`. Reusable for the persistent four-stage shell. |
| Creative Studio | `creative.tsx` (1083), `creative-story-v2.tsx` (269), `creative-identity-v2.tsx` (119), `sequence-plan.tsx` (186) | Large creative flow; the planning code overlaps the scene/shot planning the spec moves into Scene Production. |
| Scene production and artwork | `sequence-production.tsx` (907), `imagegen-inspector.tsx` (133), `imagegen.tsx` (189), `artwork-review.tsx` (247) | Existing scene-level artwork UI. Likely the base for the Scene Production workspace. |
| Creative and guardrails (server) | `creative/staged.mjs` (420), `speech-sync.mjs` (105), `scoped-repair.mjs` (243) | Staged planning and scoped repair. Matches "no silent script rewrite" if reused as-is. |
| Local artwork (server) | `imagegen/engine.mjs` (1339), `requirements.mjs` (263), `workflow.mjs` (169) | ComfyUI path and requirements. Largest module; reuse without rewriting. |
| Sequence and playback (server) | `sequence/production.mjs` (1140), `playback.mjs` (40), `assemble.mjs` (158), `composition.mjs` (48) | Scene/shot production and HyperFrames composition. `production.mjs` is the main change risk. |
| Composition and audio | `client/sequence-composition.tsx` (71), `server/audio/engine.mjs` (174) | Small; audio engine is reusable for scene audio. |
| Export and publish | `server/export/native.mjs` (269), `export/engine.mjs` (263), `client/export.tsx` (108), `client/publish.tsx` (78) | Native HyperFrames export. Keep as the render path. |
| Persistence and progress | `server/store.mjs` (72), `server/index.mjs` (693), `client/progress.tsx` (42), `client/job-engine.ts` (13), `client/ai-settings.tsx` (156) | SQLite store, routes, progress and provider settings. |

Additional modules not in the spec list but present and relevant: `app/client/speech-timing-workspace.tsx`, `timing-repair-dialog.tsx`, `reference-inspect.tsx`, `visual-review.tsx`, `text-overlay.tsx`, `app/server/timeline.mjs`, `app/server/motion.mjs`, `app/server/gates.mjs`, `app/server/heavy-lock.mjs`, `app/server/publish.mjs`, `app/server/remote-access.mjs`.

## Conflicts for Phase 1

1. **Four-stage model already exists, with different names.** `studio.tsx` labels the workflow `Creative Studio`, `Visuals & Animation`, `Compose & Refine`, `Export & Publish`. The spec's stages are `Creative Studio`, `Scene Production`, `Video Production`, `Publish & Export`. The mapping is direct: Visuals & Animation ≈ Scene Production, Compose & Refine ≈ Video Production. Phase 1 should rename and re-scope the existing stages, not add a second workflow model.
2. **Scene data model already exists.** `store.mjs` has a `scenes` table, scene-linked jobs (one running job per scene) and scene-linked assets. Phase 1 must extend this with shots and keyframes, not create a parallel `scenes` table.
3. **Schema version.** `store.mjs` migrations are at `PRAGMA user_version` 3 (v2 converted five steps to four; v3 changed the assets table). Phase 1 adds version 4 as an additive, idempotent migration with a backup. Existing projects must still open.
4. **Large modules carry the risk.** `sequence/production.mjs` (1140) and `imagegen/engine.mjs` (1339) are the places where scene-scoped regeneration and invalidation would change behavior. Keep changes narrow and covered by the existing tests.
5. **Shot planning sits in Creative Studio.** Shots already exist: `shared/creative-v2.ts` defines `PlanScene.shots` with `ShotSpec` (`seconds`, `motions`, `motionIntents`, `sequences`, `actionCompatibility`), and `store.mjs` has `sequence_shot_approvals`. The spec requires detailed shot planning to move out of Creative Studio into Scene Production. Phase 1 must decide how the existing plan schema is split across the two stages without breaking approved plans.
6. **Action and sequence models exist.** `shared/action-schedule-repair.ts`, `shared/motion-intent.ts` and `shared/draw-motion.ts` already model per-shot actions and motion. Before adding keyframe or clip motion, check how `sequences` maps onto the spec's keyframes.

No conflict blocks Phase 1. Items 1–3 and 5 need decisions and tests in Phase 1; items 4 and 6 need a design check first.
