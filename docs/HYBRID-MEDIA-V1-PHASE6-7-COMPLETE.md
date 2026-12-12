# Hybrid Media Production V1 — Phase 6 and Phase 7 completion

Status: **done against the plan.** Stop at this review gate.

## Phase 6

**6.1 Shared image upload dialog** (`app/client/upload-dialogs.tsx`, `ImageUploadDialog`). One component, used by every image upload entry point (opening frame / keyframe picture, reference cards): drag-and-drop or Browse Files, a preview of the picked image before confirming, its dimensions/format/size, a collapsed "Optional source information" section, the "A new candidate will be created. Existing approved artwork will be preserved." note, upload progress, and Cancel (which aborts an in-flight upload, not just closes the dialog).

**6.2 Shared video upload dialog** (`VideoUploadDialog`). One component, used by opening-frame and keyframe video uploads: a coverage choice for an opening frame (fixed to the keyframe's own interval otherwise), a local video preview (no upload needed to preview — the browser reads the picked file directly), required/source/effective duration, trim start/end, playback speed (0.5×/1×/2×), "Mute source audio" (checked by default), a live fit status, and Cancel. **Upload is disabled until the clip fits** (6.3's gate, enforced in the UI, not only after the fact): if the raw file doesn't fit, the user must trim or retime it before they can upload it at all.

**6.3 Trim, speed and validation.** Trim start/end and speed are set *before* the upload is made. If they are not the identity (the whole clip at 1×), the dialog uploads the raw file and then asks the server to retime it to that exact range and speed in one user action — so what lands as the candidate already fits, without a separate manual step afterward. The server is the authority on whether it actually fits (frame-accurate, same rule as preview/export); the dialog's live estimate is just so the user isn't guessing blind. Nothing is stretched, looped, or frozen to hide a mismatch — a clip that still doesn't fit cannot be uploaded from the dialog.

**6.4 Source audio.** "Mute source audio" is checked by default. Unchecking it keeps the clip's own audio (muted to kept) through to export, mixed in alongside the shot's existing dialogue at a conservative gain; the dialog warns when the shot already has dialogue. **Preview still mutes the clip.** Preview scrubs by seeking a video element whose frame is drawn to canvas; that's not compatible with continuous audio playback, so kept audio plays in export only. This is a limit of how the scrubbing preview works, not an unmade decision — the only fix would be a different preview mechanism entirely (continuous playback instead of seek-and-draw), which is its own, separate change.

A side effect of building real local previews: the app's Content-Security-Policy didn't allow `blob:` image/media sources, so a picked file's preview silently failed to load. Fixed by adding `blob:` to `img-src` and a new `media-src 'self' blob:` directive — narrow and specific to local object URLs the browser itself creates for a file the user just selected, not remote or attacker-controlled content.

## Phase 7

- Shot source label counts interval clips (reads **Hybrid** when a shot mixes a clip with native animation). Verified in the browser.
- A keyframe with an interval clip in use shows that clip's thumbnail with a play mark. Verified in the browser.
- The prompt dialog ("View Prompt & Attachments") shows the approved reference images used to generate a picture, each opening the full image.
- The production screen fits phone (375px) and tablet (768px) widths without sideways scrolling. Verified in the browser.

## Verified

- `tests/media-keep-audio.test.mjs` (3): a clip with no audio track refuses `keepAudio`; a clip with audio can keep it; a timed copy retimes kept audio; a native export is audible when kept, silent when muted.
- `tests/full-frame-production.test.mjs` (extended), `tests/picture-references.test.mjs` (1): the reference-thumbnail computation and route (the populated/thumbnail-rendering case needs an approved library entry, which this fixture doesn't set up — not end-to-end tested, but the computation it depends on is).
- `tests/browser-phase6-7.mjs` (3): the shared dialog's trim+speed-before-upload flow produces an already-fitting candidate, with the Upload button explicitly disabled until it fits and enabled once it does; the Hybrid label and keyframe thumbnail; phone and tablet widths.
- `tests/browser-opening-frame.mjs`, `tests/browser-reference-upload.mjs` (updated for the dialog flow): the shared dialogs open from every entry point with the right accept types and coverage choice, and a real upload through the dialog creates a candidate.
- Typecheck, build, and the full unit suite (964 pass, 0 fail, 2 skipped) all pass.

## Not done

- No automatic audio-ducking mix adjustment for kept clip audio against existing dialogue; only the warning (the plan asks to warn, not to resolve automatically).
- A "save" action for reference thumbnails beyond viewing the full image; the plan doesn't say what a save action would do beyond that.

## Mobile upload-dialog follow-up (2026-12-12)

The shared image and video upload dialogs now render through a portal under `document.body`. The image dialog had been nested inside a reference card whose `button { width:100% }` rule also matched the dialog's close button, expanding it and leaving the title too narrow on phones. Portaling both shared dialogs isolates them from styles on their invoking cards. Typecheck and production build pass after this change; browser coverage was not rerun for this follow-up.
