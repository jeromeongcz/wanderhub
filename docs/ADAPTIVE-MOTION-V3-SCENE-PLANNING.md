# Adaptive Motion V3 — Phase 3 integration

Status: implemented for review on `feature/adaptive-motion-scene-planning`. User authorization covers Phase 3 only; no merge, Phase 4 or live generation is authorized.

Baseline: latest fetched main remains `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`. This branch includes unmerged Phase 0/1/2 commits `942200b`, `db74a58`, `22bd19d`. No branch was merged automatically. See [roadmap](../ROADMAP-ADAPTIVE-MOTION-V3.md), [policy](ADAPTIVE-MOTION-V3-POLICY.md) and [settings](ADAPTIVE-MOTION-V3-SETTINGS.md).

## Implemented

### One planning pipeline

The existing staged scene planner now consumes the shared action-aware policy. No extra provider round trip or deterministic prose generator was introduced. Before a scene request, `motionSceneGuidance` supplies compact policy examples for the selected detail, existing scoped movement recommendations, saved budget preferences and explicit subject/phase/state planning instructions. It asks the provider to identify story beats, subjects, movement intervals, complexity and phases before authoring distinct states with valid shot-relative timestamps.

For new shots the movements do not yet exist locally: the policy examples guide the single scene response. After compilation, `shotMotionPlanning` runs the actual policy against authored movement data. For regeneration, current scoped movements are also available before dispatch. This is not a claim that a deterministic algorithm understands unknown prose or synthesizes body poses.

Adaptive receives advisory numerical examples. AI decides omits those example ranges and remains free to propose coverage. Manual omits numerical examples and instructs the provider not to expand/simplify authored states unless the user explicitly requests it; existing manual state editing and technical validation remain. Facial and multi-character priorities are included as instructions, without a lip-sync or crowd-identity promise. Absent structured settings add no guide or new staged response fields.

Staged single-scene and batch generation, regeneration, full-plan/legacy scene requests, targeted shot/action refinement and scoped motion-repair requests use the same guide. Script-only, source and identity-only requests remain unaffected. Prompt size limits, route confirmation, budgets, raw-response preservation, cancellation, Jobs and retry safeguards remain in place.

### Additive authoritative data

Existing compact shot/state and executable records remain authoritative; no alternate persisted plan was created.

- `movements[].planning` optionally carries category, pattern, complexity, continuous movement and story-critical hints. Category/pattern are open strings, not a creative whitelist. Complexity and booleans are validated locally. Null/absent hints remain compatible with earlier responses.
- Existing subject-state records now optionally carry `phase` and `faceVisible`. Placement/scale, posture, expression, action, target, depth, facing, importance and unchanged-subject behavior reuse existing fields. Object/environment physical state uses these same identity/state directions. Existing `change`, framing, primary conditioning ID and continuity fields are retained.
- `planningReview` is a bounded optional shot note for a proposed budget/method/storytelling alternative. It does not activate or approve the alternative, alter movement requirements or trigger generation.
- Additional nullable provider fields are requested for configured staged planning; older saved responses remain readable. Subject-state schema is shared with scoped full-frame repair. New metadata survives validation, save/reopen and repair.

The existing timing evaluator and compiler validate state ordering, whole-shot duration, presentation at 24/30 fps and exact approved narration/dialogue allocation. Existing safe timing repair remains available and reports corrections; it was not replaced. Advisory ranges never become hard count minimums. The selected shot can still be reviewed as limited motion even if its temporal transitions are valid.

### Scoped refinement and preservation

The old shot-refinement response could edit directions but had no visual-state array. For configured, script-approved, ordinary full-frame shots, refinement now returns the same compact shot contract and reuses `compileScene`. It does not add a second compiler. Other original shot records are spliced back unchanged. Exact selected-shot duration and speech allocation are enforced; original speech, retained camera/effects/audio sequences, style, reuse links, assets and retained motion controls survive.

Required movement subject/type/interval must remain identifiable. A harmless paraphrase or priority downgrade is normalized back to the authored wording/required priority with a correction note; a missing, ambiguous or retimed required movement requires explicit review instead of silently becoming a still/cutaway. Provider output is not mutated. Original responses remain protected by the existing job/recovery system.

Advanced/cyclic/structured-action full-frame records that cannot safely use the compact refinement contract retain the pre-existing refinement path. This avoids silently stripping loops or structured execution. It does not expand their capabilities.

Scene compilation preserves old shot IDs where title matching is unambiguous and old state IDs where description/time matching is unambiguous. Inserting intermediate states therefore preserves compatible artwork keys for unchanged states. Duplicate/ambiguous occurrences are not guessed. Protected manual directions are retained; removing a protected occurrence requires explicit unlocking in the existing editor. No artwork/version/media deletion or generation occurs during planning.

### Review and actual artwork estimates

A collapsed **Action-aware motion plan** readout in Scene & Shot Planning shows authored state occurrences, movement intervals, shared policy ranges/phases, current technical coverage, existing visual-state checks and review notes. A sparse two-state walking fixture explicitly shows “Review limited progression” while also showing temporal coverage as covered. It never labels that shot artistically verified or imposes an automatic lower-count rejection.

The readout uses local data and pure calculations, not AI assessment. State phase and face visibility can be inspected/edited in the existing per-subject state controls. Manual edits use existing protected-direction behavior. This is a small integration readout, not Phase 5's expansion timeline or acceptance dialog.

**Check saved shot artwork requirements** reuses the existing read-only planning-budget endpoint with a validated shot scope. It reports actual unique requirements, compatible approved slots, new shot images and required reference statuses; it does not sum the independently suggested counts of concurrent actions. Saved image budget is project-wide, not a new allocation per shot. Estimates remain snapshots and must be rechecked after artwork changes. Unsaved edits disable the check, stale replies are discarded, time stays unknown without recorded measurements, and no job or project data is written. Research & Ideas and shot inspection reuse the same budget presentation component.

## Verification

- **153 focused tests passed**:
  `node --test tests/adaptive-motion-scene-planning.test.mjs tests/motion-planning-settings.test.mjs tests/motion-planning-policy.test.mjs tests/adaptive-motion-baseline.test.mjs tests/staged-creative.test.mjs tests/creative-v2.test.mjs tests/full-frame-production.test.mjs tests/scene-scoped-editing.test.mjs tests/regeneration-reliability.test.mjs tests/visual-quality-v3-multi-character.test.mjs`.
- Nine new integration tests cover schema/config modes; a synthetic eight-state walking plan with a stationary listener; phase/face data round trips; exact speech/duration preservation; unchanged state IDs/artwork fingerprints; scoped refinement; preserved required movement; bounded review alternatives; existing timing repair; scoped repair metadata; actual engine request/schema selection; no extra requests/artwork; manual-direction protection; correct half-open concurrency counts; and scoped read-only budget behavior.
- New reusable fixture: `tests/fixtures/adaptive-motion-scene.mjs`, structured synthetic data only, no media or live response.
- Desktop/mobile browser regression at **1440 and 390 px** verifies navigation through approved visual specifications, the collapsed readout, limited-motion versus technical status, shot-specific two-image estimate, no project edits/artwork, no page errors and no horizontal overflow. Screenshots were inspected. The new test is included in `npm run test:browser`. Existing Phase 1 setting/persistence browser checks remain in the verification run.
- Typecheck, production build and diff checks passed. Existing Vite chunk-size advisory remains (main JS approximately 881 kB).
- No new dependency/model, live provider/ComfyUI request, artwork, speech, benchmark, native video render or user-project modification. Tests use temporary projects, prepared structured data and mocked provider responses.

## Limits and next gate

No structural test proves natural gait, real subject movement, face fidelity, continuity in generated images or cinematic quality. Provider adherence to the new instructions has not been tested live. Counts and phase descriptions are advisory, not physically calibrated animation. Unknown movement semantics and conditioning capabilities remain reviewable.

Phase 4 still needs the broader planned-adequacy diagnostics/statuses and review behavior; current approval retains existing technical coverage requirements. Phase 5 still owns the dedicated expansion timeline/proposal acceptance UI. Cycle optimization using compiled playback and production recipe integration continue in later authorized phases; Phase 3 does not invent a cycle schedule or interpolation method. Existing historical Linux native-export parity limits remain unchanged and were not rerun. Stop for Phase 3 review; no Phase 4 or merge without authorization.
