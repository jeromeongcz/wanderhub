# Adaptive Motion V3 — Phase 4 coverage

Status: implemented for review on `feature/adaptive-motion-coverage`. User authorization covers Phase 4 only; no merge, Phase 5 or live generation is authorized.

Baseline: latest main remains `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`, with the unmerged Phase 0–3 commits already present. Parent Phase 3 commit is `ca3cc7a`. No branch was merged automatically. See [roadmap](../ROADMAP-ADAPTIVE-MOTION-V3.md) and [Phase 3 evidence](ADAPTIVE-MOTION-V3-SCENE-PLANNING.md).

## One extended coverage system

The existing [motion-coverage.ts](../app/shared/motion-coverage.ts) now provides `evaluatePlannedMotionCoverage` alongside its existing temporal evaluators. This is a derived report over the authoritative shot/state records and shared policy recommendation. It creates no additional persisted plan, readiness engine, capability registry, image assessment or scheduling path.

The report separates:

| Boundary | Status | Meaning |
| --- | --- | --- |
| Technical | Technically valid / technically invalid | Existing shared timing/links/methods/visibility/presentation checks; no claim about physical movement quality |
| Planned | Adequate planned coverage | No targeted structural gaps detected in the declared state/subject data; not artistic approval |
| Planned | Limited motion | Evidence is limited, a range is undershot, or annotations need review; not a hard image-count error |
| Planned | Needs additional states | Progression has structural concerns such as only start/outcome during continuous action, long holds or equivalent physical declarations; review/correction is still required before deciding to generate |
| Planned | Needs production-method review | Required execution is invalid, or a custom/speech/cycle method needs clarification; an open-ended creative concept is not declared unsupported |
| Artistic | Needs visual verification | This planning check does not inspect generated pixels or rendered playback |

Saved human artwork reviews and approval history remain authoritative for their actual scope and are not overwritten. The artistic status above describes **what planning tests establish**, not a claim that a user has never reviewed their images.

## Technical integrity

The original temporal evaluators retain their API behavior for callers without shot scope. With explicit shot scope they additionally check movement/sequence bounds, registered subjects, stale sequence/action links and concrete unsupported linked methods. These checks feed the existing server intent validator, Creative Studio review/readout and the retained animation compiler. They do not rely on a cached `coverage: covered` flag.

Animation preview/approval and export keep the native shared execution gate. Invalid required movement remains blocking at the selected output frame rate. Creative approval remains distinct from production readiness; advisory adequacy findings do not become generic creative-generation failures. A `planningReview` free-text note cannot bypass invalid timing or unsupported execution. An alternative must be made into valid authored instructions through existing explicit editing/review, rather than an approval flag that ignores technical errors.

No state timestamps, generated artwork, shot duration, speech or production method is automatically changed by these checks. The existing safe timing-repair mechanism is unchanged.

## Planned-motion diagnostics

Stable root codes identify:

- Insufficient planned states relative to the advisory range, without treating the range as a hard minimum.
- Missing/unrecognized initial or outcome phase evidence, including phases annotated in the wrong boundary positions.
- Missing intermediate progression and unannotated contact/change in explicitly story-critical movements. Unknown creative phase labels remain permitted; an annotation warning can be resolved by reviewing existing states.
- Adjacent punctuation/case-equivalent descriptions and identical structured subject states. Phase-label or background-wording changes alone do not establish subject progression.
- An intended moving subject marked unchanged throughout the interval.
- Excessively long holds during continuous movement.
- Subject invisibility during a relevant interval, with affected timestamps, including a prompt to review intended exits/off-screen action.
- Missing object-state evidence during interactions; moving hands alone do not establish an object's change.
- Unresolved independent subject assignments and same-subject overlapping intentions.
- Inadequate framing or explicitly hidden faces for facial movement.
- Repeated/cyclic frames requiring composition/travel/method review; repeats do not establish natural gait.
- Concrete policy/method questions and the actual saved generation-budget conflict.

These are structural checks of authored wording and fields, not semantic recognition of generated images. They do not decide whether a real door opens, a face changes naturally or a character walks anatomically correctly.

Phase groups interpret a small set of familiar annotations but never reject other labels. Continuous-hold review uses the explicit advisory threshold `max(1, min(2, movementDuration / 3))` seconds. This heuristic is disclosed in findings, is not a calibrated movement rate, and cannot block production by itself. A larger count can still have inadequate declared progression; a smaller count can remain a valid limited-animation choice.

An outcome at the movement-end timestamp is included in planned evidence when it still has screen time inside its shot. Execution remains half-open and never accepts a visual state with zero output frames at shot end. Verified native procedural motion over complete artwork does not demand additional image states merely to satisfy an artwork-range comparison.

## UI and budget synchronization

The existing collapsed Action-aware motion plan readout shows human-readable technical, planned and artistic statuses and actionable findings. Review & Approval groups advisory findings by scene, shot and root cause, without flooding the user with per-frame copies or presenting them as provider failures. Existing animation-readiness findings remain the source for technical problems; duplicate technical messages are not added by the new advisory grouping.

Budget inspection continues through the existing saved-artwork planner. The generation service's own budget predicate is factored into one reused helper: required new images plus occupied/running slots are checked against the saved project limit. Actual generation and inspection use the same calculation. The result is displayed once per selected scope, not summed from individual movement recommendations. Unknown measurements remain unknown, and reduced budgets below existing work report occupied slots without suggesting that retained artwork should be destroyed. Inspection is read-only and no movement phase is removed to satisfy the budget.

## Verification

- **22 new tests** in `tests/motion-coverage-v3.test.mjs`: sparse walking; adequate declared progression; count-only limited motion; unfamiliar phases; identical physical states; punctuation-equivalent descriptions; unchanged subject contradiction; partial visibility; facial framing; simultaneous assignments; object-state changes; cycle review; open-ended concepts versus unsupported methods; invalid bounds/subjects/links/presentation states; no free-text bypass at 24/30 fps; grouped findings/nonmutation; canonical scope budget; outcome boundary; reversed phase annotations; retained-artwork budget reduction; still sufficiency; authoritative subject scope; story-critical phase review; sequence bounds; and native procedural sufficiency. Some scenarios are grouped within tests.
- **175 focused tests passed**:
  `node --test tests/motion-coverage-v3.test.mjs tests/adaptive-motion-scene-planning.test.mjs tests/motion-planning-settings.test.mjs tests/motion-planning-policy.test.mjs tests/adaptive-motion-baseline.test.mjs tests/staged-creative.test.mjs tests/creative-v2.test.mjs tests/full-frame-production.test.mjs tests/scene-scoped-editing.test.mjs tests/regeneration-reliability.test.mjs tests/visual-quality-v3-multi-character.test.mjs`.
- **Four browser tests passed**, 1440 and 390 px: updated motion statuses, limited progression, budget warning, scoped counts, no edits or artwork, no horizontal overflow/page errors, plus existing settings save/reload. Browser screenshots were inspected.
- Typecheck, production build and diff checks passed. The existing Vite chunk advisory remains (main JS approximately 890 kB).
- No live provider/ComfyUI request, artwork, speech, benchmark, native render, dependency/model addition or user-project mutation. Prepared structures and mock services are the evidence; no M1 or artistic performance claim is made.

## Remaining boundary

Existing projects are not automatically rewritten, and no new required saved fields or migrations were introduced. Opt-in planning reports do not invalidate approved images merely because the software now knows more diagnostics. Technically invalid executable records still need correction before production; advisory phase/count/hold findings alone do not withdraw approvals.

Phase 5 still owns targeted expansion/review controls and any dedicated proposal-acceptance workflow. Human visual review, actual identity/environment consistency, rendered physical fidelity and M1 resource performance remain separately unverified. Previously documented native-export parity limitations are unchanged and were not re-rendered. Stop for Phase 4 review; no Phase 5 or merge without explicit authorization.
