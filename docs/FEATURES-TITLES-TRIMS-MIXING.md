# Titles in the preview, music trims, and scene-audio ducking

Status: built on `feature/music-mixing-titles`. Draft; not merged. Browser checks and renders not run (memory at warning).

## 1. Intro and outro titles in the browser preview
- The export form and Video Production now share one setting per project (`wanderer.titles.<project>`, this browser only), so the preview and the export use the same text and lengths.
- The preview request sends the titles. The server validates them with the export's limits (up to 120 characters, 1 to 6 seconds), moves the scenes after the intro, adds the outro, and returns the title timing. Music and scene audio move with the scenes.
- The player draws the cards with the same `drawTitleCard` and fade as the export, and plays no scene audio while a card is on screen.

## 2. Music trims and loop
- New music settings: **Start at** (seconds into the file, default 0) and **End at** (blank means the end of the file). The loop switch already existed.
- Storage migration v5 adds `trim_start` and `trim_end` (additive; existing rows default to start 0 and no end).
- The trimmed span plays from its start for its length, and loops inside the span when the loop is on. The server refuses an end before the start or past the end of the file.
- The trim sets the position in the file; the schedule and the ducking are unchanged.

## 3. Narration and dialogue ducking for scene beds and sound effects
- While someone speaks, scene beds and sound effects drop to the same ducking level as the music (`SCHEDULE_DUCK_LEVEL`, 0.36). Outside speech they keep their level.
- Each cue is split where speech starts and stops, and adjacent pieces at the same level are joined.
- This applies to export and preview alike, since both use the same master audio plan.
- Voice is not affected; the existing narration and dialogue already carry their own levels.

## Tests
- `tests/music-trims-titles.test.mjs` (new, 4 pass): trim validation; a trimmed span plays from its start and loops inside the span; ducking splits and levels; preview titles move the scenes, add the outro, and refuse over-long text.
- `tests/master-audio.test.mjs`: the scene bed is now three pieces under speech (updated, with a reason in the test).
- `tests/background-music.test.mjs`: schema version 5, and the settings include the trims (updated).
- Regression: the music, master-audio, sequence, export, title and gate suites pass. Typecheck passes.

## Not verified
- The title cards and the trim and ducking in a browser, and in a rendered file (levels and sync).
- The new preview timing in the browser player's clock.
