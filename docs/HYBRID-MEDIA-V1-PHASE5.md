# Hybrid Media Production V1 — Phase 5 external prompts

Status: **Phase 5 implemented; stop at the Phase 5 review gate.** Offline and deterministic: no AI request, no ComfyUI.

## What it does

**Complete external prompt for pictures.** A full-frame picture (opening frame or keyframe) copies its complete prompt: the same identity, style and composition as generation, with no word budget and no omissions. It comes from the same compiler as generation (`compileFullFrameVisual`) with `budget: 'unlimited'`. Native generation keeps its limits, so native prompts are unchanged. The profile in the response is `external`. A picture that has no compiled record falls back to the authored prompt (`profile: 'authored'`).

**Video prompt.** Copy video prompt (in the video panel of an opening frame or keyframe) returns the text for one interval:
- It starts from the picture's external prompt.
- It states the motion from this picture's state to the next picture's state (or to the shot's last picture for the entire shot), and says that the motion must stay one continuous shot.
- It keeps what the plan says to keep, and states the framing.
- It states the length in seconds, from the same interval rules the upload check uses (`openingCoverage` / `keyframeCoverage`).

The route is `GET /api/projects/:id/sequences/video-prompt/:key?coverage=shot|opening|keyframe`. A wrong coverage for the picture is refused with 400, and an unknown picture with 404.

**Decision for review.** The repository has no written spec for the video profile, so its wording and motion rule are my design. Please check them at the gate.

## Where the data lives

- The external text is recorded beside the plan (`planAssets` returns it as a non-enumerable `externalPrompts` map). It is not added to the picture objects, so the sequence report does not grow.

## Verified

- `npm run typecheck`: clean.
- `npm run build`: passes.
- `tests/external-prompts.test.mjs` (6): external profile and determinism, keyframe external prompt, opening video prompt for the entire shot and the opening interval (the stated length matches the interval), keyframe video prompt, refused coverage and unknown picture, and under prompt pressure the external copy keeps the optional direction that the native picture drops while the native picture is unchanged.
- `tests/keyframe-media.test.mjs` and `tests/opening-upload-copy.test.mjs`: updated to expect the `external` profile for full-frame pictures (this is the intended change).
- `tests/browser-opening-frame.mjs` and `tests/browser-shot-source.mjs`: pass on the new build.
- Full unit suite (`npm test`): 931 tests; the only failures were the two prompt tests above, now updated.

## Not verified

- The Copy video prompt button has not been clicked in the browser, and the clipboard fallback box is untested in the browser.
- The copied prompts have not been tried in an external image or video tool. Whether the wording gives good results is a judgement for you to make.
- No generation, no ComfyUI, and no paid requests were made.
- The Mac mini has not been checked.

## Not done (Phase 5 scope)

- Recommended reference attachments for each target. This was not in the phase documents, so it is left out.
- Phase 6 (trimming, speed, source audio).
