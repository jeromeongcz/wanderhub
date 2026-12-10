# Scene Production stabilization: Phase 0 record

Status: Phase 0 (baseline, findings and plan). Documentation only. No code changed. Review gate: stop here until Phase 1 is approved.

Baseline: `main` at `1d851e0` (merge of PR #27). The review baseline `1d851e06ea02af80daf5a575cd008ec1761833a7` is an ancestor of `main`. No open stabilization branch exists; `feature/scene-first-stabilization` is already merged.

Method: code reading of `main` only. No tests were run, per the instruction in effect for this session. Each finding below names the code that shows it, and says what coverage exists. A browser or API reproduction is listed as pending.

## Findings

| ID | Status | Where | One-line summary |
|---|---|---|---|
| CR-SP-001 | Confirmed (code) | `app/client/creative.tsx:159`, `:895` | Whole-plan approval disables the embedded shot editor. |
| CR-SP-002 | Confirmed (code); server path exists | `app/client/creative.tsx:603`, `:776-778`; `app/server/creative/engine.mjs:797-799` | The client disables batch scene planning on an approved plan, so the server's unplanned-scene exception is unreachable from the UI. |
| CR-SP-003 | Confirmed (code) | `app/server/sequence/production.mjs:970-976`, `:1076` | Production approval reads only the creative plan's approval, never the per-scene approvals. |
| CR-SP-004 | Confirmed (code) | `app/client/sequence-production.tsx:239`, `:241-245`; `app/client/studio.tsx:296` | The production sheet refreshes only on base URL, job states and saved-image IDs; a creative plan revision is not one of them. |
| CR-SP-005 | Confirmed in part (code) | `app/client/creative.tsx:141-142`, `:177`; `app/client/creative-story-v2.tsx:160` | Scene selection is remembered as an index, and the shot selection as a string. Nothing reconciles either after the plan changes beyond the shrink clamp. |
| CR-SP-006 | Confirmed (code) | `app/client/creative.tsx:187`, `:232-268`; `app/client/sequence-production.tsx:278`, `:423-425` | Two action lifecycles with different state, error channels and refresh behaviour. |
| CR-SP-007 | Confirmed (code) | `app/client/creative.tsx:112-113`, `:784` | The scene-planning banner and its counts list blocking issues for the whole project, not the selected scene. |

### CR-SP-001: global approval locks the embedded editor

- `locked=!!persisted.approved` (`creative.tsx:159`).
- The embedded shot editor is rendered with `disabled={disabled||locked||stale}` (`creative.tsx:895`). `ShotEditor` (`creative-story-v2.tsx:154`) passes that flag down.
- Server guards that refuse edits while the plan is approved, each returning `Unlock the approved plan before editing` or similar: `engine.mjs:234` (brief), `:254` (saveDraft), `:296` (scene length rebalance), `:580` (restore), `:611` (script edit). Each one must be classified in Phase 2 as whole-plan or scene-scoped. Shot-level edit endpoints are not separated from them yet.
- Effect: once the plan is approved, a single scene or shot cannot be edited without unlocking the whole approved narrative.
- Coverage: `tests/creative-v2.test.mjs:814` asserts the server refusal of a whole-plan edit. No test covers the embedded editor's disabled state or a scene-scoped edit after approval.

### CR-SP-002: batch planning is disabled before the server can allow it

- `planningOff` includes `locked` (`creative.tsx:603`). The buttons "Generate missing scenes", "Regenerate all scenes" and "Generate selected scene" use it (`:776-778`).
- The server allows a `scene-shots` request on an approved plan when the script is approved and every requested scene is unplanned (`engine.mjs:797-799`, added by CR-003). A request that includes any planned scene is refused with 409.
- The client sends `{stage:'scene-shots', sceneIds, sceneBatch, force:true}` (`creative.tsx:605`).
- Effect: on an approved plan, the UI cannot reach the exception the server already has. "Regenerate all" stays refused by the server; that is a product decision (see D2).
- Coverage: server exception covered by `tests/creative-v2.test.mjs:738-814` and `tests/scene-planning-after-approval.test.mjs:19`. The UI disabled state is not covered.

### CR-SP-003: production approval does not check the scene's plan approval

- The server records each scene's plan approval as `stage.approvedScenes[sceneId]` with a fingerprint (`engine.mjs:640-642`). `staged.mjs:56` derives `approved` from it.
- `approvalStatus` (`production.mjs:970-976`) decides shot readiness from the creative plan's `approved` flag, the library and references, and the shot fingerprint. `production.mjs` contains no reference to `approvedScenes` or `scenePlanFingerprint`.
- `approveShots` (`production.mjs:1076`) relies on `approvalStatus` for `ready`, and checks the reviewed versions (CR-010).
- Effect today: masked by CR-SP-001, because a scene cannot change while the plan is approved. Once CR-SP-001 is fixed, a scene can change after the plan is approved, its scene approval lapses, and production approval would still accept its shots. The shot fingerprint still prevents unreviewed content from being approved, so the gap is the scene-level approval being ignored, not silent content approval.
- Coverage: `tests/scene-shot-approval.test.mjs:15` checks that the scene approval lapses when a plan changes. No test checks that production approval refuses a lapsed scene.

### CR-SP-004: the production sheet does not follow the creative plan's revision

- The sheet loads on `[base, jobsKey, savedImagesKey]` (`sequence-production.tsx:241-245`). `base` is `/projects/<id>/sequences`. `jobsKey` is built from job IDs and states (`:239`). `savedImagesKey` is the sorted saved image IDs (`studio.tsx:296`).
- No key includes the creative plan's version or revision. The component is keyed by project ID (`studio.tsx:509`).
- The server's approval cache is keyed by the creative version (`production.mjs:976`), so the server is correct; only the client sheet can be stale.
- Coverage: none found.

### CR-SP-005: remembered selections are not reconciled

- The scene is remembered as an index under `<project>.planScene` (`creative.tsx:141`). The index is used directly as `selected` (`:142`), with a `sceneIndex` override.
- The only reconciliation is the clamp at `:177`. It runs when `draft.scenes` shrinks below the index. It does not handle reordering or a scene that is removed and replaced, and it does not look at `staging`.
- The shot selection is remembered as a string under `<project>.shot` (`creative-story-v2.tsx:160`). A stored shot ID is not cleared when that shot is removed. How the editor falls back in that case was not traced; Phase 1 must confirm it.
- Coverage: none that I found for reconciliation.

### CR-SP-006: two action lifecycles

- Creative Studio: `setBusy(label)` and `setError`/`setFeedback` (`creative.tsx:232-268`); `send()` refreshes in `finally`; actions that create work pass through `confirmAi` (`:187`).
- Scene Production: `busy` is derived from `work`, `referenceAction`, `active` and `online` (`sequence-production.tsx:278`); `act()` sets `work`, `status` and `error` through an `operation` ref (`:423-425`); it refreshes through `reload()` (`:246`).
- Differences: the state names, the error and status channels, whether a confirmation is shown, and the refresh function. No shared hook exists.
- Coverage: not tested as a whole.

### CR-SP-007: the planning banner is project-wide

- `sceneBlocks` is every blocking issue in the scenes area (`creative.tsx:113`), with no selected-scene filter.
- The banner "N blocking issues in scene planning" (`:784`) and its repair actions use that list, so the counts and "Repair all" cover the whole project.
- The per-shot marks inside the editor are correct: `ShotEditor` filters by shot (`creative-story-v2.tsx:175`, `:181`).
- Coverage: none found.

## Existing coverage that the plan relies on

- `tests/scene-shot-approval.test.mjs`: per-scene approval, lapse on plan change, and planning an unplanned scene by ID after approval.
- `tests/scene-planning-after-approval.test.mjs`: scene 2 can be planned after approval while scene 3 stays unplanned; an approved plan with no planned scenes still opens Scene Production.
- `tests/creative-v2.test.mjs`: batch requests (`all`, `missing`, repeat), refusal of a whole-plan edit.
- `tests/approved-versions.test.mjs` and `tests/sequence-production.test.mjs`: shot approval and reviewed versions.
- `tests/browser-simple-steps.mjs`: the embedded planner's `.seq-planning-editor` (not run in this phase).

## Regression fixtures to add (Phase 0 deliverable, not yet built)

All fixtures use the mock provider and the existing `app()` helper. No live generation or rendering.

- **F1**: approved creative plan, three scenes; scenes 1 and 2 planned and approved, scene 3 unplanned. Expected today: scene 3 can be planned; scene 1 cannot be regenerated; the UI buttons are disabled (CR-SP-002).
- **F2**: approved plan with scene 2 approved; a scene edit is attempted from Scene Production. Expected today: refused by the whole-plan lock (CR-SP-001).
- **F3**: shots approved in production; scene 2's approval is then lapsed by a plan change; production approval is attempted for scene 2. Expected today: accepted (CR-SP-003).
- **F4**: production sheet open; the creative plan is revised without any job or image change. Expected today: the sheet keeps the old plan's shots until a reload (CR-SP-004).
- **F5**: selection stored at scene index 1; the plan's scene order changes or a scene is removed. Expected today: the selection moves to a different scene without notice (CR-SP-005).
- **F6**: browser walk at 1440 and 390 px through the embedded editor on an approved plan, reading the disabled state of each control and the banner counts (CR-SP-001, CR-SP-002, CR-SP-007).

## Decisions needed before Phase 1

- **D1.** After a plan is approved, what happens when a single scene is edited? Recommended: the whole plan stays approved; only that scene's approval lapses; production approval for that scene is refused until the scene is approved again.
- **D2.** Regenerating an already planned scene on an approved plan: allow it for one scene at a time (its approval lapses, its other scenes are untouched), or keep it refused? Recommended: allow one scene at a time, with the existing confirmation.
- **D3.** The planning banner: scope it to the selected scene, or keep the project-wide list and label it as project-wide? Recommended: scope it, and keep a separate project-wide summary.

## Phase plan (proposed; each phase needs approval)

1. **State synchronization and selection reliability.** CR-SP-004: refresh the production sheet on the creative plan's version. CR-SP-005: reconcile the remembered scene and shot by identity, not index, and clear them when the target is gone. Fixtures F4, F5.
2. **Scene-scoped editing, locking and generation.** CR-SP-001: classify the server guards into whole-plan and scene-scoped; allow scene-scoped edits on an approved plan under D1. CR-SP-002: align the client gate with the server exception under D2. Fixtures F1, F2.
3. **Server readiness and approval dependencies.** CR-SP-003: production approval refuses scenes whose plan approval has lapsed, and reports why. Fixture F3.
4. **Scene-scoped UX and a shared action lifecycle.** CR-SP-007: scope the banner under D3. CR-SP-006: one hook for busy state, progress, errors and confirmation, used by both studios. Fixture F6.
5. **End-to-end production validation.** Browser walk of the full path at 1440 and 390 px, the regression suite, and a review. No live AI generation or rendering without explicit authorization.

## Verification pending

- Baseline test run on `main` (unit suite and the browser suites). Not run in this phase.
- Browser reproduction of CR-SP-001, 002 and 007 (fixture F6). Not run in this phase.
- The fixtures F1 to F5 do not exist yet. They are part of Phase 0's deliverable and need a test run to confirm the expected results.

## Approved decisions (recorded for Phases 2 to 4)

Approved by the user after Phase 0. They are not implemented in Phase 1.

- **D1, independent scene editing.** Editing an approved scene invalidates only its affected approvals and dependent production outputs. The global creative plan and approved script are preserved. Other scenes' approvals, artwork, references, audio and animation are preserved unless an actual shared dependency changes. The master composition is invalidated when affected production content changes. Existing artwork and historical versions are never deleted. Unchanged content must not lose approval.
- **D2, independent scene regeneration.** An individual planned or approved scene can be regenerated without unlocking the whole creative plan. Regenerating an approved scene requires explicit confirmation. One selected scene at a time. Approved narration, dialogue, character identities and scene duration are preserved. Affected approvals are invalidated only after a successful, validated replacement is saved. A failed or cancelled generation preserves the existing scene and its approvals. Compatible artwork and references are reused where possible. Regenerated content is never approved automatically.
- **D3, scene-scoped planning banner.** The banner shows warnings, blockers, repair actions and readiness for the selected scene by default. A separate, collapsible project-wide summary shows scene-specific counts. Clicking a project-wide issue navigates to the affected scene and shot. Genuine global blockers stay visible. Creative planning approval is shown separately from production readiness.

Both sides (client and server) must enforce these rules. Regression tests must cover approval preservation, failed regeneration, stale revisions and cross-scene dependencies.

## Phase 1 record: state synchronization and selection reliability

Status: implemented, stopped at the Phase 1 review gate. Not merged. No browser run and no render.

### CR-SP-004: the production sheet follows the creative plan

- `studio.tsx`: `planVersion` is `<creative version>:<approved|draft>`, passed to both `SequenceProduction` instances.
- `sequence-production.tsx`: the sheet load effect depends on `planVersion`, so a saved or approved plan reloads the sheet. Previously the effect depended only on the base URL, job states and saved-image IDs.
- The server's approval cache was already keyed by the creative version (`production.mjs`), so only the client needed the change.

### CR-SP-005: remembered selections follow identity

- **Scene.** Creative Studio remembers the scene by `sceneKey` (`plan:<id>` for a planned scene, `title:<title>` for an unplanned one), not by position. The shared helpers are in `app/shared/scene-selection.ts`.
  - A reorder keeps the same scene selected.
  - A removed scene falls back to the first scene, and the stored key is replaced with that scene's key, so it cannot keep pointing at a removed scene.
  - Embedded use (Scene Production passes `sceneIndex`) is unchanged; Scene Production already keeps its selection by scene ID.
  - The old index value under `<project>.planScene` is not read any more; the new key is `<project>.planSceneKey`.
- **Shot.** The shot editor replaces a stored shot ID that is no longer in the scene with the shot shown, so the stored value cannot come back later and select the wrong shot.

### Limitations

- An unplanned scene has no plan ID, so its title is its key. Two unplanned scenes with the same title share a key, and the first one is selected. The plan ID is assigned by the server on planning, so the limitation applies only to unplanned scenes.
- The production sheet reload shows the previous sheet until the new one arrives. It has no progress indicator. This is existing behaviour and was not changed in Phase 1.

### Verification

- Typecheck passes.
- `tests/scene-selection.test.mjs`: 4 pass (identity, reorder, removal, empty selection).
- Not run: the browser fixtures F4 (sheet refresh after a plan revision) and F5 (selection after a reorder or removal). They need a rebuilt client and a browser run, which are held while memory is at warning.
- No regression test yet covers the production sheet refresh.

### Still open after Phase 1

CR-SP-001, CR-SP-002, CR-SP-003, CR-SP-006 and CR-SP-007, and the approved decisions D1 to D3, belong to Phases 2 to 4.

## Phase 2 record: scene-scoped editing, locking and regeneration

Status: implemented; stopped at the Phase 2 review gate. Not merged. Browser checks not run (memory at warning).

### Server (D1, D2)

- **Scene-scoped saves on an approved plan** (`staged.mjs` `sceneScopedChange`, `engine.mjs` `saveDraft`). An approved plan accepts a save only when it changes the production content of existing scenes. The check compares the draft the client sent with the approved draft, before normalization. It refuses anything else with `Unlock the approved plan before editing.`: the brief, characters, environments, the script, a scene's text, length or order, and any shot's narration or dialogue. An unchanged save is accepted and keeps every approval.
- **Approvals.** Each scene's approval is a fingerprint of its production content (`scenePlanFingerprint`), and `retainStaging` keeps the approvals on every save. So a changed scene lapses only its own approval, and an unchanged scene keeps it (D1).
- **Composition.** The master composition approval is also a fingerprint (`sequence_compose_approvals`), so changed production content lapses it without any extra code (D1).
- **One-scene regeneration** (`engine.mjs` `generate`). A request that names one scene with `sceneId` (not a batch) may regenerate it on an approved plan, when the script is approved. An approved scene needs `confirmRegenerate: true`; without it the request is refused and nothing changes. The write step accepts the single-scene result only if the version is still the one the job started from (stale revisions are refused). The approved narration, dialogue, duration and character identities are enforced by the existing `compileScene`, so a replacement that changes them fails validation.
- **Failure and cancellation** leave the draft and every approval unchanged, because nothing is written until a validated replacement is saved (D2).
- **Batch regeneration on an approved plan** is still refused (more than one scene; `Regenerate all` stays locked, as D2 requires one scene at a time).

### Client (CR-SP-001, CR-SP-002)

- The embedded shot editor is no longer disabled by the approved plan as a whole (`creative.tsx`, `disabled={disabled||stale}`).
- Scene planning is not closed by the approved plan. `Generate missing scenes` and `Generate selected scene` stay available; `Regenerate all scenes` stays locked; `Reuse saved response` is disabled for an approved scene.
- Regenerating an approved scene from the UI shows a confirmation that says nothing changes until a valid replacement is saved, and sends `confirmRegenerate`.
- `Save scene edits` appears on the scenes tab of an approved plan. The server decides whether the edit is allowed.

### Tests

- `tests/scene-scoped-editing.test.mjs` (new, 10 pass, mock provider, no live AI): an edit lapses only its scene's approval; a change outside the scenes is refused and the draft is left unchanged; a no-op save keeps every approval; regeneration needs confirmation; a confirmed regeneration that changes the plan lapses only that scene; an identical regeneration keeps the approval; a failed regeneration preserves the scene and every approval; a stale revision is refused; more than one scene cannot be regenerated at once; an unapproved planned scene can be regenerated without confirmation.
- `tests/creative-v2.test.mjs` (1 assertion changed, 23 pass). The old assertion expected an unchanged save on an approved plan to be refused. Under D1 an unchanged save is accepted, so the test now changes the brief title to check the refusal. This is a deliberate change of behaviour.
- The other creative and scene-planning tests pass (`scene-shot-approval`, `scene-planning-after-approval`, `creative-approval-boundary`, `approved-versions`, `creative`, `scene-selection`).
- Typecheck passes.

### Not verified

- Browser behaviour of the embedded editor and the new buttons (fixture F2 and F6). Not run.
- The composition invalidation is covered by the fingerprint design, not by a test.

### Known gaps and consequences

- **CR-SP-003 is now reachable.** Phase 2 lets a scene change after the plan is approved. Production approval (`approvalStatus` and `approveShots`) still does not check the scene's approval. The shot content must still be reviewed (CR-010), so unreviewed content cannot be approved, but a scene whose plan approval has lapsed can still have its shots approved. Phase 3 closes this. I recommend Phase 3 before the Phase 2 change is merged.
- **Narration in the shot editor.** The server refuses a shot's narration or dialogue change on an approved plan, but the refusal reads `Unlock the approved plan before editing.` The editor does not yet show those fields as locked.
- **AI refine on an approved scene** stays locked (its gate is unchanged).
- **Unplanned scenes** are identified by title, as recorded in Phase 1.

## Phase 3 record: unified server-side scene readiness and approval dependencies

Status: implemented; stopped at the Phase 3 review gate. Not merged. Browser checks not run (memory at warning).

### What changed (CR-SP-003)

- **The rule** (`app/server/creative/staged.mjs`, `scenePlanApproved`). On a staged plan, a scene's shot plan counts as approved only when its approval matches the scene's current production content (the same fingerprint Phase 2 uses). On an unstaged plan there is no per-scene plan approval, so the creative approval covers it, as before.
- **Approval status** (`production.mjs`, `approvalStatus`). Each shot row reports `scenePlanApproved`, whether or not the shot is ready.
- **Shot approval** (`production.mjs`, `approveShots`). A new shot approval is refused while its scene's plan approval is missing, with `Approve this scene's shot plan in Scene Production before approving its shots.` The check runs before the readiness check, so the scene reason is the one shown. Shots already approved keep their approval. This applies to scoped and unscoped requests.
- **Composition.** Unchanged. The composition still needs every shot approved, so it does not gain a second gate.
- **Client** (`sequence-production.tsx`). The shot approval button is disabled while a shot awaits its scene's plan approval, with the same reason shown.

### Decision: keep approved shots (approved by the user)

When a scene's plan approval lapses, its already-approved shots keep their approval. That follows D1 (unchanged content must not lose approval). The only thing blocked is a new approval for that scene until its plan is approved again. The alternative (invalidate those shot approvals too, which would lapse the composition with them) was not chosen.

### Tests

- `tests/scene-plan-readiness.test.mjs` (new, 2 pass). Unit rule: unstaged, approved, changed, unknown. Server: a staged scene's rows report its approval; changing scene 1 lapses only scene 1; a new approval for scene 1 is refused with the scene reason; re-approving the scene restores it.
- Regression set: `sequence-production`, `approved-versions`, `scene-shot-approval`, `scene-scoped-editing`, `creative-v2`, `scene-planning-after-approval`, `creative`, `creative-approval-boundary`, `scene-selection`, `scene-plan-readiness` and `video-production-pin`: 70 pass, 2 voice skips.
- Typecheck passes.

### Not verified

- The shot approval button in the browser (fixture F6). Not run.
- The approval path with ready shots: the server test checks the refusal, but a full staged approval with prepared artwork is not covered; the existing approval tests use unstaged plans.

### Still open

- CR-SP-006 (action lifecycle) and CR-SP-007 (scene-scoped banner) are Phase 4.
- The narration-in-shot message from Phase 2 is still generic.

## Phase 4 record: scene-scoped UX and the shared action lifecycle

Status: implemented; stopped at the Phase 4 review gate. Not merged. Browser checks not run (memory at warning).

### Scene-scoped planning banner (CR-SP-007, D3)

- The blocking and warning lists show the selected scene by default (`scopedIssues` in `app/shared/scene-banner.ts`). Issues with no scene are genuine global blockers and stay visible in those lists.
- A collapsible **project-wide planning summary** (`details.scene-project-summary`, collapsed by default) shows the blocking and warning counts, one row per scene with its own counts, and a **Show scene** button that selects the scene and scrolls to the first affected shot. The bulk actions (Repair all, Approve all, the warning repairs) moved into this summary, because they act on the whole project.
- **Creative planning approval and production readiness** are labelled separately in the summary (`Creative plan: approved / not approved` and `Production readiness: N blocking`).

### Shared action lifecycle (CR-SP-006)

- `app/client/action-lifecycle.ts` (`runLifecycle`): begin (busy state and cleared messages), run the request, record a failure with a fallback message, and always end (clear the busy state, refresh).
- Creative Studio's `send` and Scene Production's `act` both use it. Each keeps its own state setters and messages. Scene Production's request body is unchanged. A failed shot approval still reloads the sheet, now in the lifecycle's failure step.
- Not unified: the two studios still show status through different channels (`feedback` in Creative Studio, `status` in Scene Production). Merging the channels would change what the user sees and was not needed for the lifecycle itself.

### Tests

- `tests/scene-banner-lifecycle.test.mjs` (new, 3 pass): scoping keeps the selected scene and global blockers; per-scene counts; the lifecycle runs begin, work and end, records a failure, and falls back for a non-Error.
- `tests/browser-production-capability.mjs`: the bulk repair steps open the project-wide summary first, since the actions are now inside it.
- Regression set (scene selection, readiness, scene-scoped editing, creative, approval boundary, sequence production): 65 pass, 2 voice skips. Typecheck passes.

### Not verified

- The banner, the summary and the lifecycle in the browser (fixture F6). Not run. The capability browser suite is not run either.

### Remaining

- Phase 5 (end-to-end validation) is not started. Browser runs and the full suite wait for memory.

## Phase 5 record: end-to-end production validation

Status: **blocked on memory; not run.** Memory pressure is at warning (level 2), with about 346 MB free and 6.8 GB of 7.2 GB swap in use. The validation needs a client build, the browser suites and the full unit suite. Those would push swap further and risk the 512 MB stop rule, so they wait. No live AI generation or rendering is part of this phase.

### Runbook (run when pressure is normal and swap is well below its limit)

```bash
export PATH=/opt/homebrew/opt/node@25/bin:$PATH
sysctl -n kern.memorystatus_vm_pressure_level && sysctl -n vm.swapusage
npm run build
npm test
```

```bash
export WANDERER_BROWSER="/Users/jerome/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
npm run test:browser
```

Check these results specifically:

- **F6 walk at 1440 and 390 px**: the embedded editor on an approved plan (CR-SP-001), the planning buttons (CR-SP-002), the scoped banner and the project-wide summary (CR-SP-007), and the shot approval gate (CR-SP-003).
- **`tests/browser-production-capability.mjs`**: the Repair button on the missing-background row, the bulk actions inside the summary, and the approval flow. This suite is not in CI yet.
- **`tests/browser-workflow.mjs`** at 390 px: the readiness fix from the earlier branch, and no horizontal overflow.
- **`tests/browser-export-parity.mjs`**: the parity test fails on the Linux CI runner (about 5.6 greyscale difference). Record whether it passes on this Mac.

### Exit criteria for Phase 5

- `npm test` and `npm run test:browser` results are recorded with counts, and every failure is named with its cause.
- The F6 walk passes at both widths, or each failure is recorded with its cause.
- The review gate is then reached. Nothing is merged without explicit approval.
