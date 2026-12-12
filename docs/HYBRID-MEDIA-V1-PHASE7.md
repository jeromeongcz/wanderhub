# Hybrid Media Production V1 — Phase 7 UI/UX for Artwork & Keyframes (part)

Status: **Phase 7 partly implemented. Stop at the Phase 7 review gate.** The two-column layout and the existing controls are kept; the items below are what changed.

## What changed

**Source and status are separate.** A picture row shows its source (`Source: Generated Image` or `Source: Uploaded Image`) next to its lifecycle status. The opening panel shows **Active production source** for its shot. Labels come from `app/shared/media-source.ts`.

**Full-shot video state.** When an approved entire-shot video is active, the opening panel says **Full-Shot Video Active. This approved video covers the entire shot. Existing keyframes are preserved.** The action to leave it is **Switch production source** (it returns the shot to its native picture; the earlier "Stop using this clip" wording is gone).

**Covered keyframes are not missing.** Keyframes of a shot with an active full-shot video show **Covered by full-shot video** in place of the missing-artwork status.

**Action row.** Opening frames and keyframes have the same row: **Upload Image**, **Upload Video**, and a **Copy ▾** menu. The menu has:
- Copy Image Prompt;
- Copy Video Prompt · Opening interval and Copy Video Prompt · Entire shot (opening frames, so the scope is chosen in the menu before copying);
- Copy Video Prompt (keyframes, for their own interval);
- View Prompt & Attachments.

Copy results are shown in the status line. When the clipboard is unavailable, the complete prompt opens in a dialog with its prompt type and target length, and a Copy action. The old text box and the duplicate copy button in the video panel are removed.

**Button sizes.** The row's buttons and the menu summary share one height.

## Verified

- Typecheck and build pass.
- `tests/media-source.test.mjs` (3): picture source, shot source precedence, keyframe coverage.
- `tests/browser-opening-frame.mjs`: the row shows Upload Image, Upload Video and the Copy menu with its four items, equal heights, and the image prompt is copied or shown in the dialog. Keyframes offer the menu.
- `tests/browser-shot-source.mjs`: after a clip is used, the full-shot indicator shows, keyframes say covered, and the switch action returns the shot to native.
- `tests/browser-preview-clip.mjs`, `tests/browser-reference-upload.mjs`: pass.

## Not done

- **Shot-level Hybrid and Uploaded Video labels.** The panel passes no keyframe video count, so only Full-Shot Video or Native Animation appear there. The data for the count is not wired yet.
- **Keyframe video state.** No video thumbnail with a play indicator; the assigned interval and effective duration are not shown on the keyframe row.
- **Prompt dialog extras.** The recommended reference thumbnails and individual image preview and save actions are not in the dialog, because the prompt route does not return reference data yet.
- **Covered keyframes in the summary counts.** The frame gallery counts still include covered keyframes as missing; Phase 9 owns readiness.
- **Responsive layout.** Tablet and mobile stacking and icon-only buttons are not checked in a browser.
- **Video scope items.** The two opening-frame video copy items are not clicked in the browser; their route is tested server-side (`tests/external-prompts.test.mjs`).
- Phase 6 items still open: playback speed and source audio.
