# Creative Studio stepper and approval validation: roadmap and regression requirements

Status: Phase 1 implemented on `feature/creative-step-readiness`; stopped at the Phase 1 review gate. Not merged.

## Decisions (approved)

**D1, existing approved projects**
- Preserve existing creative approvals. Do not revoke them automatically, and do not delete production assets.
- Flag a project with unresolved speech overflow as "Approved · Timing needs correction".
- Existing approved outputs stay accessible.
- The new speech requirements apply when affected content is revised or reapproved.
- Never change narration, dialogue or duration silently.

**D2, shot-level speech overflow**
- Block production approval only for the affected shot.
- Other valid shots in the same scene can be generated, reviewed and approved independently.
- Unaffected shot and scene approvals are preserved.
- Artwork generation and editing for the affected shot stay allowed while its timing issue is unresolved.
- A scene is not production-approved until every required shot satisfies its requirements.
- No new final composition approval or final export may contain unresolved required shots.

**Approval hierarchy**
- Script-level speech overflow blocks new script approval.
- Shot-level speech overflow blocks that shot's production approval.
- Scene approval requires all required shots to be approved.
- Production completion requires all intended scenes to be approved.

## Phase plan

- **Phase 0, architecture verification.** Done. Findings are in the Phase 0 report (in conversation) and are summarized here: Approve Script never checks speech; Next is always enabled; top tabs and the restored tab bypass prerequisites; the speech overflow is only a warning on the server; completion labels ignore readiness.
- **Phase 1, shared readiness evaluator.** Done. `app/shared/creative-readiness.ts` (`evaluateCreativeReadiness`). Pure. It reuses `sceneTiming` and `estimateSeconds` from `speech-timing.ts` and takes the script's existing checks as input. It returns script status, approval and forward flags, blocking and warning reasons, correction actions, scene-level and shot-level deficits, and the historical-approval flag. The UI and the server do not call it yet.
- **Phase 2, mandatory speech gate.** Disable Approve Script and Next: Visual Identity while any scene overflows. Show the scene count, the seconds needed, and the correction actions (Preview rebalance, manual timing, Lengthen video, Edit script). Reject the approval on the server with the same message. Do not auto-rebalance.
- **Phase 3, consistent navigation.** Top tabs, Next buttons, approval buttons, restored tabs and direct shortcuts all read the evaluator. Backward and correction workspaces stay open. Every disabled control shows its reason. Unsaved edits survive switching between allowed workspaces.
- **Phase 4, server enforcement and shot gate.** Script approval and the final creative approval reject speech overflow. Production approval of a shot with a timing deficit is refused, and so are new final composition and export containing unresolved required shots. Approved projects are reported, not revoked. Targeted invalidation only.
- **Phase 5, UX and regression tests.** See the requirements below.

## Regression test requirements

Unit (pure):
- Evaluator: no scenes is Not started; scene overflow blocks script approval and forward navigation, with total and scene count; exact fit is not an overflow; the script's own checks still block; an approved script with overflow stays approved, flagged and reachable; shot overflow affects only that shot; unplanned scenes are not blocked by shot checks. (Phase 1: done, 7 tests.)

Server (Phase 4):
- Script approval with overflow is refused with an actionable message; direct approval requests are refused the same way.
- Final creative approval with overflow is refused.
- A shot with a timing deficit cannot receive production approval; other shots in the scene can.
- Composition approval and export exclude unresolved required shots.
- Existing approved projects with overflow keep their approval, assets and outputs, and are reported.
- Unplanned scenes stay eligible for scene-first production.
- Independent scene editing does not invalidate the approved narrative.

Client (Phases 2 and 3):
- Approve Script is disabled with overflow, and the reason is shown.
- Next: Visual Identity is disabled when rebalancing is required.
- Direct stepper navigation cannot bypass the gate.
- Saving a successful rebalance enables approval.
- A partial rebalance with remaining deficits keeps approval disabled.
- Insufficient total duration offers Lengthen and Edit script.
- Disabled controls have clear explanations.
- Desktop and mobile layouts.

Existing tests to update when the new policy lands (Phase 2 and 4):
- `tests/speech-duration.test.mjs`: its header says "never blocking". Keep the estimator tests; change the policy wording and add the gate tests.
- Any copy that says speech warnings do not block approval: `speech-rebalance.tsx`, `speech-timing-workspace.tsx`, `creative-story-v2.tsx`, and the comment in `creative.tsx`.
- Browser tests that rely on warnings-only behaviour, found by running the full suite.

## Not changed in Phase 1
No UI, server or existing test behaviour changed. The evaluator is additive.

## Phase 2 record: mandatory speech gate (client)

Status: implemented; stopped at the Phase 2 review gate. Browser checks not run.

- **Gate.** `creative.tsx` computes `readiness` with `evaluateCreativeReadiness` on every render. While any scene's estimated speech overflows its duration, **Approve Script** and **Next: Visual Identity** are disabled, each with a reason.
- **Explanation panel.** On the script tab, a panel shows the scene count, the total seconds needed, each scene's speech and screen time, and the correction actions: **Preview rebalance · No AI** and **Lengthen video · No AI** (both reuse the existing `SpeechRebalance` dialog, which shows a preview and applies only when confirmed), **Manual timing** (opens Speech & Timing), and an instruction to edit and save the script.
- **No automatic changes.** Nothing is rebalanced, shortened or lengthened without confirmation.
- **Saved changes.** Approval and rebalancing stay disabled while there are unsaved edits, as before.
- **Completion labels.** The Script tab reads "Approved · Timing needs correction" for an approved script with overflow (D1), "Timing needs correction" for a draft with overflow, and "Review script" or "Not started" otherwise.
- **Copy.** The warnings-only wording is replaced in the rebalance dialog, the timing workspace and the script warning panel.
- **Tests.** `creative-readiness` 7, `speech-duration` and `speech-timing` pass (17 in total). Typecheck passes.
- **Not done here.** The server does not reject approval yet (Phase 4). Gate and navigation browser tests (Phase 5).

## Phases 3 and 4 record: navigation and server enforcement

Status: implemented on `feature/stepper-enforcement-navigation`; stopped at the review gate. Not merged. Browser checks not run.

**Server (Phase 4)**
- Script approval (`approveScript`) and final creative approval (`approve`) refuse speech overflow with the shared message (`scriptSpeechMessage`): the scene count, the seconds needed, and the correction options. Nothing is changed.
- Shot production approval refuses a timing-blocked shot (`timingBlockedShotIds`). Its historical approval is kept and reported as unready, with its reason. Other shots in the scene are unaffected (D2).
- Composition approval and full-project export treat a timing-blocked shot as not visually approved, so it cannot be included.
- Scene export refuses a scene with a timing-blocked shot.
- Approved projects with overflow are not revoked (D1). The rules apply when the affected content is approved again.

**Navigation (Phase 3)**
- While the script's speech overflows, Visual Identity, Scene & Shot Planning and Review are disabled on the top stepper. Speech & Timing, Script Writing and Research stay open.
- Every tab change goes through one gate (`setTab`), so Next, the shortcuts, and the restored remembered tab all follow it. A restored blocked tab falls back to the script.
- Next, Approve plan and the tabs show their reasons, and the gate message is shown above the stepper.
- Unsaved edits survive switching between allowed workspaces, because the tabs keep their state.

**Tests**
- `tests/stepper-speech-gate.test.mjs` (new, 3 pass): the shared messages and shot checks, and a server script approval refused while speech overflows and allowed once it fits.
- `creative-readiness` 7 pass. Regression set (creative, sequence, approval and speech suites): 86 pass, 2 voice skips. Typecheck passes.

**Not verified**
- The stepper, the gate messages and the mobile layout in a browser (Phase 5).
- Export and composition on a real project with a timing-blocked shot.
