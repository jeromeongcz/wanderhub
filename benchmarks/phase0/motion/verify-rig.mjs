// Verifies articulated motion from per-frame rig state (window.__rigState in motion/scene.js), not from pixels.
// Loads the current scene in headless Chromium, samples the state at 30 fps, and checks each action's own rules.
// Usage: WANDERER_BROWSER=/path/to/chrome node motion/verify-rig.mjs walk:rig walk:keys ...
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const sceneSource = process.env.SCENE_JS || path.join(here, 'scene.js');
const root = path.resolve(here, '..');
const LEG = [52, 50];
const BTN = [364, 292];
const specs = {
  'walk:rig': { id: 'walk', mode: 'rig', seconds: 4 },
  'walk:keys': { id: 'walk', mode: 'keys', keys: 4, seconds: 4 },
  'press:rig': { id: 'press', mode: 'rig', seconds: 3 },
  'press:keys': { id: 'press', mode: 'keys', keys: 3, seconds: 3 },
  'doors:rig': { id: 'doors', mode: 'rig', seconds: 3 },
  'doors:keys': { id: 'doors', mode: 'keys', keys: 3, seconds: 3 },
};
const names = process.argv.slice(2);
if (!names.length || names.some(n => !Object.hasOwn(specs, n))) throw new Error(`Choose from: ${Object.keys(specs).join(' ')}`);
const template = await readFile(path.join(here, 'template.html'), 'utf8');

const drop = (h, k) => LEG[0] * Math.cos(h) + LEG[1] * Math.cos(h - k);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sample = (seconds, fps = 30) => Array.from({ length: Math.round(seconds * fps) + 1 }, (_, i) => i / fps);

// Longest run, in seconds, of consecutive samples in [from, to] whose key does not change.
function longestHold(states, times, key, from = 0, to = Infinity) {
  let run = 0, best = 0, last = null;
  for (let i = 0; i < states.length; i++) {
    if (times[i] < from || times[i] > to) continue;
    const k = JSON.stringify(key(states[i]));
    if (k === last) run++; else { run = 0; last = k; }
    best = Math.max(best, run);
  }
  return best / 30;
}
const at = (states, t) => states[Math.round(t * 30)];
const check = (name, pass, detail) => ({ name, pass: !!pass, detail });

function checkWalk(states, times) {
  const footGap = Math.max(...states.map(s => Math.abs(Math.max(s.y + drop(s.hipF, s.kfF), s.y + drop(s.hipN, s.kfN)) - 430)));
  const hips = states.map(s => s.hipF);
  const range = Math.max(...hips) - Math.min(...hips);
  const crossings = [];
  for (let i = 1; i < hips.length; i++) if (hips[i - 1] < 0 && hips[i] >= 0) crossings.push(times[i]);
  const periods = crossings.slice(1).map((t, i) => t - crossings[i]);
  const period = periods.reduce((a, b) => a + b, 0) / periods.length;
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const armF = states.map(s => s.armF[0]), armN = states.map(s => s.armN[0]);
  const mf = mean(armF), mn = mean(armN);
  const corr = armF.reduce((acc, v, i) => acc + (v - mf) * (armN[i] - mn), 0) / Math.sqrt(armF.reduce((acc, v) => acc + (v - mf) ** 2, 0) * armN.reduce((acc, v) => acc + (v - mn) ** 2, 0));
  const knee = Math.max(...states.map(s => Math.max(s.kfF, s.kfN)));
  return [
    check('feet stay on the ground', footGap < .5, `largest gap from ground ${footGap.toFixed(3)} px`),
    check('hip swing covers a full stride', range >= .7, `hip range ${range.toFixed(2)} rad`),
    check('gait period matches the authored cycle', Math.abs(period - .95) <= .05, `period ${period.toFixed(3)} s`),
    check('arms swing opposite the legs', corr <= -.9, `arm correlation ${corr.toFixed(2)}`),
    check('knee flexes during swing', knee >= .6, `peak knee ${knee.toFixed(2)} rad`),
    check('no hold longer than 0.1 s', longestHold(states, times, s => [s.hipF, s.kfF, s.hipN, s.kfN, s.armF, s.armN, s.y]) <= .1,
      `longest hold ${longestHold(states, times, s => [s.hipF, s.kfF, s.hipN, s.kfN, s.armF, s.armN, s.y]).toFixed(2)} s`),
  ];
}

function checkPress(states, times) {
  const hand = t => at(states, t).hand;
  const approach = dist(hand(.8), BTN);
  const retreat = dist(hand(3), hand(0));
  const depth = Math.max(...states.filter(s => s.t >= .9 && s.t <= 1.2).map(s => s.press));
  const lamp = at(states, 1.4).lit, lampEnd = at(states, 3).lit;
  const key = s => [s.hand, s.elbow];
  const hold = longestHold(states, times, key, 0, 2.5);
  return [
    check('hand reaches the button', approach <= 14, `hand ${approach.toFixed(1)} px from the button at 0.8 s`),
    check('finger depresses the button', depth >= .9, `peak press ${depth.toFixed(2)}`),
    check('lamp lights and stays lit', lamp >= .99 && lampEnd >= .99, `lit ${lamp.toFixed(2)} at 1.4 s, ${lampEnd.toFixed(2)} at 3 s`),
    check('arm returns to rest', retreat <= 10, `hand ${retreat.toFixed(1)} px from its start at 3 s`),
    check('no hold longer than 0.1 s during the action', hold <= .1, `longest hold ${hold.toFixed(2)} s`),
  ];
}

function checkDoors(states, times) {
  const opens = states.map(s => s.open);
  const monotonic = opens.every((v, i) => i === 0 || v >= opens[i - 1] - 1e-9);
  const hold = longestHold(states, times, s => [s.open], .35, 2.2);
  const end = at(states, 3);
  return [
    check('doors open monotonically', monotonic, monotonic ? 'monotonic' : 'reversed at some sample'),
    check('doors are fully open by 2.2 s', Math.abs(at(states, 2.2).open - 1) < .01, `open ${at(states, 2.2).open.toFixed(3)} at 2.2 s`),
    check('panels travel their full distance', Math.abs(end.travel - 178) < .5, `travel ${end.travel.toFixed(1)}`),
    check('no hold longer than 0.1 s while opening', hold <= .1, `longest hold ${hold.toFixed(2)} s`),
    check('floor indicator changes 2 to 3', at(states, .5).floor === 2 && at(states, .7).floor === 3, 'floor 2 before 0.6 s, 3 after'),
  ];
}

const browser = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const out = path.join(root, 'motion', 'results');
await mkdir(out, { recursive: true });
let failures = 0;
try {
  for (const name of names) {
    const spec = specs[name];
    const slug = name.replace(':', '-');
    const project = path.join(root, '.runs', 'rig', slug);
    await mkdir(project, { recursive: true });
    const data = JSON.stringify(spec).replaceAll('<', '\\u003c');
    await writeFile(path.join(project, 'index.html'),
      template.replaceAll('__DURATION__', String(spec.seconds)).replace('__DATA__', `<script id="config" type="application/json">${data}</script>`));
    await copyFile(sceneSource, path.join(project, 'scene.js'));
    await copyFile(path.join(root, 'node_modules/gsap/dist/gsap.min.js'), path.join(project, 'gsap.min.js'));
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(project, 'index.html')).href);
    const times = sample(spec.seconds);
    const states = await page.evaluate(ts => ts.map(t => window.__rigState(t)), times);
    await page.close();
    if (errors.length) throw new Error(`${name}: ${errors.join('; ')}`);
    const checks = spec.id === 'walk' ? checkWalk(states, times) : spec.id === 'press' ? checkPress(states, times) : checkDoors(states, times);
    const pass = checks.every(c => c.pass);
    if (!pass) failures++;
    const result = { name, ...spec, samples: times.length, pass, checks, verifiedFrom: 'per-frame rig state (window.__rigState), 30 fps' };
    await writeFile(path.join(out, `rig-${slug}.json`), JSON.stringify(result, null, 2) + '\n');
    console.log(`${name.padEnd(12)} ${pass ? 'PASS' : 'FAIL'}  ${checks.filter(c => !c.pass).map(c => c.name + ' (' + c.detail + ')').join('; ') || 'all checks pass'}`);
  }
} finally {
  await browser.close();
}
process.exitCode = failures ? 1 : 0;
