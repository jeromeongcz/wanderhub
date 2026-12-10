# Scene Production redesign plan (UI, UX, flow, mobile)

Status: proposal. Documentation only. No UI or server change is authorized by this document. Each phase below needs its own approval, its own feature branch, and a PR to `main`. No merge without explicit approval.

## 1. Goal and limits

Make the path from an approved script to a finished video clear on a phone and on a desktop: what to do next, why a step is blocked, and what a batch action will do before it runs.

Limits that hold for every phase:
- No new AI calls, live generation or rendering without explicit authorization and a memory check (AGENTS.md; memory pressure rules).
- Approval gates keep their current meaning. A screen may explain a gate better, but it may not loosen one.
- Existing project data, approved artwork and version history are kept. Nothing is deleted.
- Shared server logic is changed only where a phase says so.

## 2. Current state (read from `main`)

Creative Studio has six tabs (`app/client/creative.tsx:39`): Research & Ideas, Script Writing, Visual Identity, Scene & Shot Planning, Speech & Timing, Review & Approval.

Scene Production has six workspace steps (`app/client/sequence-production.tsx:477`): Scene & Shot Planning, Reference Artwork, Artwork & Keyframes, Motion & Animation, Audio & Effects, Preview & Approval. Its header also carries the output frame rate. Animation tools sit in a collapsed "Advanced animation tools" block, and the actions are Generate Motion, Review & Approval and Scene Assets.

Findings:

1. **Names collide.** "Scene & Shot Planning" and "Review & Approval" are tab names in Creative Studio and also step names in Scene Production, with different scope. "Preview & Approval" in Scene Production sits next to "Review & Approval". A user cannot tell which screen they are on from the name.
2. **Two navigations for one job.** Creative Studio tabs and Scene Production steps both lead through planning and review. The user moves between them and loses the thread of which scenes are approved where.
3. **Advanced tools are hidden.** Motion tools are in a collapsed block, so the step a user needs is not always visible.
4. **Batch errors are placed far from the action.** The six-shot repair refusal appeared at the top of the page, out of view on a phone. Fixed for the repair review in PR #44 and #45; the same pattern exists in other batch actions.
5. **Batch actions do not say what they will send.** The repair request was refused after the confirmation. Size, count and cost should be shown before the confirmation.
6. **Gates are explained in more than one place.** Blocked-step reasons appear in the bottom bar, in banners and in step text, and they do not always agree.
7. **Layouts are dense on a phone.** Grids of four and bottom bars with several buttons are used at widths where they wrap badly. The stylesheet has breakpoints at 620, 680, 780, 820, 870, 1000 and 1100 px, and 95 `seq-` rules. No single mobile layout for Scene Production exists.

## 3. Proposed flow

One linear path with four stages. Every stage shows its status, what is done, and the single next action.

| Stage | Question it answers | Contains |
|---|---|---|
| 1. Plan | What happens in each scene and shot? | Scenes and shots, shot approval, speech timing |
| 2. Artwork | What does each shot look like? | Reference artwork, keyframes, per-shot approval |
| 3. Motion and sound | How does each shot move and sound? | Motion, audio and effects (advanced tools inside this stage, not hidden) |
| 4. Preview and approve | Is the whole video ready? | Preview, final approval, export |

Rules:
- A stage opens only when the previous stage's gate is met. A closed stage shows the reason in one place, next to its button.
- Names are used once. Creative Studio keeps the authoring steps. Scene Production uses the four stage names above. "Review & Approval" keeps one meaning, the final approval.
- Scene and shot selection is shared across stages, so choosing a scene in one stage keeps it in the next.

## 4. Mobile

- Single column below 620 px. No four-column grids. Cards stack.
- Stage bar: a horizontal row that scrolls, with the current stage in view. The status of each stage is shown by text and icon, not colour alone.
- Bottom action bar: one primary action, plus a menu for secondary actions. Buttons at least 44 px high.
- Batch actions: the confirmation lists the count, the size and what it sends, and shows progress inline. Errors appear next to the button that caused them.
- Per-scene cards: a summary row (title, status, count of shots needing action), expanding to shots. Only the open card loads its images.
- Previews load on request, so a page of many images does not fetch all of them at once.

## 5. Process rules

- Every asynchronous action shows progress from the start (AGENTS.md universal progress rule).
- Every refusal names the cause and the fix, next to the action.
- Batch sizes are checked before the confirmation; oversized batches are split with an offer, as in the batch repair fix.
- Approvals can be granted per item and in bulk; both show what they approve.
- Nothing changes silently. A failed or refused action leaves the draft unchanged and says so.

## 6. Phases

Each phase is a branch, a draft PR, and a stop for review.

- **Phase 0 — decisions.** Confirm: four stages or another number; whether advanced motion tools stay in the Motion stage; target phone width (proposed 390 px) and desktop width; the naming above. No code.
- **Phase 1 — names and map.** Rename and reorder the stage labels only. No behaviour change. Tests: label snapshot.
- **Phase 2 — mobile shell.** Stage bar, single-column layout and bottom action bar below 620 px. Desktop unchanged. Tests: layout checks at 390 px and 1280 px.
- **Phase 3 — per-scene cards and batch confirmation.** Scene cards, summary rows, and the confirmation showing count, size and progress. Tests: targeted unit tests and browser checks at both widths.
- **Phase 4 — error and progress placement.** Refusals and progress shown next to the action, across all batch actions. Tests: each refusal path.
- **Phase 5 — validation.** Browser run at both widths, memory check first, and a phone screenshot pass. No live generation unless separately authorized.

## 7. Validation

- Targeted tests for each phase, not a full rebuild each time (AGENTS.md).
- Browser checks at 390 px and 1280 px, run only when memory pressure is below warning. If a check cannot run, it is reported as pending.
- Screenshots from the iPhone over the tailnet URL for the phone layout.

## 8. Open questions for you

1. Four stages, or keep six steps with clearer names?
2. Should advanced motion tools stay visible in Stage 3 or move to a settings area?
3. Is 390 px the phone width to design for?
4. Which batch actions should show the size check first: repair only, or every batch action?
