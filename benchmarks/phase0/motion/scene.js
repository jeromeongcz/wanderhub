/* Phase 0 motion feasibility: procedural rigs and mechanical motion on synthetic shapes.
   No provider assets, no raster artwork. Driven by the same paused GSAP clock as src/scene.js. */
const spec = JSON.parse(document.getElementById('config').textContent);
const c = document.getElementById('frame').getContext('2d', {alpha: false});
const W = 960, H = 540, GROUND = 430, tau = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const LEG = [52, 50], ARM = [40, 36], TORSO = 64;
const BODY = '#1b2631', FAR = '#0f161e';

function bone(pts, w, col) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function disc(x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, tau); c.fillStyle = col; c.fill(); }

// Two-bone chain from a fixed root toward a target (elbow bent downward). Unreachable targets clamp.
function chain(root, tx, ty, l1, l2) {
  const dx = tx - root[0], dy = ty - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = base + a;
  return [root, [root[0] + l1 * Math.cos(ang), root[1] + l1 * Math.sin(ang)],
    [root[0] + d * Math.cos(base), root[1] + d * Math.sin(base)]];
}
// Angle form: a1 from vertical downward, positive toward +x (facing right).
function swing(root, a1, a2) {
  const e = [root[0] + ARM[0] * Math.sin(a1), root[1] + ARM[0] * Math.cos(a1)];
  return [root, e, [e[0] + ARM[1] * Math.sin(a2), e[1] + ARM[1] * Math.cos(a2)]];
}
function legPts(x, y, hip, kf) {
  const k = [x + LEG[0] * Math.sin(hip), y + LEG[0] * Math.cos(hip)];
  const sa = hip - kf;
  return [[x, y], k, [k[0] + LEG[1] * Math.sin(sa), k[1] + LEG[1] * Math.cos(sa)]];
}
function drop(hip, kf) { return LEG[0] * Math.cos(hip) + LEG[1] * Math.cos(hip - kf); }

// One person silhouette. Far limbs are darker; the near side is the acting side.
function person(o) {
  const sh = [o.x + TORSO * Math.sin(o.lean), o.y - TORSO * Math.cos(o.lean)];
  const farLeg = legPts(o.x, o.y, ...o.farLeg), nearLeg = legPts(o.x, o.y, ...o.nearLeg);
  bone(farLeg, 12, FAR); bone([farLeg[2], [farLeg[2][0] + 15, farLeg[2][1]]], 8, FAR);
  bone(o.farArm(sh), 9, FAR);
  bone([[o.x, o.y], sh], 24, BODY);
  disc(sh[0] + 3, sh[1] - 19, 13, BODY);
  bone(nearLeg, 12, BODY); bone([nearLeg[2], [nearLeg[2][0] + 15, nearLeg[2][1]]], 8, BODY);
  bone(o.nearArm(sh), 9, BODY);
}

/* ---------- 1. Walking: continuous gait cycle, world scrolls under planted feet ---------- */
const WALK_T = 0.95, WALK_V = 180;
function walkWorld(t) {
  const off = WALK_V * t;
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#2b3b55'); sky.addColorStop(.6, '#c98d6c'); sky.addColorStop(1, '#ecc596');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const P = 260;
  for (let i = -1; i < 5; i++) {
    const x = i * P - (off * .25) % P;
    c.beginPath(); c.moveTo(x, GROUND); c.quadraticCurveTo(x + 120, GROUND - 170, x + 250, GROUND);
    c.fillStyle = '#5a5a6e'; c.fill();
  }
  const Q = 150;
  for (let i = -1; i < 8; i++) {
    const x = i * Q - off % Q;
    c.beginPath(); c.moveTo(x, GROUND); c.quadraticCurveTo(x + 40, GROUND - 60, x + 80, GROUND);
    c.fillStyle = '#3b4a3c'; c.fill();
  }
  c.fillStyle = '#5d5846'; c.fillRect(0, GROUND, W, H - GROUND);
  c.strokeStyle = '#7a7159'; c.lineWidth = 2;
  for (let k = -1; k < 12; k++) {
    const x = k * 96 - off % 96;
    c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x - 30, H); c.stroke();
  }
  c.beginPath(); c.moveTo(0, GROUND + .5); c.lineTo(W, GROUND + .5);
  c.strokeStyle = '#8a8068'; c.lineWidth = 3; c.stroke();
}
// Numeric rig state for one time. Drawing and the per-frame state read the same values.
function walkState(t) {
  const phi = tau * t / WALK_T;
  const knee = p => 0.06 + 0.85 * Math.pow(Math.max(0, Math.cos(p)), 4);
  const hipF = 0.42 * Math.sin(phi), hipN = -hipF;
  const kfF = knee(phi), kfN = knee(phi + Math.PI);
  const y = GROUND - Math.max(drop(hipF, kfF), drop(hipN, kfN));
  const s = Math.sin(phi);
  return { t, x: 430, y, lean: .03, hipF, kfF, hipN, kfN, armF: [-.4 * s, -.4 * s + .35], armN: [.4 * s, .4 * s + .35] };
}
function walkFigure(t) {
  const st = walkState(t);
  return {
    x: st.x, y: st.y, lean: st.lean,
    farLeg: [st.hipF, st.kfF], nearLeg: [st.hipN, st.kfN],
    farArm: sh => swing([sh[0] - 2, sh[1] + 6], st.armF[0], st.armF[1]),
    nearArm: sh => swing([sh[0] + 3, sh[1] + 6], st.armN[0], st.armN[1]),
  };
}

/* ---------- 2. Button press: arm reaches with IK, finger presses, lamp responds ---------- */
const BTN = [364, 292], REST = [318, 372];
// Numeric press state. The shoulder and root use the same formulas as person(), so the state matches what is drawn.
function pressState(t) {
  const press = smooth(.95, 1.05, t) * (1 - smooth(1.12, 1.3, t));
  const lit = smooth(1.12, 1.3, t);
  const u = clamp(smooth(.1, .8, t) - smooth(1.45, 2.5, t));
  const target = [lerp(REST[0], BTN[0] - 9, u) + 4 * press, lerp(REST[1], BTN[1] + 2, u) - 14 * Math.sin(Math.PI * u)];
  const lean = .01 * Math.sin(t * 2.2);
  const y = GROUND - drop(.02, .02);
  const shoulder = [300 + TORSO * Math.sin(lean), y - TORSO * Math.cos(lean)];
  const arm = chain([shoulder[0] + 3, shoulder[1] + 6], target[0], target[1], ARM[0], ARM[1]);
  return { t, press, lit, u, target, shoulder, elbow: arm[1], hand: arm[2], lean, y };
}
function pressFrame(t) {
  const st = pressState(t);
  const wall = c.createLinearGradient(0, 0, 0, GROUND);
  wall.addColorStop(0, '#c8b59c'); wall.addColorStop(1, '#8e7e6c');
  c.fillStyle = wall; c.fillRect(0, 0, W, GROUND);
  c.fillStyle = '#6e6255'; c.fillRect(0, GROUND, W, H - GROUND);
  c.beginPath(); c.roundRect(344, 196, 56, 204, 6); c.fillStyle = '#d8dde0'; c.fill();
  c.strokeStyle = '#8e979d'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.roundRect(352, 210, 40, 24, 3); c.fillStyle = '#0d1418'; c.fill();
  const lit = st.lit;
  c.font = 'bold 16px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = lit > .5 ? '#ffd27a' : '#5b6b74';
  c.fillText(lit > .5 ? '3' : '2', 372, 223);
  const press = st.press;
  if (lit > 0) {
    const g = c.createRadialGradient(BTN[0], BTN[1], 0, BTN[0], BTN[1], 34);
    g.addColorStop(0, `rgba(255,205,120,${.75 * lit})`); g.addColorStop(1, 'rgba(255,205,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(BTN[0], BTN[1], 34, 0, tau); c.fill();
  }
  disc(BTN[0], BTN[1] + 2 * press, 8, lit > .5 ? '#ffe2a0' : '#b8463c');
  person({
    x: 300, y: st.y, lean: st.lean,
    farLeg: [.02, .02], nearLeg: [-.02, .02],
    farArm: s => swing([s[0] - 2, s[1] + 6], -.08, -.02),
    nearArm: s => chain([s[0] + 3, s[1] + 6], st.target[0], st.target[1], ARM[0], ARM[1]),
  });
}
/* ---------- 3. Elevator doors: panels travel on a timed ease while the cabin light spills out ---------- */
function panel(x, y, w, h) {
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#d3d8dc'); g.addColorStop(.5, '#9aa3a9'); g.addColorStop(1, '#c4cacf');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.strokeStyle = '#6f777d'; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, w - 8, h - 8);
}
function doorsState(t) {
  const open = smooth(.35, 2.2, t);
  return { t, open, travel: 178 * open, floor: t < .6 ? 2 : 3 };
}
function doorsFrame(t) {
  const wall = c.createLinearGradient(0, 0, 0, GROUND);
  wall.addColorStop(0, '#a79a8a'); wall.addColorStop(1, '#746a5d');
  c.fillStyle = wall; c.fillRect(0, 0, W, GROUND);
  c.fillStyle = '#6e6255'; c.fillRect(0, GROUND, W, H - GROUND);
  const open = smooth(.35, 2.2, t);
  const inner = c.createLinearGradient(0, 150, 0, GROUND);
  inner.addColorStop(0, '#fff4d8'); inner.addColorStop(1, '#f0c27a');
  c.fillStyle = inner; c.fillRect(300, 150, 360, 280);
  const spill = c.createRadialGradient(480, GROUND, 0, 480, GROUND, 260);
  spill.addColorStop(0, `rgba(255,220,150,${.45 * open})`); spill.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = spill; c.fillRect(160, GROUND - 40, 640, 120);
  const travel = 178 * open;
  c.save(); c.beginPath(); c.rect(300, 150, 360, 280); c.clip();
  panel(300 - travel, 150, 180, 280);
  panel(480 + travel, 150, 180, 280);
  c.restore();
  c.strokeStyle = '#3d3a35'; c.lineWidth = 10; c.strokeRect(292, 142, 376, 296);
  c.beginPath(); c.roundRect(450, 104, 60, 30, 4); c.fillStyle = '#0d1418'; c.fill();
  c.font = 'bold 18px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = t < .6 ? '#5b6b74' : '#ffd27a';
  c.fillText(t < .6 ? '2' : '3', 480, 119);
}

/* ---------- dispatch: 'rig' is continuous; 'keys' holds keyframes and crossfades between them ---------- */
function frame(t) {
  if (spec.id === 'walk') { walkWorld(t); person(walkFigure(t)); }
  else if (spec.id === 'press') pressFrame(t);
  else doorsFrame(t);
}
function render(t) {
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.globalAlpha = 1;
  if (spec.mode === 'rig') { frame(t); return; }
  const step = spec.seconds / spec.keys;
  const k0 = Math.min(spec.keys - 1, Math.floor(t / step));
  const k1 = Math.min(spec.keys - 1, k0 + 1);
  frame(k0 * step);
  if (k1 !== k0) {
    c.globalAlpha = smooth(.5, 1, (t - k0 * step) / step);
    frame(k1 * step);
    c.globalAlpha = 1;
  }
}

/* Per-frame rig state for verification. Keys mode returns the same blend the frames show, so holds and crossfades are visible in the data. */
function sampleState(t) {
  if (spec.id === 'walk') return walkState(t);
  if (spec.id === 'press') return pressState(t);
  return doorsState(t);
}
function blendState(a, b, u) {
  if (typeof a === 'number') return lerp(a, b, u);
  if (Array.isArray(a)) return a.map((x, i) => blendState(x, b[i], u));
  if (a && typeof a === 'object') return Object.fromEntries(Object.keys(a).map(k => [k, blendState(a[k], b[k], u)]));
  return a;
}
function rigState(t) {
  if (spec.mode === 'rig') return sampleState(t);
  const step = spec.seconds / spec.keys;
  const k0 = Math.min(spec.keys - 1, Math.floor(t / step));
  const k1 = Math.min(spec.keys - 1, k0 + 1);
  const a = sampleState(k0 * step);
  if (k1 === k0) return a;
  return blendState(a, sampleState(k1 * step), smooth(.5, 1, (t - k0 * step) / step));
}
window.__rigState = rigState;

const clock = {t: 0};
window.__timelines = window.__timelines || {};
window.__timelines.motion = gsap.timeline({paused: true})
  .to(clock, {t: spec.seconds, duration: spec.seconds, ease: 'none', onUpdate: () => render(clock.t)}, 0);
render(0);
