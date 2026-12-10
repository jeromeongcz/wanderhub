# WanderHub — Scene-first production enhancement

## Approved V2 redesign amendment (2026-12-10)

The user approved the [Scene Production V2 specification](docs/SCENE-PRODUCTION-REDESIGN.md) and its [responsive layouts](docs/design/scene-production-v2/index.html). This amendment supersedes conflicting planning ownership and six-step Scene Production targets below, including the Phase 10 layout: all editable scene/shot planning and timing belong in Creative Studio; Scene Production has five execution workspaces, with a scoped return link for corrections. Preserve scene independence, pinned approved versions, output-first quality gates, progressive disclosure and all existing functions. Follow the V2 phased roadmap for this redesign; prior phase records remain historical evidence, not authorization to skip review gates. No application code has changed in this documentation PR.


Status: Phase 0 preparation only. Application import, build, tests, and motion feasibility are not yet verified. No production changes or live generation authorized.

## Source and target
- Source: jeromeongcz/Wanderer, main at 852f1ab357be6dae5d1b768c5564cd7b79e64646 (observed 2026-12-10).
- Target: jeromeongcz/wanderhub, main initially 216f11783e0aab13a6f4673c81e36ac4b2dc4931 (README only).
- Preserve source history via a normal Git fetch and merge of unrelated histories on a feature branch. Do not force-push, overwrite target main, or push changes to the source repo.
- GitHub connector direct cross-repository commit creation returned 422: Tree SHA does not exist. The source code has NOT been imported.
- Before import inspect tracked files for credentials, personal data, runtime databases, large models, and generated artifacts; do not transfer those. If sensitive tracked history is found, stop for review rather than importing it. Local project databases and media must be backed up and migrated separately only with authorization.
- Read source AGENTS.md and referenced docs; honor dedicated phase branches, PR to main, one phase at a time, stop for review; no merge without explicit approval.

## Phase 0: Safe import and baseline
Use a coding environment with authenticated Git access. On the existing feature/scene-first-phase-0 branch (or an approved successor), fetch the source repository with a read-only intent, check the pinned source commit, and merge the histories. Resolve README conflict deliberately, retaining upstream operational documentation and target identity. Do not use a blanket conflict strategy. Do not change original Wanderer.
Record baseline build, targeted tests, reusable component inventory, and actual motion prototype results. Use existing or synthetic non-sensitive assets only; no live image generation, paid APIs, heavy GPU jobs or model downloads without authorization. If realistic motion cannot be demonstrated locally, report it and assess manual external clip import; don't call crossfades continuous motion. Stop at Phase 0 review.

## Product structure
1. Creative Studio: research, complete story/script, characters, environments, objects, global art direction, scene outline and creative approval. No project-wide detailed shot/keyframe planning. Approved script is immutable without user-approved revision.
2. Scene Production: selected scene only; Scene & Shot Planning, Reference Artwork, Shot Artwork & Keyframes, Motion & Animation, Audio & Effects, Scene Preview & Approval. Each scene contains independently editable shots with timing, visual states, motion, audio and playable clip. Complete one scene without requiring every other scene to be planned or generated.
3. Video Production: master timeline of approved scene versions, transitions, global music, mixing, captions, titles, intro/outro, color and preview. Reuse scene audio rather than generating it twice.
4. Publish & Export: preserve native HyperFrames export, settings, preview parity, final review, thumbnails and publishing details, history.

## Approved layout requirements
- Persistent four-stage navigation at top; active AI provider/model, local status, jobs, notifications, progress, settings. Preserve existing theme system; use existing design tokens rather than hardcoding a new theme.
- Scene Production desktop: left scene navigator with status, duration and completion; center selected scene/shot storyboard, playable preview and visible artwork/keyframe thumbnails; right contextual inspector for direction, duration, image and motion provider, generation controls; bottom scene timeline with shots and audio tracks. Resizable/collapsible panels, responsive fallback. Scene tabs or compact navigation for planning, references, artwork, motion, audio and review. Shot tabs Direction, Artwork & Keyframes, Motion, Audio, Preview. Artwork generation must be easy to discover, not hidden in motion settings.
- Scene storyboard supports reorder, duration edit, duplication, selective regeneration and playback. Keyframe grid with thumbnails, action labels, timestamps, status; full artwork modal, prompt, seed, conditioning, settings, history, AI review, explicit approval. Keyframes editable/draggable on timeline. Progressively show completed candidates; if no approved candidate display latest generated; never silently replace an approved candidate.
- Scene-scoped Generate All Artwork / Generate All Missing Artwork (N); shot-scoped Generate All Keyframes (N) / Generate Missing Keyframes (N); individual Generate / Generate Another; shared reference actions Generate all REQUIRED / Generate missing REQUIRED, and all/missing Environment, Object, Character with counts. No accidental cross-project generation. Batch is optional, not mandatory.
- Video Production: left scene library; center video preview; right properties inspector; bottom multitrack master timeline (scenes, narration/dialogue, music, sound FX, captions). Non-destructive trim/reorder/transition edits.
- Avoid duplicate workspaces and parallel data models when existing components can be adapted. Keep advanced controls progressively disclosed.

## UI/UX simplicity revision (added 2026-12-10; supersedes the Scene Production and Video Production layout bullets above)

Simple by default. Powerful when needed. Artwork and the actual video come before technical configuration.

- **Design standard.** The approved Artwork & Keyframes gallery (Scene Assets gallery in the current app) is the visual standard for every gallery: large artwork thumbnails with timestamps and approval status, a clearly visible scene and shot selection, a single Generate All and Generate Missing action with accurate counts, visible progress, progressive display of generated images, and a full-size preview on click.
- **Progressive disclosure.** Advanced settings, prompts, identity settings, conditioning, AI reviews and history open in contextual dialogs or expandable sections. No permanent complicated inspector and no multiple editing panels on screen. The timeline editor and the advanced motion editor open when needed.
- **Scene Production is one sequential workspace** for the selected scene, in six steps: 1 Scene & Shot Planning, 2 Reference Artwork, 3 Artwork & Keyframes, 4 Motion & Animation, 5 Audio & Effects, 6 Preview & Approval. Each scene offers easy shot selection and a focused artwork gallery for the selected shot. The scene navigator from Phase 3 stays; the separate inspector and the bottom timeline are removed from the permanent layout and become on-demand panels.
- **Video Production keeps a traditional timeline editor** where it gives meaningful editing (order, trim, transitions, music, captions, titles). Professional controls that do not serve these edits are not added.
- **Reuse.** Existing components, theme settings and architecture are reused. No new theme, parallel data model or duplicate workspace is introduced. Existing functions are kept; they move behind progressive disclosure.

## Shot model and quality
Project -> scene -> shots -> artwork/keyframes -> motion -> playable clips -> approved scene -> master video.
Example 12s scene: walking 4s (4 keyframes), noticing elevator 3s (3), pressing button 3s (3), doors opening 2s (2). Counts are examples, not fixed one-per-second requirements. Use frame-aligned timestamps within half-open shot bounds; 4s at 24fps = 96 frames, last frame at 95/24s. Preserve identity, wardrobe, environment, camera continuity within shots; do not force previous shot composition into new angles.
Support intentional still, native camera and layered animation, compatible keyframe interpolation if proven, optional imported video (e.g. Flow); optional model adapters only after validation. A moving still is not proof of subject action. Review actual shot and scene playback; expose motion failures, never silently downgrade required action to still.
Phase 0 prototypes: walking (4s), button press (3s), opening doors (3s); compare existing renderer, compatible interpolation where available, and imported clip path if available. Test on Mac mini M1 16 GB when accessible; record time, memory, visible artifacts, consistency, action completion, preview/export parity, and unsupported cases. Do not claim a pass without evidence.

## Preserve and reuse
Existing app/database, approved assets and history, ComfyUI SDXL/Animagine, Reference Generation V2 and identity settings, creative script tools, provider routing (Codex, Claude Code, OpenRouter Free), job progress/cancellation/recovery, native HyperFrames, remote access, theme. No paid fallback or automatic model downloads; respect local resource locks. Additive/idempotent migrations with backups and compatibility checks. Keep approved versions immutable; changes create drafts and invalidate only actual dependencies; master timeline pins approved versions until replacement accepted. Context: project identities and script, scene continuity, shot-specific action and framing. Deterministic safe repairs and genuine blockers only. No silent script rewrite.

## Phase sequence and gates
0. Import, audit, baseline and motion feasibility; no application implementation until review.
1. Workflow structure and compatible persistence; prove old projects open.
2. Creative Studio simplification; preserve approved script and global direction.
3. Scene Production workspace; scene/shot management and UI layout.
4. Reference/artwork integration and progressive generation; preserve approvals.
5. Cinematic motion and clip import; actual motion quality gate.
6. Scene audio/composition; complete a 12s four-shot scene.
7. Video Production master timeline; assemble approved scenes.
8. Publish & Export; verify native render/preview parity.
9. End-to-end quality and efficiency; complete a publishable 60s story, record tokens, generation time, retries and manual effort.
10. UI/UX simplicity revision (added after Phase 9): sequential six-step Scene Production workspace, the Artwork & Keyframes gallery as the design standard, progressive disclosure for advanced controls, and a traditional Video Production timeline. Gate: each step keeps every existing function reachable; labels and counts are accurate; browser tests cover selection, the gallery, Generate All and Generate Missing, and full-size preview; no new data model; and the revision is approved at its own phase boundary before implementation.

Each phase requires its own branch from approved main, targeted tests, documented actual results and a PR. No merge without explicit permission. No live generation without explicit authorization. Update PROGRESS.md after import and each phase. No full rewrite; test small and reuse.

## Initial reuse candidates (paths observed in source tree; behavior not audited)
- app/client/studio.tsx, step-bar.tsx, studio.css: shell/navigation/layout
- app/client/creative.tsx, creative-story-v2.tsx, creative-identity-v2.tsx, sequence-plan.tsx: creative and shot planning
- app/client/sequence-production.tsx, imagegen-inspector.tsx, imagegen.tsx, artwork-review.tsx: scene artwork and references
- app/server/creative/staged.mjs, speech-sync.mjs, scoped-repair.mjs: planning and script/validation guardrails
- app/server/imagegen/engine.mjs, requirements.mjs, workflow.mjs: local artwork
- app/server/sequence/production.mjs, playback.mjs, assemble.mjs, composition.mjs: scene/shot production and playback
- app/client/sequence-composition.tsx, app/server/audio/engine.mjs: composition and audio
- app/server/export/native.mjs, engine.mjs, app/client/export.tsx, publish.tsx: rendering and publishing
- app/server/store.mjs, index.mjs, app/client/progress.tsx, job-engine.ts, ai-settings.tsx: persistence, routes, progress and providers

No code or test results are claimed by this document.
