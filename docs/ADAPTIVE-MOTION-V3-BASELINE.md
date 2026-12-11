# Adaptive Motion & Visual State Planning V3 — Phase 0

Status: baseline and proposed implementation only. Phase 1 is not authorized by this PR.

## Exact baseline and scope

- Repository: `jeromeongcz/wanderhub` (not the older Wanderer checkout).
- Inspected and fetched `origin/main`: `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`, application package `wanderer@1.0.0`.
- Initial branch `work`, clean tracked/untracked worktree. New branch `feature/adaptive-motion-baseline` starts at that main commit.
- Audit date: 2026-12-11. Verification host: Cloud Linux, Node 24.22.3. Target hardware remains Mac mini M1 / 16 GB; this is not a measurement of that Mac.
- Read repository governance and required provider, architecture, workflow, UI, progress and benchmark documentation. Reconciled [Visual Production Quality V3 baseline](VISUAL-QUALITY-V3-BASELINE.md), [its hardware/verification report](VISUAL-QUALITY-V3-PHASE7-8.md), [Regeneration Reliability V2.1 audit](REGENERATION-AUDIT-V2.1.md) and [verification](REGENERATION-VERIFICATION-V2.1.md).
- No application code, approved project, database or media changed. No provider call, image generation, speech generation or video render performed. Tests use synthetic data and existing mock integrations. No dependency added; installed the committed lockfile with `npm ci --ignore-scripts` for checks.

## Findings against the proposed baseline

| Finding | Result and source |
| --- | --- |
| Scene count and shots per scene exist | Confirmed: `CreativeConfig`, `sceneCounts` in [creative.ts](../app/shared/creative.ts); Research & Ideas controls in [creative.tsx](../app/client/creative.tsx). Scene prompt requests the selected shot count **if feasible**, not an unconditional guarantee. |
| No dedicated action-aware visual-state setting | Confirmed: no animation-detail, adaptive-state or facial-priority field in `CreativeConfig`. Existing `minActionsPerShot` is a legacy preference, not an adaptive full-frame state planner. |
| Advanced animation preferences are optional text | Confirmed: `briefGroups.Animation` in [creative-v2.ts](../app/shared/creative-v2.ts), `EnhancedBrief` in [creative-brief-v2.tsx](../app/client/creative-brief-v2.tsx). Motion complexity, intensity, smoothness, continuity, facial and character/camera/environment preferences are optional text. Numeric production preferences are text inputs validated as whole numbers by `briefInput`. |
| Staged scene planner supports up to 24 states per shot | Confirmed: `scenePlanningSchema().properties.shots.items.properties.states` has min 1, max 24. Local compilation and scoped repair also enforce bounded collections. This is a safety ceiling, not a target or quality guarantee. |
| Full-frame artwork follows authored states, not quality caps | Confirmed: `plannedFrames` in [sequences.ts](../app/shared/sequences.ts) returns 1 for static, otherwise all full-frame pose occurrences. Quality caps apply to the retained non-full-frame branch. Occurrences are not necessarily unique generated requirements: reuse/fingerprints are resolved later by `planAssets`. |
| One transition can satisfy current motion coverage | Confirmed by synthetic tests at 24 and 30 fps: `fullFrameDiagnostic` in [motion-coverage.ts](../app/shared/motion-coverage.ts) accepts one distinct-description transition inside a linked interval when subject visibility and timing pass. A six-second walking intention with only preparation and arrival passes. |
| Technical coverage does not establish physical fidelity | Confirmed and already stated in the source comment. Different descriptions of stationary poses also pass; no generated-image semantics are examined. Correct timestamps cannot establish stepping, gait, natural motion or artistic quality. |

## Confirmed causes and limits of the diagnosis

1. The current staged prompt explicitly asks for **a distinct transition** inside each required interval. It also asks for concrete poses and non-repetitive descriptions, but does not deterministically allocate progression according to action duration, complexity, framing, concurrency or budget. Sparse plans can therefore meet its executable contract.
2. The full-frame coverage validator treats that transition as temporal evidence spanning the requested movement. It compares normalized description strings and authored visibility, not actual body poses, phase coverage or continuous movement. It does not distinguish a long static hold from a well-planned sustained walk.
3. Quality no longer increases full-frame state counts. Research & Ideas still says image quality sets an “animated-shot image-count cap”; that description is inaccurate for this path and should be corrected in Phase 1.
4. Production budgets are not an adaptive planning allocator. Advanced production preferences reach scene prompts and review warnings, but generation enforces the saved image budget later. No deterministic policy reconciles the desired progression with the budget before authoring states.

These findings explain why sparse motion can be accepted; they do not establish why any particular provider chose two or three states. No private failed provider response or user project was supplied/mounted for this audit, and none was requested from a live provider.

## Existing path and integration points

| Operation | Current path and Phase 1/next-phase implication |
| --- | --- |
| Configuration and save | Client `patch` stores existing creative config through the Creative engine; server [schema.mjs](../app/server/creative/schema.mjs) and [production.mjs](../app/server/creative/production.mjs) validate config/brief. Extend these, not a new settings store. |
| Script generation | [engine.mjs](../app/server/creative/engine.mjs) uses `narrativePrompt`/`narrativeSchema`; deliberately excludes technical shot planning. `briefSubset` passes Story/Script here. Motion preferences should not cause script rewriting. |
| Scene generation/regeneration | The same engine selects `scenePlanningPrompt`/`scenePlanningSchema`; `scenePlanningContext` currently carries Visual, Animation, Audio and Production brief fields plus shots-per-scene. `compileScene` produces retained full-frame sequences and movement intentions, checks exact approved speech, and preserves unmodified scenes. |
| Legacy full-plan/refinement paths | Engine retains `buildPrompt`, targeted scopes and compatibility validation. Do not assume updating only the staged scene prompt reaches every refinement. Wire the same resolved preferences into relevant scopes with tests; leave script-only/identity-only requests unaffected. |
| Motion repair | [scoped-repair.mjs](../app/server/creative/scoped-repair.mjs) already proposes **new** full-frame states, preserves original IDs and occupied timestamps, limits the merged state count to 24, previews results and requires acceptance. `repairCandidates` currently targets unresolved coverage, not action-specific adequacy for already-covered walking. Extend eligibility later instead of adding a repair engine. |
| Manual review | Existing shot controls, intentional-still decision/basis, motion diagnostics and pending repair proposals in `creative.tsx`/`motion-coverage.ts` are reuse points. Confirmed stillness is fingerprinted against shot meaning; it must not be inferred from sparse states. |
| Validation | [motion-intent.mjs](../app/server/creative/motion-intent.mjs), `evaluateMotionAtExportRates`, [visual-state-timing.ts](../app/shared/visual-state-timing.ts), shared readiness and production validators reject invalid schedules. Preserve these technical boundaries; add planned-adequacy findings separately. |
| Artwork and cost | [assets.mjs](../app/server/sequence/assets.mjs) compiles authoritative fingerprints/unique requirements, compatible reuse and budget summary. [production.mjs](../app/server/sequence/production.mjs) resolves current candidates, approvals, references, opening gates and generation budget. Use this planner for costs, not raw state counts. |
| Dispatch and regeneration | Existing authoritative generation recipes, source lineage, state overrides, revision checks and protected settings from Regeneration Reliability V2.1 remain authoritative. Plan expansion must not submit generation automatically or replace approved artwork. |
| Preview/export | [assemble.mjs](../app/server/sequence/assemble.mjs) compiles validated shots; [sequence-frame.ts](../app/shared/sequence-frame.ts) selects/draws states for client preview and [native export](../app/server/export/native.mjs). Existing 24/30 presentation-frame tests protect parity. Do not build another scheduler. |

`sceneBasis` fingerprints planning context; `compatibleSceneBasis` retains historical receipts. Merely adding default fields to that context could invalidate approvals even without changing artwork. Avoid that migration side effect. Settings must affect future requested planning, not silently recompile saved approved plans.

## Capability matrix

“Implemented” below describes code/contracts and targeted tests, not newly verified artistic output.

| Area | Existing implementation | Limitation / planning rule |
| --- | --- | --- |
| Still compositions | One complete static image; holds, native camera and screen-space effects | Additional artwork is unnecessary for camera motion alone. |
| Full-frame physical movement | Ordered authored complete images, end-exclusive timestamps, final holds, frame-rate checks | No inferred intermediate body poses or natural gait. More images do not guarantee smoother motion. |
| Cycles and loops | `sequence-frame.ts`/`playback.mjs` loop phase, speed and holds; action occurrences and explicit action cycles for retained structured execution | Repeating full frames can reset location/background. Reuse only after checking composition and supported timing; not a locomotion solution by itself. |
| Multiple subjects | Registered IDs, per-state visibility, subject pose/placement/action/importance/facing/depth/target/change overrides; acting/primary conditioning ranking | One identity image adapter in the current workflow. Full-frame generation must preserve all subjects; independent articulated animation is not supplied by these records. |
| Facial expression and blink | Full-frame expression changes can be authored as visual states; optional face references and framing checks already exist | No dedicated full-frame automatic blink planner, facial rig or universal facial interpolation. A brief blink must survive the selected fps. |
| Speech | Approved narration/dialogue allocation, local/imported audio, speech duration/alignment and speaker records | Do not generate one complete image per word or assume speech timing animates the face. |
| Mouth techniques | `audio.mjs::bindMouth` binds supplied phones/visemes to subject-matched three-pose mouth artwork, or optional `autoMouthFrames`. `sequence-frame.ts` draws a tracked three-pose mouth patch; landmark analysis/explicit controls exist | These require prepared assets or usable landmark data and compatible composition. Not universal or verified natural lip-sync from ordinary full-frame keyframes. No live facial tracking verified here; keep advanced/optional, no mandatory layer return. |
| Camera/environment | Deterministic pan/tilt/zoom/shake and screen-space fog/rain/snow/embers/wind/water/fire/shadow/light in shared renderer | These do not establish articulated walking, interaction or true 3D camera travel. |
| Transitions | Existing state holds/hard changes and bounded action-schedule opacity transitions | Alpha blending is not optical-flow interpolation or anatomical morphing. No new interpolation model, skeleton, video diffusion or automatic in-betweening found in the retained path. |
| Visual review | Quality V3 authored state diagnostics, area-based image-change warnings and per-criterion human review | Pixel change cannot separate character motion from lighting/background; acceptance remains human review, unverified stays unverified. |

### Budget and hardware

- Reuse `Asset generation budget`, `Maximum unique assets`, `Local generation time preference` and current generation preferences. Review warns on budgets; the generation endpoint blocks submissions over its saved image limit. Neither silently inserts or deletes motion phases.
- `creative-review.ts` currently estimates time using available observations or a 180-second fallback; it returns a measured-sample count. Future displays must distinguish that fallback from measured local performance. Do not present it as an M1 measurement.
- Production summaries also expose measured generation timing/resource records. Reference artwork, unique shot requirements, reusable artwork, repeated occurrences and output video frames must remain separate counts.
- Existing single-heavy-job lock applies to image generation/rendering and related heavy local work. The prior hardware audit found no integrated memory-pressure/swap sampler or agreed stop thresholds. M1 generation time, accepted-image cost and safe memory/swap thresholds remain unverified.
- The 24-state ceiling bounds individual shots, not total project cost. Do not raise it, or install models/nodes, as part of these additions.

## Proposed additive configuration (not implemented)

Extend `CreativeConfig` with one optional object; use the existing versioned save/revision mechanism and server validator. Proposed stable API values:

```ts
motionPlanning?: {
  version: 1;
  detail: 'limited' | 'balanced' | 'detailed';
  stateMode: 'adaptive' | 'ai' | 'manual';
  facialPriority: 'minimal' | 'important-visible' | 'detailed';
  multiCharacterPriority: 'story-critical' | 'important-recurring' | 'flexible-extras';
};
```

- New-project suggested selection: Balanced / Adaptive / Important visible / Story-critical. These are planning preferences, not a renderer capability guarantee.
- For an existing project with no object, leave it absent and preserve current behavior/receipts. Do not persist or fingerprint inferred defaults simply by loading or saving unrelated settings. Opt-in edits require normal revision checks and explicit replanning review.
- Explicit structured selections take precedence over the **same preference** expressed in optional text. Preserve text verbatim as additional direction; surface a conflict when it asks for incompatible creative behavior instead of silently discarding it. Required authored action, approved speech, technical safety and explicit reviewed creative decisions remain authoritative.
- No duplicate numeric budget fields, second plan model, movement whitelist or new renderer-method registry. Keep settings out of script-content fingerprints when they do not change the script; include explicitly selected settings in relevant new planning/refinement requests with compatible historical receipt handling.
- Do not introduce a `coveragePassed` boolean. Later policy/validation should compute separate technical validity, planned adequacy/reasons and human artistic-verification state from current data. Advisory ranges cannot be hard count minimums.
- Reuse `stateDirections` and `subjectStates` for visibility/framing/pose/expression/change/conditioning information. Add movement-phase metadata only in the later planning phase if existing fields cannot represent it without ambiguous duplication.
- Do not add an always-on opening-frame approval rule: retain the existing configured opening gate. The roadmap's production integration must respect that setting rather than turn optional gates into mandatory ones.

## Recommended Phase 1 boundary

For Claude Code, after explicit review approval:

1. Add the optional versioned settings object, bounded enum validation and backwards-compatible load/save tests.
2. Add compact Research & Ideas controls using existing UI components; keep advanced text optional and show the precedence rule. Correct the image-quality cap description.
3. Resolve preferences in one helper for relevant staged scene generation, regeneration, refinement and scoped-motion-repair context. Test every route and existing script/scene receipt preservation; do not implement the deterministic recommendation policy yet.
4. Display existing authoritative artwork/reuse/budget data only where available. Label measured versus unknown time; do not invent estimates from detail mode.
5. Stop with a PR to main. Phases 2–8 require further authorization.

Phase 2 should then add explainable recommendations, initially advisory, to the existing motion-coverage system. Never rewrite sparse but intentionally approved existing projects or treat count ranges as artistic acceptance.

## Verification and remaining blockers

- New synthetic fixture: [adaptive-motion-baseline.mjs](../tests/fixtures/adaptive-motion-baseline.mjs).
- New characterization tests: [adaptive-motion-baseline.test.mjs](../tests/adaptive-motion-baseline.test.mjs), 10 passing, covering both rates, sparse walking, semantically stationary descriptions, duplicate states, visibility, zero-duration final states, intentional still, 24-state/quality behavior, prompt preference propagation and conditional mouth cues.
- Focused existing timing/staged/full-frame/action suites plus the new tests: **91 passed**, no failures/skips/TODOs. Command:
  `node --test tests/adaptive-motion-baseline.test.mjs tests/staged-creative.test.mjs tests/full-frame-production.test.mjs tests/action-playback.test.mjs tests/sequence-v3-follow-through.test.mjs tests/pose-timing-repair.test.mjs tests/timing-review-fixes.test.mjs`.
- Compatibility checks: **48 passed**, no failures/skips/TODOs. Command: `node --test tests/sequence-local-performance.test.mjs tests/scene-scoped-editing.test.mjs tests/visual-quality-v3-baseline.test.mjs tests/visual-quality-v3-multi-character.test.mjs tests/visual-quality-v3-review.test.mjs tests/regeneration-reliability.test.mjs`. Together with the timing group: **139 passed**. These suites use isolated temporary projects and mock services; no real workspace is touched.
- `npm run typecheck`: passed. `npm run build`: passed; existing Vite chunk-size advisory remains (main JS approximately 856 kB). `git diff --check`: passed.
- Browser/full native-render suite not rerun: no runtime or UI changes, and Phase 0 introduces no new output acceptance claims. Existing documentation reports unresolved Linux native export image-difference failures around 5.4–6.2 against limit 4; Mac evidence passes around 2.7–3.0. This is historical evidence, not a new reproduction or fix.
- Live provider compliance, new artistic movement, actual M1 time/memory/swap and full-frame facial quality remain unverified. No production data was modified and no live call is needed to proceed to the additive settings phase.
