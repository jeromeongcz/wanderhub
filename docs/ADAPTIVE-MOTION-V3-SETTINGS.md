# Adaptive Motion V3 — Phase 1 settings

Status: implemented for review on `feature/adaptive-motion-settings`; not merged. Phase 2 policy is not implemented or authorized by this change.

## Baseline and scope

Main remains `05aa796b8c3a44e585fd4c4e88e53f483c276b6f`. This branch includes Phase 0 audit commit `942200b` because its PR is still unmerged. No automatic merge was performed. See [baseline findings](ADAPTIVE-MOTION-V3-BASELINE.md) and [phase gates](../ROADMAP-ADAPTIVE-MOTION-V3.md).

## Implemented

Research & Ideas has an optional Motion & Animation card alongside Format and Workflow. Enable **Use structured motion settings** to select:

- Animation detail: Limited, Balanced (recommended), Detailed.
- Visual-state planning mode: Adaptive (recommended), AI decides, Manual.
- Facial animation priority: Minimal, Important visible characters (recommended), Detailed.
- Multi-character priority: Primary/story-critical (recommended), All important recurring characters, Flexible anonymous extras.

Enabling initializes the recommended selections. Existing projects remain opt-in: merely loading or saving unrelated settings never inserts defaults. Disabling removes the optional object on the next normal Save Brief. Settings also use existing unsaved-edit recovery and new-project save paths.

The image quality help now correctly states that quality selects the ComfyUI preset; complete-shot image counts follow authored visual states. This change does not raise state counts or alter old shots.

### Authoritative configuration

[Motion planning definitions](../app/shared/motion-planning.ts) supply UI options, types, defaults, shared validation and request guidance. `CreativeConfig.motionPlanning` is optional:

```ts
{
  version: 1,
  detail: 'limited' | 'balanced' | 'detailed',
  stateMode: 'adaptive' | 'ai' | 'manual',
  facialPriority: 'minimal' | 'important-visible' | 'detailed',
  multiCharacterPriority: 'story-critical' | 'important-recurring' | 'flexible-extras'
}
```

Server `settingsInput` validates the full object, enums, version and absence of unknown keys. Existing version-conflict checks protect saves. No database migration, duplicate configuration store or extra image budget was introduced.

### Request propagation and precedence

One shared directive is included in staged scene generation/regeneration, full-plan/legacy scene planning, shot refinement, structured-action refinement and scoped motion-repair requests. Repair size estimation uses that same directive. Empty/absent settings produce no added wording, preserving legacy prompt behavior.

Explicit structured preferences take precedence for the same preference; optional advanced animation text is retained verbatim and remains additional direction. The UI shows overlapping saved text in a disclosure and asks users to resolve conflicts. Requests instruct the provider to flag conflicts/alternatives rather than silently change required story actions. No semantic conflict detector or creative reinterpretation is claimed.

Settings do not enter script-only, source-research or identity-only requests. They do not alter script fingerprints or authored scene receipts: selecting guidance for future requests must not invalidate an already-approved script or scene. Actual generation request hashes include the directive; new settings cannot silently reuse a legacy request through its historical prompt alias. Existing revision protection still applies.

### Motion review and budgets

Unresolved required motion remains subject to the existing approval checks and explicit intentional-still/review mechanisms. Manual state planning does not bypass technical validation. Facial priority does not enable facial rigs or accurate full-frame lip-sync; multi-character priority does not create crowd identities.

The budget disclosure uses existing production preferences and an on-demand **Check saved artwork requirements** action. A read-only GET `/projects/:id/sequences/planning-budget` reuses the existing sequence loader, artwork planner, fingerprint/reuse logic, reference-readiness calculation and recorded timing estimator. It can inspect saved draft plans without granting production authorization. It does not synchronize references, write candidates, change approvals or start jobs. Existing generation/preview/export paths still require their normal approvals.

The returned snapshot distinguishes unique shot artwork requirements, compatible approved artwork, new shot images and required reference images/candidates. Reference generation time is separate. Time is shown only if the reused estimator reports measured observations; otherwise it remains unknown. Unsaved configuration/plan changes disable the check, and request results are discarded if their context changes. Counts are a snapshot of the saved plan, not a prediction for an ungenerated plan or output video frames.

## Verified

- **120 focused tests passed**:
  `node --test tests/motion-planning-settings.test.mjs tests/adaptive-motion-baseline.test.mjs tests/staged-creative.test.mjs tests/creative-v2.test.mjs tests/full-frame-production.test.mjs tests/scene-scoped-editing.test.mjs tests/regeneration-reliability.test.mjs`.
- Five new settings tests exercise all choices, invalid versions/types/fields, legacy absence, exact advanced-text preservation, request propagation, script/scene receipt preservation, stale saves, restart persistence and a mocked real engine scene-regeneration route. Additional assertions verify read-only budget access before approval and refusal of ordinary production execution. Approved scene data remains intact. Scoped repair and structured-action refinement use the selected guidance.
- **Two browser tests passed**, at 1440 and 390 px: `node --test tests/browser-motion-planning.mjs`. They verify defaults after opt-in, all four selections, Save Brief/refresh, disable/save, saved-budget counts, unknown time, no horizontal overflow or page errors, and unchanged scene plans. The suite is included in `npm run test:browser` for CI. Screenshots were inspected locally.
- `npm run typecheck`, `npm run build` and `git diff --check` passed. The existing Vite chunk-size advisory remains (main JS approximately 864 kB).
- No live AI, ComfyUI generation, artwork, speech or native video render. Tests used synthetic responses, temporary databases and local services. No user project or approved media was edited.

## Incomplete / deferred

Adaptive currently communicates planning factors to the existing AI planner; the deterministic action-aware state recommendation policy, advisory ranges, adequacy diagnostics, targeted expansion UI and phases 2–8 remain deferred. No claim is made that these settings alone fix sparse walking, natural movement, facial fidelity or artistic output. Existing six-second/two-state temporal coverage characterization still passes unchanged.

No new artistic or M1 performance verification was authorized. The previously documented Linux native-export parity failure was not retested or changed; no renderer source was changed. No new dependency, model, paid service or interpolation capability was introduced. No implementation blocker remains for Phase 1 review. Stop before Phase 2 and do not merge without explicit authorization.
