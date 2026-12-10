# Background music: Phase 0 architecture verification and plan

Status: Phase 0 only (verification and planning). No code has been changed. Phase 1 starts after review.
Base: `origin/main` at 7c85897 (includes Phase 10; does not include the stabilization branches, PR #13 to #23).
Governing rules: AGENTS.md (documentation only until implementation is authorized; one phase at a time; stop at each review gate; no merge to main without approval; no paid APIs; no live rendering while memory pressure is at warning or critical).

## 1. Verified facts (origin/main)

- **Migrations.** `app/server/store.mjs` runs versioned, idempotent migrations keyed by `PRAGMA user_version` (v2 at line ~39, v3 at line ~50). A new migration (v4) can add a table without touching existing rows.
- **Sequence tables.** Sequence and composition tables are created with `CREATE TABLE IF NOT EXISTS` inside `app/server/sequence/production.mjs` (lines ~28 to 76), not through the store migrations. The music table should follow the store migration pattern, as you asked.
- **Media files.** Uploads are written to `join(dir,'media')` under a random UUID (`app/server/index.mjs` lines ~84, ~187), served by `rangeResponse` (~262), and removed with `rm(join(media,id),{force:true})` (~365, ~664). The music file should use the same folder and naming.
- **Assets.** The `assets` table requires `scene_id NOT NULL REFERENCES scenes(id)` (`store.mjs` line ~18). A project-level music file cannot be an asset row without a scene. This is why music gets its own table.
- **Sequence exports drop scene sound.** `app/server/sequence/production.mjs` line ~1146 sets `sound:null` on every shot in the sequence export snapshot. Scene sound (sound effects, beds, voice) is read only by the legacy export path (`app/server/export/engine.mjs` line ~69, `sound.read(scene.id)`).
- **Sequence audio is carried.** Narration and dialogue cues reach the export as `shot.sequence.audio` (`app/server/export/native.mjs` lines ~125 to 126 and ~230 to 231). This part works.
- **Existing ducking rule.** `app/server/audio/native-track.mjs` lowers a bed to 36% of its gain while the voice plays (`gain*.36` between the voice start and end). The music ducking in the request uses the same 36% figure, so the rule can be reused.
- **Section name.** There is no "Compose & Refine" section on `main` or on the review branches. The closest is the Video Production step (`app/client/studio.tsx`, step 2), which contains the master timeline ("Multitrack timeline", `app/client/sequence-composition.tsx`). See decision D1.

## 2. Gap to resolve (requested in item 4)

Narration and dialogue already reach the master export. Scene sound effects and beds do not, because the sequence snapshot sets `sound:null`. Fixing this means defining how a scene's timed sound maps onto the master timeline, since scene sound is timed against the scene and sequence shots are timed against the shot list. This is a design decision (D3), not a one-line change.

## 3. Proposed architecture

**Storage (Phase 1).** Migration v4 adds `project_music`:
- `id TEXT PRIMARY KEY` (also the media file name), `project_id`, `name`, `mime`, `bytes`, `duration REAL`, `created`.
- Settings columns: `gain REAL DEFAULT 0.25`, `loop INTEGER DEFAULT 1`, `duck INTEGER DEFAULT 1`, `fade_in REAL DEFAULT 1`, `fade_out REAL DEFAULT 2`.
- No unique key on `project_id`, so more tracks can be added later. Phase 1 enforces one track per project in application code.
- Additive only. Existing tables, assets and media files are not changed. Rollback means ignoring the table.

**Upload and validation (Phase 1).** `POST /projects/:id/music` accepts `audio/wav` or `audio/mpeg`, up to the existing 128 MB limit. It validates the file's header and reads its duration with the existing `ffprobe` helper (`app/server/export/native.mjs`, `probe`). It rejects files with no readable audio or zero duration. Replacing the track writes the new file first, then removes the old one.

**Settings (Phase 1).** `PATCH /projects/:id/music` validates `gain` (0 to 1), `loop`, `duck`, `fadeIn` and `fadeOut` (0 to 10 seconds each).

**Schedule (Phase 2, pure and tested).** `musicSchedule(videoSeconds, track, speechIntervals)` returns segments with start, end, gain, fades and media offset. It handles:
- looping when the track is shorter than the video, with no loop when disabled;
- trimming when the track is longer;
- ducking to 36% of the configured gain during speech, with smooth ramps at each edge;
- overlapping speech intervals merged into one duck;
- clipping to `[0, videoSeconds]`, so nothing runs past the end.

**Export (Phase 3).** The sequence export snapshot gains a `music` entry. `native.mjs` emits one `<audio>` element per segment, using the same timing and volume values as the preview. Continuity across scene transitions comes from one track spanning the whole video, not one per shot.

**Preview (Phase 4).** The player plays the same schedule with the same gain, fades and ducking.

**UI (Phase 4).** An Audio panel with upload progress, replace, remove, preview, volume, loop, ducking, fade-in and fade-out controls, the track name and duration, and a timeline that shows narration, dialogue, sound effects and music.

## 4. Phases and gates

| Phase | Scope | Verification | Gate |
|---|---|---|---|
| 0 | This document | Read-only checks | Review (this step) |
| 1 | Migration v4, storage, upload validation, settings persistence | Node tests: migration on a v3 database, upload validation, persistence | Review |
| 2 | Schedule function (loop, trim, ducking, fades, overlaps, clipping) | Node tests | Review |
| 3 | Export manifest and native audio elements; sound propagation gap | Node tests on the generated markup; render validation pending | Review |
| 4 | Audio panel, preview, timeline | Typecheck; browser checks pending | Review |

Rendering and browser validation wait until memory pressure is at normal.

## 5. Decisions needed before Phase 1

- **D1. Section name and place.** No "Compose & Refine" section exists. Proposal: an "Audio" panel inside the Video Production step, next to the master timeline. Confirm, or name the section you want.
- **D2. Branch base.** This branch is cut from `main`, as requested. The review fixes (PR #13 to #23) are not on `main`. The music work touches the master timeline, which those fixes changed (pinned approved master, CR-008). Options: keep this branch on `main` and rebase after the review PRs merge, or stack it on PR #23 now.
- **D3. Scene sound in the master export.** Confirm that scene sound effects and beds should appear in the master video, and how they are timed: against their scene's position on the timeline, with the scene's start as the reference.
- **D4. Dialogue intervals.** Ducking uses narration and dialogue cue times. Confirm that sound effects should not trigger ducking.

## 6. Risks

- The export renderer cannot be checked while memory is at warning. Phase 3 is validated by tests on the generated markup only, until a render is possible.
- Single-track storage is simple to start, but the schedule assumes one track; multi-track needs a separate decision.
- Loop and trim must produce the same sound in preview and export. The schedule function is the single source for both.
