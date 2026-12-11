# Adaptive Motion V3 — Phase 6 speech and face planning

Status: implemented for review on `feature/adaptive-motion-dialogue`. Phase 6 only; no merge, Phase 7 or live AI request is authorized.

Baseline: `main` at `3f934b6` (Phases 0–5 merged).

## What is implemented

- **Speech and face checks** ([speech-planning.ts](../app/shared/speech-planning.ts)): for each speech sequence in a shot, deterministic, read-only and non-blocking:
  - the speaker is a character in the shot (`speaker-not-in-shot`);
  - the speaker is visible in every state the line is spoken over (`speaker-hidden-while-speaking`), or unknown when no state lists its subjects;
  - the speaker's face is readable there (`speaker-face-hidden`);
  - the speaker has a movement overlapping the line (`speaking-while-moving`): speech and movement are planned separately and neither is lip-synced;
  - mouth movement is always reported as unverified (`mouth-unverified`).
- **Readout**: a "Speech and face" section in the Action-aware motion plan lists each line with its window, visibility and findings.
- **Planner guidance**: the scene-planning guidance now asks that each spoken line's speaker be a visible registered character in the states it is spoken over, that the face-readable state be stated, and that mouth movement or lip-sync never be described. This is wording only; the planning context and approved plans are unchanged.

## What is not implemented, and why

- **Mouth or phoneme animation.** The renderer's mouth technique (`audio.mjs` `bindMouth`) needs prepared mouth artwork and usable landmarks. Full-frame keyframes do not move the mouth. Phase 6 does not claim lip-sync and does not add a mouth model.
- **Facial animation or blink planning** beyond the existing face visibility and expression states.
- **Concurrent-action scheduling** beyond the overlap finding. Movements and speech are reported together; no new scheduler was added.

## Verification

- `tests/speech-planning-v3.test.mjs` (5 tests, synthetic shots): a visible, face-readable speaker raises only the mouth limit; a hidden speaker is flagged; a hidden face and a moving speaker are reported without a lip-sync claim; a speaker outside the cast is flagged and unknown visibility stays unknown; narration has no speaker check.
- `tests/adaptive-motion-scene-planning.test.mjs`, `motion-planning-settings`, `motion-planning-policy`: 39 pass together with the new tests.
- Browser: the readout still passes at 1440 and 390 px. The new section is **not** browser-verified: the first shot of the adaptive fixture has no speech line, and I removed an assertion that would have passed without checking anything.

## Not verified

- The new guidance wording against a live provider. No AI request was made.
- Whether the readout section lays out on mobile. It has not been checked in a browser.
