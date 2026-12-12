# Hybrid Media Production V1 — Phase 6 and Phase 7 (remaining work)

Status: **partly done. Phase 6: timed copies at a playback speed and trim range. Phase 7: shot source label, keyframe clip thumbnail, phone layout. Still open: source audio, dialog reference thumbnails, tablet check.**

## Phase 6

**Timed copies (6.3).** A clip can be made into a timed copy: a source range played at 0.5×, 1× or 2×, encoded at 24 fps with its audio muted. The copy is a new candidate. The source stays as it was, and the copy records its source, range, speed and effective length (`provenance.timing`). Its length is checked against the interval like any upload, so a copy that does not fit cannot be used. The video panel offers the speed and **Make timed copy**; the copy is sized to the required length, so it fits when the source is long enough.

**Mute by default (6.4).** Source audio is muted in every timed copy. Keeping it, routing it through the audio mix, and the duplicate-dialogue warning are not built.

**Not built in Phase 6:** keeping a clip's source audio; a separate end-trim control (the start is chosen, and the end follows from the speed); a range preview before the copy is made; the shared upload dialogs of 6.1 and 6.2 (uploads still use the existing controls).

## Phase 7

**Shot source label.** The opening panel names the shot's source from its full-shot video and its interval clips, so a shot with an interval clip and native animation reads **Hybrid**. Verified in the browser for a full-shot video (**Full-Shot Video**); the Hybrid label is computed from the same data but is not checked in a browser test.

**Keyframe clip thumbnail.** A keyframe whose interval clip is in use shows that clip's first frame with a play mark, and its interval. Not checked in a browser test.

**Phone layout.** At 375 px wide the production screen is no wider than the phone screen (checked in the browser).

**Not built in Phase 7:** reference thumbnails in the prompt dialog (the prompt route does not return the picture's reference images); a tablet check; a review of the motion-correction controls against the redesign.

## Verified

- `tests/media-retime.test.mjs` (1): a timed copy at 0.5× over 3.5 s of a nine-second clip fits a seven-second shot; a copy at full speed does not; out-of-range speed and range are refused; the source is unchanged; the copy can be approved.
- `tests/browser-phase6-7.mjs` (1): the video panel makes a timed copy, the copy is saved as a candidate, the source label reads Full-Shot Video after the copy is used, and the production screen fits 375 px wide.
- Typecheck and build pass. Full unit suite: 960 pass, 0 fail, 2 skipped.
