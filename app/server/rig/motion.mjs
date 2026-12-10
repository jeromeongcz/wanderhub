// Procedural rig motion for production shots (CR-007). The kinematics are ported from the Phase 0 prototype
// benchmarks/phase0/motion/scene.js, with the same numbers, so the production layers match the verified prototype.
// Coordinates are logical (960 x 540). A layer holds drawing primitives only: no background, no text.
// Each function returns {subject, props, state}; subject is the moving person, props are doors, panels and lights.

export const LOGICAL = {width: 960, height: 540};
export const GROUND = 430;
const tau = Math.PI * 2;
const LEG = [52, 50], ARM = [40, 36], TORSO = 64;
const BODY = '#1b2631', FAR = '#0f161e';
export const WALK_T = 0.95, WALK_X = 430;
export const BTN = [364, 292], REST = [318, 372];
export const DOOR_OPENING = {x: 300, y: 150, w: 360, h: 280};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

// Two-bone chain from a fixed root toward a target (elbow bent downward). Unreachable targets clamp.
export function chain(root, tx, ty, l1, l2) {
  const dx = tx - root[0], dy = ty - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = base + a;
  return [root, [root[0] + l1 * Math.cos(ang), root[1] + l1 * Math.sin(ang)],
    [root[0] + d * Math.cos(base), root[1] + d * Math.sin(base)]];
}
// Angle form: a1 from vertical downward, positive toward +x (facing right).
export function swing(root, a1, a2) {
  const e = [root[0] + ARM[0] * Math.sin(a1), root[1] + ARM[0] * Math.cos(a1)];
  return [root, e, [e[0] + ARM[1] * Math.sin(a2), e[1] + ARM[1] * Math.cos(a2)]];
}
function legPts(x, y, hip, kf) {
  const k = [x + LEG[0] * Math.sin(hip), y + LEG[0] * Math.cos(hip)];
  const sa = hip - kf;
  return [[x, y], k, [k[0] + LEG[1] * Math.sin(sa), k[1] + LEG[1] * Math.cos(sa)]];
}
export function drop(hip, kf) { return LEG[0] * Math.cos(hip) + LEG[1] * Math.cos(hip - kf); }

const bone = (pts, w, color) => pts.slice(1).map((b, i) => ({kind: 'capsule', a: pts[i], b, w, color}));

// One person silhouette as primitives, drawn in the prototype's order: far limbs, torso, head, near limbs.
export function personPrimitives(o) {
  const sh = [o.x + TORSO * Math.sin(o.lean), o.y - TORSO * Math.cos(o.lean)];
  const farLeg = legPts(o.x, o.y, ...o.farLeg), nearLeg = legPts(o.x, o.y, ...o.nearLeg);
  return [
    ...bone(farLeg, 12, FAR), ...bone([farLeg[2], [farLeg[2][0] + 15, farLeg[2][1]]], 8, FAR),
    ...bone(o.farArm(sh), 9, FAR),
    ...bone([[o.x, o.y], sh], 24, BODY),
    {kind: 'disc', c: [sh[0] + 3, sh[1] - 19], r: 13, color: BODY},
    ...bone(nearLeg, 12, BODY), ...bone([nearLeg[2], [nearLeg[2][0] + 15, nearLeg[2][1]]], 8, BODY),
    ...bone(o.nearArm(sh), 9, BODY),
  ];
}

/* ---------- 1. Walking: continuous gait cycle. The world behind is artwork, so only the walker is a layer. ---------- */
export function walkState(t) {
  const phi = tau * t / WALK_T;
  const knee = p => 0.06 + 0.85 * Math.pow(Math.max(0, Math.cos(p)), 4);
  const hipF = 0.42 * Math.sin(phi), hipN = -hipF;
  const kfF = knee(phi), kfN = knee(phi + Math.PI);
  const y = GROUND - Math.max(drop(hipF, kfF), drop(hipN, kfN));
  const s = Math.sin(phi);
  return {t, x: WALK_X, y, lean: .03, hipF, kfF, hipN, kfN, armF: [-.4 * s, -.4 * s + .35], armN: [.4 * s, .4 * s + .35]};
}
export function walkLayers(t) {
  const st = walkState(t);
  const subject = personPrimitives({
    x: st.x, y: st.y, lean: st.lean,
    farLeg: [st.hipF, st.kfF], nearLeg: [st.hipN, st.kfN],
    farArm: sh => swing([sh[0] - 2, sh[1] + 6], st.armF[0], st.armF[1]),
    nearArm: sh => swing([sh[0] + 3, sh[1] + 6], st.armN[0], st.armN[1]),
  });
  return {subject, props: [], state: st};
}

/* ---------- 2. Button press: the arm reaches with IK, the finger presses, the lamp responds ---------- */
export function pressState(t) {
  const press = smooth(.95, 1.05, t) * (1 - smooth(1.12, 1.3, t));
  const lit = smooth(1.12, 1.3, t);
  const u = clamp(smooth(.1, .8, t) - smooth(1.45, 2.5, t));
  const target = [lerp(REST[0], BTN[0] - 9, u) + 4 * press, lerp(REST[1], BTN[1] + 2, u) - 14 * Math.sin(Math.PI * u)];
  const lean = .01 * Math.sin(t * 2.2);
  const y = GROUND - drop(.02, .02);
  const shoulder = [300 + TORSO * Math.sin(lean), y - TORSO * Math.cos(lean)];
  const arm = chain([shoulder[0] + 3, shoulder[1] + 6], target[0], target[1], ARM[0], ARM[1]);
  return {t, press, lit, u, target, shoulder, elbow: arm[1], hand: arm[2], lean, y};
}
export function pressLayers(t) {
  const st = pressState(t);
  const props = [
    {kind: 'rect', x: 344, y: 196, w: 56, h: 204, r: 6, fill: '#d8dde0'},
    {kind: 'rect', x: 344, y: 196, w: 56, h: 204, r: 6, stroke: '#8e979d', strokeW: 2},
    {kind: 'rect', x: 352, y: 210, w: 40, h: 24, r: 3, fill: '#0d1418'},
  ];
  if (st.lit > 0) props.push({kind: 'glow', c: BTN, r: 34, color: '#ffcd78', alpha: .75 * st.lit});
  props.push({kind: 'disc', c: [BTN[0], BTN[1] + 2 * st.press], r: 8, color: st.lit > .5 ? '#ffe2a0' : '#b8463c'});
  const subject = personPrimitives({
    x: 300, y: st.y, lean: st.lean,
    farLeg: [.02, .02], nearLeg: [-.02, .02],
    farArm: s => swing([s[0] - 2, s[1] + 6], -.08, -.02),
    nearArm: s => chain([s[0] + 3, s[1] + 6], st.target[0], st.target[1], ARM[0], ARM[1]),
  });
  return {subject, props, state: st};
}

/* ---------- 3. Elevator doors: the panels travel on a timed ease while the cabin light spills out ---------- */
export function doorsState(t) {
  const open = smooth(.35, 2.2, t);
  return {t, open, travel: 178 * open, floor: t < .6 ? 2 : 3};
}
export function doorsLayers(t) {
  const st = doorsState(t), o = DOOR_OPENING;
  const props = [
    {kind: 'rect', x: o.x, y: o.y, w: o.w, h: o.h, vgrad: ['#fff4d8', '#f0c27a'], clip: o},
    {kind: 'glow', c: [480, GROUND], r: 260, color: '#ffdc96', alpha: .45 * st.open, clip: {x: 160, y: GROUND - 40, w: 640, h: 120}},
    {kind: 'rect', x: o.x - st.travel, y: o.y, w: 180, h: o.h, hgrad: ['#d3d8dc', '#9aa3a9', '#c4cacf'], clip: o},
    {kind: 'rect', x: o.x - st.travel + 4, y: o.y + 4, w: 172, h: o.h - 8, stroke: '#6f777d', strokeW: 2, clip: o},
    {kind: 'rect', x: 480 + st.travel, y: o.y, w: 180, h: o.h, hgrad: ['#d3d8dc', '#9aa3a9', '#c4cacf'], clip: o},
    {kind: 'rect', x: 480 + st.travel + 4, y: o.y + 4, w: 172, h: o.h - 8, stroke: '#6f777d', strokeW: 2, clip: o},
    {kind: 'rect', x: 292, y: 142, w: 376, h: 296, stroke: '#3d3a35', strokeW: 10},
  ];
  return {subject: [], props, state: st};
}

const LAYERS = {walk: walkLayers, press: pressLayers, doors: doorsLayers};
export const RIG_KINDS = Object.keys(LAYERS);
export function rigLayers(kind, t) {
  const layer = LAYERS[kind];
  if (!layer) throw new Error('Unknown rig motion: ' + kind);
  return layer(t);
}
