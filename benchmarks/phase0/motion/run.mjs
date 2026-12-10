// Phase 0 motion feasibility renderer. Uses the pinned native HyperFrames CLI and the
// existing src/verify.mjs checks. Writes MP4s and JSON metrics to MOTION_OUT, never into the repo.
// Usage: MOTION_OUT=/path node motion/run.mjs walk:rig walk:keys press:rig press:keys doors:rig doors:keys
import { cp, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { platform, arch, cpus, totalmem } from 'node:os';
import { inspect } from '../src/verify.mjs';

const exec = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cli = path.join(root, 'node_modules/hyperframes/dist/cli.js');
const ffmpeg = process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
const out = process.env.MOTION_OUT;
if (!out) throw new Error('Set MOTION_OUT to an output directory outside the repository');

const specs = {
  'walk:rig': { id: 'walk', mode: 'rig', seconds: 4 },
  'walk:keys': { id: 'walk', mode: 'keys', keys: 4, seconds: 4 },
  'press:rig': { id: 'press', mode: 'rig', seconds: 3 },
  'press:keys': { id: 'press', mode: 'keys', keys: 3, seconds: 3 },
  'doors:rig': { id: 'doors', mode: 'rig', seconds: 3 },
  'doors:keys': { id: 'doors', mode: 'keys', keys: 3, seconds: 3 },
};
const names = process.argv.slice(2);
if (!names.length || names.some(n => !Object.hasOwn(specs, n))) {
  throw new Error(`Choose from: ${Object.keys(specs).join(' ')}`);
}

const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1',
  HYPERFRAMES_RENDER_LOCK_DIR: path.join(root, '.runs', 'locks'),
  XDG_CACHE_HOME: path.join(root, '.runs', 'xdg-cache') };

function run(argv, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...argv], { cwd, env, stdio: 'inherit' });
    child.once('error', reject);
    child.on('close', code => (code === 0 ? resolve() : reject(new Error(`hyperframes ${argv[0]} exited ${code}; no fallback invoked`))));
  });
}

// Frame-to-frame change at 30 fps on a 160x90 grayscale proxy. Static = near-identical frames (a hold).
async function continuity(file) {
  const { stdout } = await exec(ffmpeg, ['-v', 'error', '-i', file, '-an', '-vf', 'fps=30,scale=160:90,format=gray',
    '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { encoding: 'buffer', maxBuffer: 512 * 1024 * 1024 });
  const n = 160 * 90, count = Math.floor(stdout.length / n), diffs = [];
  for (let f = 1; f < count; f++) {
    let s = 0;
    const a = f * n, b = (f - 1) * n;
    for (let j = 0; j < n; j++) s += Math.abs(stdout[a + j] - stdout[b + j]);
    diffs.push(s / n);
  }
  const STATIC = .01;
  let run = 0, longest = 0, still = 0;
  for (const d of diffs) {
    if (d < STATIC) { run++; longest = Math.max(longest, run); still++; } else run = 0;
  }
  const sorted = [...diffs].sort((x, y) => x - y);
  const q = p => +sorted[Math.floor(p * (sorted.length - 1))].toFixed(3);
  const perSecond = [];
  for (let s = 0; s * 30 < diffs.length; s++) {
    const slice = diffs.slice(s * 30, (s + 1) * 30);
    perSecond.push(+(slice.reduce((x, y) => x + y, 0) / slice.length).toFixed(3));
  }
  return { frames: count, staticFrameShare: +(still / diffs.length).toFixed(3),
    longestHoldSeconds: +(longest / 30).toFixed(2), frameDiff: { p10: q(.1), p50: q(.5), p90: q(.9) }, perSecondMeanDiff: perSecond };
}

const template = await readFile(path.join(here, 'template.html'), 'utf8');
const pkg = JSON.parse(await readFile(path.join(root, 'node_modules/hyperframes/package.json'), 'utf8'));
await mkdir(out, { recursive: true });
for (const name of names) {
  const spec = specs[name];
  const slug = name.replace(':', '-');
  const project = path.join(root, '.runs', 'motion', slug);
  await mkdir(project, { recursive: true });
  const data = JSON.stringify(spec).replaceAll('<', '\\u003c');
  const html = template.replaceAll('__DURATION__', String(spec.seconds))
    .replace('__DATA__', `<script id="config" type="application/json">${data}</script>`);
  await writeFile(path.join(project, 'index.html'), html);
  await cp(path.join(here, 'scene.js'), path.join(project, 'scene.js'));
  await cp(path.join(root, 'node_modules/gsap/dist/gsap.min.js'), path.join(project, 'gsap.min.js'));
  await run(['lint', '.'], project);
  const video = path.join(out, slug + '.mp4');
  const stage = path.join(out, `.${slug}.tmp.mp4`);
  const before = Date.now();
  console.log(`[${name}] rendering natively`);
  await run(['render', '.', '--output', stage, '--fps', '30', '--workers', '1', '--no-browser-gpu',
    '--no-best-effort', '--strict', '--refuse-outside-files', '--no-wait', '--quality', 'looks'], project);
  const renderSeconds = +((Date.now() - before) / 1000).toFixed(2);
  // The shared verifier (src/verify.mjs) requires whole-frame activity; a small local action can fail it.
  // Record that result instead of discarding the render, so the limitation is measured, not hidden.
  let verified = null, verifierError = null;
  try { verified = await inspect(stage, spec); } catch (error) { verifierError = error.message; }
  const motion = await continuity(stage);
  await rename(stage, video);
  const metrics = { name, ...spec, renderer: 'HyperFrames CLI', version: pkg.version,
    hardware: { platform: platform(), arch: arch(), cpu: cpus()[0]?.model, memoryMiB: Math.round(totalmem() / 1048576) },
    renderSeconds, verifier: verified
      ? { passed: true, duration: verified.duration, frames: verified.frames, darkestSampleMean: verified.darkestSampleMean, activeFrames: verified.activeFrames }
      : { passed: false, error: verifierError },
    continuity: motion, usage: { providerRequests: 0, imageRequests: 0 } };
  await writeFile(path.join(out, slug + '.json'), JSON.stringify(metrics, null, 2) + '\n');
  await exec(ffmpeg, ['-y', '-v', 'error', '-i', video, '-vf', `fps=2,scale=480:270,tile=${spec.seconds === 4 ? 4 : 3}x2`,
    '-frames:v', '1', path.join(out, slug + '-sheet.png')]);
  console.log(JSON.stringify(metrics));
}
