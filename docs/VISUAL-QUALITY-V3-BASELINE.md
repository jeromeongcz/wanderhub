# Visual Production Quality V3 — Phase 0 baseline

Base: `main` at e91686d. Investigation only: no production behaviour changed. **No image was generated, so nothing here
verifies how a picture looks.**

## 1. Architecture today

| Stage | Where |
| --- | --- |
| Creative plan, scenes, shots, visual states | `server/creative/engine.mjs`, `staged.mjs`, `sequences.mjs`; `shared/sequences.ts` (`VisualStateDirection`) |
| Frame list, fingerprints, reference dependencies | `server/sequence/assets.mjs` |
| Full-frame prompt compilation | `server/sequence/visual-spec.mjs` |
| Reference prompts and requirements | `shared/reference-prompt.ts`, `server/imagegen/requirements.mjs` |
| Reference choice, conditioning strength, method, denoise | `shared/image-generation-v2.ts` |
| Checkpoint routing, ComfyUI graph | `server/imagegen/registry.mjs`, `workflow.mjs` |
| Authoritative recipe, protected style, dispatch checks, queue, retry | `server/imagegen/engine.mjs`, `shared/generation-recipe.ts`, `protected-style.ts` |
| Pixel checks, AI picture review, human visual review | `server/imagegen/inspection.mjs`, `server/creative/artwork-review.mjs`, `shared/visual-review.ts` |
| Approval, invalidation, preview, export | `server/sequence/production.mjs`, `server/export/` |

Settings in use: Cinematic 28 steps, CFG 6, reference weight capped at 0.30 (0.45 for a named close-up), applied from
25% to 85% of sampling. Frames 1152×648 (standard); character references 648×1152. Keyframe denoise 0.40 subtle,
0.75 structural, 1.0 new composition. These values are uncalibrated. One local job at a time.

## 2. Root causes

### Confirmed in code (and, for the crop, in the installed ComfyUI)

1. **The identity reference loses its face before it is read (likely the largest cause of weak identity).** A character
   reference is a 648×1152 full-body picture. It goes straight to `IPAdapterAdvanced`. The installed adapter pack warns
   about non-square images and ComfyUI's `clip_preprocess` keeps only the centre square: rows 252–900 of 1152. The top
   22% — where a head-to-toe figure has its head — is discarded. *Not yet checked on your own references or by a
   controlled comparison.*
2. **With equal characters, a random id picks who is conditioned.** `selectShotReference` scores by framing words only;
   ties fall back to comparing ids, which are random library ids. Who acts in the state is not considered.
3. **Facial features are listed late.** Reference prompts take Ethnicity, Age, Clothing, Hair and Physical appearance
   before Facial characteristics, within a 120-word budget, so face details are the first to be left out.
4. **Planning accepts a repeated state** when states have persistent ids (AI-written plans do).
5. **Nothing relates framing to what is asked.** An eyebrow movement in an extreme wide shot raises no warning.
6. **The movement check is weak.** It samples 256 pixels and compares only a frame with its own source image, so
   independently composed keyframes are never compared, and a small limb movement can read as "near-identical".
7. **Review cannot name the failure.** No criterion for face clarity, anatomy, character count or action assignment.
8. **Prompt words are wasted:** "Visible subjects" is stated twice.

### Hypotheses needing live evidence

- Image-to-image at 0.75 from the opening frame may still hold the opening pose (door fully open, sitting down).
- A face in a 1152×648 full-body frame is probably too small for SDXL to draw clearly.
- With three characters the prompt is about 200 words, with the second and third identity well past the first 77
  tokens; attributes may be mixed between people.
- Raising reference weight may copy the reference's plain background and pose.

## 3. Already implemented — reuse, do not rebuild

- V2/V2.1: protected style, one recipe, no `slice` truncation of corrections, conflict detection, compatibility-aware
  reuse, checks before every submission and retry, unified eligibility, evidence per version. **Most of V3 Phase 1 is done.**
- Per-state `subjectStates` (appearance, clothing, pose, placement, expression), `change`, `preserve`,
  `visibleSubjectIds`, `primaryConditioningId`, `framing`, `focus`.
- Method choice per change size; pose guidance (needs an OpenPose ControlNet); inpainting with a PNG mask.
- Opening-frame approval gate, per-state history, approval invalidation, shot motion review, AI picture review.

## 4. Missing

- Face reference type with its own candidates and approval; framing-aware choice between body and face.
- Character importance, per-character action and interaction target, face visibility per state.
- Face crop or zoom for review; a way to draw an inpainting mask (today a PNG file must be supplied).
- Comparison between consecutive keyframes regardless of how they were generated.
- Review criteria and suggested corrections for the failures above.

## 5. Proposed additive schema changes

All optional, so saved plans and artwork stay valid and fingerprints do not change until a field is used.

- `SubjectStateOverride`: `importance` (primary, secondary, supporting, extra), `action`, `targetId`, `facing`,
  `depth` (foreground, midground, background), `changes` (boolean).
- `VisualStateDirection`: `faceImportance` (required, useful, none), `crowd` (boolean).
- Identity reference: `view` (`body` default, `face`), with its own requirement row, history and approval.
- `visualReviewCriteria`: optional `face`, `anatomy`, `count`, `action`.

## 6. Visual acceptance criteria

Judged by a person on actual images, at fixed checkpoint, sampling and four fixed seeds. A scenario passes when at
least 3 of 4 seeds pass every line.

| Scenario | Passes when |
| --- | --- |
| Portrait | Eyes, nose and mouth are distinct and undistorted at full size; recognisably the approved face |
| Full body | Head to boots in frame, correct clothing, no extra or fused limbs |
| Expression change | Same person in both states; the expression visibly changes |
| Two talking | Two distinguishable people with their own hair and clothing; the right one speaks |
| Three interacting | Exactly three people, in the stated places; only Mateo moves |
| Among extras | Mateo identifiable at a glance; extras do not copy the face |
| Crowd | Dense group in the stated arrangement; stays the same place between states |
| Walking | Legs and position clearly progress left to right |
| Sitting | Standing, halfway and seated are three visibly different poses |
| Door | Hand on handle, then open door, then passing through; same person and doorway |
| Perspective | Viewpoint clearly changes; identity and location remain |

## 7. Baseline tests

`benchmarks/visual-quality-v3/` holds the eleven scenarios and `captured.json`: every compiled and dispatched prompt,
method and graph through the real server against a mock ComfyUI. `tests/visual-quality-v3-baseline.test.mjs` fails if
that output changes, and states seven gaps as `todo` tests for Phases 1–6.

## 8. Recommended Phase 1

Smaller than planned, because V2.1 delivered most of it:

1. State "Visible subjects" once (dispatch only, so artwork fingerprints are untouched).
2. Put facial characteristics ahead of clothing detail in reference prompts for new candidates only.
3. **Pull forward from Phase 3:** stop cropping heads off references. Cheapest option is the installed pack's
   `PrepImageForClipVision` node cropping from the top; it changes conditioning, so compare it live before adopting it.

Live comparisons (before/after for item 3, same seeds, about eight images, roughly 40 minutes on the Mac mini) need
your separate authorization.

## 9. Phase 1 (done, not artistically verified)

- Character identity references are now cropped from the top with `PrepImageForClipVision`. The adapter sees head to
  waist; legs and shoes are no longer in its picture (clothing is still described in text). Without that node the
  picture is made as before and carries a warning. The graph matches the installed node's inputs but **has not been run
  on the real ComfyUI**.
- New reference prompts list facial characteristics before clothing (compiler `reference-4`). Approved references and
  saved artwork are unchanged.
- "Visible subjects" is stated once in what is dispatched; stored frame prompts and fingerprints are unchanged.

Gaps 1, 3 and 8 are addressed in code. Whether faces actually improve needs the live comparison in section 8.

## 10. Phase 2 (done)

- A state can record face detail, and each subject its importance and visible action. All optional: existing plans,
  prompts and artwork fingerprints are unchanged. Only the action reaches the image prompt. The AI planner is asked for
  these fields and for physically visible wording; **no AI request has been made with the new schema**.
- Plan checks, shown in Scene & Shot Planning and with frame inspection, none blocking: repeated state, facial detail in
  a wide framing, leg action in a close-up, a named but hidden subject, two subjects in one spot. They match wording only.
- Hidden subjects given an override were already refused; movement without any state change is already reported by
  motion coverage.
- Not done: a check for missing object-state changes (no reliable wording rule), and interaction target, facing, depth
  and crowd fields (Phase 5).

## 11. Phase 3 (done)

- A character with an approved reference can get a **face reference**: its own entry, drafts, approval and history,
  optional, square, generated with the approved character picture as the identity input (head area). It becomes
  outdated when that picture or the appearance changes.
- Close-up, portrait and medium close-up pictures (or a state marked face detail required outside a wide shot) use an
  approved face reference; other framings keep the character picture. Still one identity adapter per image.
- Approving a face reference changes the reference of close-framed shots, so their pictures show as needing an update.
  Existing artwork and approvals are kept.
- The viewer zooms to 2× and 4× for inspecting faces. The keyframe correction popup offers five face corrections,
  compiled with the rest of the requirement. AI plans are now asked for Facial characteristics.
- Existing inpainting needs a user-supplied mask. No face detector or automatic face mask was added, so localized
  face refinement is **not built**. Face-specific review criteria remain with Phase 6.
- **Not verified:** no real image was generated. Whether faces get clearer or more consistent is unknown.

## 12. Phase 4 (done)

- Generated pictures record a 32×32 grid of area brightness. The near-identical check now also asks how much of the picture changed; a change confined to a small area warns instead of passing silently. Older records keep the earlier check.
- Subtle-change states that describe a large movement (walk, sit down, open the door…) are flagged in planning.
- Keyframe corrections offer seven action fixes (visibility, posture, arm, placement, object, distinct pose, keep still), compiled with the rest of the requirement.
- The existing Difference view and near-duplicate warning in the shot preview now say how much differs. Not built: landmark analysis, background/lighting separation, and regional comparisons. The brightness check can't tell moved subjects from changed light or background.
- **Not verified:** no real image was generated, so whether keyframes show their change is unknown.

## 13. Phase 5 (done)

- Each subject in a visual state can now record: importance (primary, secondary, supporting, extra, crowd), facing,
  depth (foreground, midground, background), interaction target, and whether it changes in this state. Only the
  physical description reaches the prompt: "facing", "depth", "interacting with", and "remains stationary" for a subject
  that does not change. Existing plans and prompts are unchanged when these are absent.
- The reference adapter follows the acting or primary subject: between equal characters, importance and action now decide
  (the earlier choice was by id). Anonymous extras and crowds are never given an individual reference and do not make
  one required. The reference-selection panel keeps its limitation text: one identity image is conditioned, others are
  textual guidance.
- Planning checks, non-blocking: a subject that changes with no action assigned, and two subjects given the same action.
- **Not built: sequential regional refinement.** Investigated: the app's only regional route is inpainting with a mask
  the user draws. Nothing finds a subject's region, so an automatic per-character refinement needs new region detection
  and a mask interface. That is left for a later phase; no claim is made about it.
- **Not verified:** no image was generated. Whether the adapter now follows the right character, or that the crowd
  stays consistent, is unknown until generated benchmark evidence exists.

## 14. Phase 6 (done)

- Review criteria extended (all optional, so earlier reviews stay valid): style, face, anatomy, object, count, action,
  preservation, continuity, playback. A new review must answer every criterion.
- Review states: pass, wrong (needs correction), not applicable, and **unverified** ("cannot tell"). An unverified review
  is shown as "Approved · visual review unverified" and is never counted as accepted. Not reviewed is the existing pending state.
- A "Review look" form on each saved complete-shot picture records each criterion. Wrong criteria get deterministic,
  editable suggested corrections, which "Use these for a correction" hands to the existing correction request. That
  request still shows its exact prompts and regenerates only the selected keyframes.
- Approval protection, unchanged and now tested: a new candidate does not revoke an approval; a wrong approved picture is
  withdrawn with its dependent shot and scene approvals; a reference change outdates artwork. Unverified does not withdraw.
- **Not verified:** the review form has no browser test; it is covered by typecheck and the server test only. The
  suggestions are fixed wording, not analysis of the picture. No automatic AI review was added.
