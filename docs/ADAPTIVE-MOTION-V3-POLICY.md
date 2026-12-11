# Adaptive Motion V3 — Phase 2 policy

Implemented for review on `feature/adaptive-motion-policy`. The user authorized Phase 2 after Phase 1. No merge, Phase 3 integration or live generation is authorized.

Baseline: latest fetched main `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`, plus the unmerged Phase 0 (`942200b`) and Phase 1 (`db74a58`) commits. No existing branch was merged. [Phase 0 evidence](ADAPTIVE-MOTION-V3-BASELINE.md), [Phase 1 settings](ADAPTIVE-MOTION-V3-SETTINGS.md), [roadmap](../ROADMAP-ADAPTIVE-MOTION-V3.md).

## Implementation boundary

[recommendMotionStates](../app/shared/motion-planning-policy.ts) is the shared, pure deterministic recommendation policy. It consumes an existing movement intention and explicit contextual information; it does not create a persisted plan, execution graph, generation job, asset library, readiness system or scheduler.

Phase 2 intentionally does **not** invoke this policy from scene generation, approval, repair or UI flows. That is Phase 3. Existing saved plans, prompts, approvals, artwork, timing and native HyperFrames behavior remain unchanged. The only existing source-contract adjustment centralizes the unchanged 24-state safety ceiling in `sequences.ts`; the staged schema consumes that same constant.

## Inputs and interpretation

- Movement: open-ended type and visible action, subject ID, shot-relative interval and importance. The original visible instruction is returned verbatim.
- Context: authored shot duration, animation detail, optional semantic category/pattern hint, complexity, story-critical significance, continuous movement, concurrency and explicit visibility/framing facts.
- Reuse/cost evidence: optional verified compatible-artwork count, available new-image budget and unchanged state-slot reservation. These are inputs from the authoritative planner, not inferred by counting arbitrary stored images.
- Execution evidence: existing sequence method, native camera selection, native procedural effect information and, for cycle reuse, an already-compiled playback layer.

Recognized exact movement types supply a fallback hint. Explicit categories support entirely new action descriptions without a movement whitelist. Unknown/ambiguous actions remain `custom`, with their descriptions preserved and no fabricated numerical recommendation. Generic locomotion does not automatically acquire walking anatomy or a weight-transfer phase. A general reaction is not assumed to be a facial expression, and a generic turn is not assumed to be a head turn.

No image semantics or arbitrary prose classifier is claimed. Categories are planning aids, not allowed/forbidden creative capabilities. Unsupported execution methods are identified through the existing `sequenceMethodCapability`; camera/effect guidance reuses the existing capability/effect helpers.

## Advisory starting ranges

For an ordinary four-second action, before contextual adjustments:

| Movement hint | Limited | Balanced | Detailed |
| --- | --- | --- | --- |
| Explicit intentional still | 1 | 1 | 1 |
| Glance/head turn | 2–3 | 3–4 | 4–5 |
| Facial expression | 2–3 | 3–4 | 4–6 |
| Gesture | 2–3 | 3–5 | 4–6 |
| Door opening | 3–4 | 4–6 | 5–8 |
| Sitting/standing | 3–4 | 4–6 | 5–8 |
| Walking | 4–6 | 6–8 | 8–12 |
| Running | 4–6 | 6–10 | 8–12 |
| Jumping | 3–5 | 5–8 | 6–10 |
| Complex interaction | 4–6 | 6–12 | 8–16 |

These are the user's starting guidance, not measured artistic guarantees or validator minimums. Generic categories use a stated fallback profile. No low-count shot is blocked by this policy.

Explainable context adjustments in policy version 1:

1. Sustained locomotion/cyclic movement, or explicitly continuous action, adds two advisory progression states for each started four-second duration block after the first, unless a reusable native cycle is established. This heuristic is not a calibrated gait or frames-per-second formula.
2. Supplied moderate/complex complexity widens the lower range by one/two and upper range by two/four. Story-critical significance widens the upper range by one.
3. Concurrency widens the upper range by up to three; it does not multiply pose counts by the number of characters. Compatible subject changes may share complete visual states. Assigning actual subjects/times is deferred to scene integration.
4. Longer one-time holds and explicit stills receive no filler states merely because the shot is long. Supported native camera/effect movement can run over one complete illustration.
5. Hidden subjects, unreadable facial framing or hidden relevant limbs request framing/creative review. More images cannot fix unsuitable framing. No action is silently reclassified as off-screen or already completed.

Suggested phases include initial state, anticipation, initiation, intermediate progression, contact/change, follow-through, final state and recovery where appropriate. Walking/running, jumping, doors and sitting have specific phase suggestions. They are descriptions to consider, not executable pose synthesis or a requirement to use one unique image for every phase. The policy assigns no timestamps or persistent IDs.

## Desired coverage, feasibility and cost remain separate

The result includes:

- `desiredRange`: the unchanged contextual recommendation.
- `recommendedRange`: the part that fits existing per-shot capacity and available presentation frames at **both 24 and 30 fps**. Unchanged reserved state slots reduce capacity.
- Explicit review findings/alternatives when the desired range exceeds feasibility; the bounded range is **not** an automatically accepted simplification.
- `newImages`: advisory desired counts after externally verified compatible artwork is subtracted; if compatibility is unknown, cost stays unknown.
- `budgetStatus`: unknown, within, partial or insufficient. Insufficient/partial budgets preserve the desired range and all phase suggestions, and request a reviewed decision. No automatic scope, duration or story change occurs.
- Stable reason codes and explanations, `advisory: true`, and `artisticVerification: 'unverified'` in every result.

Invalid timing/input combinations return a review finding without inventing counts. The existing 600-second shot bound and 24-state schema ceiling remain unchanged. Budget/compatible/reserved counts must be nonnegative whole numbers; omit an unlimited budget rather than supply an infinite estimate. Per-action suggestions must not simply be summed: Phase 3 must account for shared complete-shot states and allocate project/shot budget once through the authoritative planner. No generation-time or M1 memory prediction is fabricated.

## Cycles, speech and capabilities

Cycle reuse is at most `eligible-for-review`, never artistic acceptance. It requires explicitly stable composition/identity, no forward travel, a full-frame frame sequence with native looping, and matching compiled playback evidence from the retained engine. The compiled period must match the requested period; the layer must span the movement inside the shot, have valid speed/phase, distinct source assets, no screen-space travel, positive frame durations and sufficient visibility at both rates. Per-hold duration is conservatively checked so a phase offset does not hide a pose.

The policy does not reconstruct playback. It reads already-compiled frame durations. Unique pose recommendations are distinct from complete repeated playback cycles and a possible remainder. Forward travel, resetting backgrounds, missing compiled evidence, wrong periods and invalid loops require review rather than claimed reuse. Existing frame versions are untouched.

Speech is not converted to an image-per-word count. It requests review of facial visibility, expression changes and any separately verified prepared mouth/phoneme technique, with cutaways/listener reactions/off-screen speech as explicit alternatives. No accurate full-frame lip-sync, facial rig, morphing, interpolation or skeleton is introduced. Procedural camera movement cannot satisfy a walking intention.

## Verification

- **20 new policy tests** cover the supplied advisory ranges, all category entry points, custom actions, explicit stills, continuous duration, complexity/concurrency, visibility, native effects/camera, speech, compiled cycles and partial periods, forward/screen travel, invalid/invisible loop frames, budget/reuse/unknown cost, reserved slots, 24-state and 24/30 presentation bounds, deterministic nonmutation and unchanged temporal validation.
- **102 focused tests passed**:
  `node --test tests/motion-planning-policy.test.mjs tests/motion-planning-settings.test.mjs tests/adaptive-motion-baseline.test.mjs tests/staged-creative.test.mjs tests/full-frame-production.test.mjs tests/action-playback.test.mjs`.
- Typecheck, production build and diff checks passed. Existing Vite bundle-size advisory remains. No browser/UI or renderer behavior changed, so no browser or native-render suite was rerun for this policy-only phase.
- Existing synthetic walking fixture still passes temporal coverage with two states. This explicitly demonstrates that recommendations have not been confused with the current validator or artistic acceptance.
- No live provider call, image generation, artwork, speech, video render, model download, paid service, dependency addition or user-project mutation.

## Remaining scope

Phase 3 must derive trustworthy semantic/visibility/concurrency and compatible-reuse inputs from the existing scene data, then pass recommendations into staged planning, regeneration and motion repair while preserving approved speech and state IDs. Phase 4 adds separate planned-adequacy diagnostics. Phase 5 adds reviewable expansion controls. Do not label this Phase 2 policy as active generation behavior before those integrations are implemented and reviewed.

Artistic readability, actual character/environment fidelity and M1 resource performance remain unverified. Existing documented Linux native-export parity limitations are unchanged. Stop for Phase 2 review; no merge or Phase 3 work without authorization.
