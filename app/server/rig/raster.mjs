// Rasterizes rig primitives (app/server/rig/motion.mjs) into straight-alpha RGBA, one layer per frame.
// Anti-aliasing is one pixel wide. Primitives composite in order, like the canvas in the Phase 0 prototype.
import {encodePng} from '../imagegen/matte.mjs';
import {LOGICAL, rigLayers} from './motion.mjs';

const hex = c => {
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(x => x / 255);
};
const clamp01 = x => Math.min(1, Math.max(0, x));
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);

// Parses colours once per primitive, so the per-pixel work is arithmetic only.
function prepare(prim) {
  const p = {...prim};
  if (p.kind === 'glow') p.rgb = hex(p.color);
  else if (p.stroke) p.rgb = hex(p.stroke);
  else if (p.vgrad) p.stops = [[0, hex(p.vgrad[0])], [1, hex(p.vgrad[1])]];
  else if (p.hgrad) p.stops = [[0, hex(p.hgrad[0])], [.5, hex(p.hgrad[1])], [1, hex(p.hgrad[2])]];
  else p.rgb = hex(p.color ?? p.fill ?? '#000000');
  return p;
}

// Colour at a fraction along prepared stops.
function stopColor(stops, u) {
  if (u <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    if (u <= p1) { const [p0, c0] = stops[i - 1]; return mix(c0, c1, (u - p0) / (p1 - p0)); }
  }
  return stops.at(-1)[1];
}

// Signed distance (logical units) from a point to a primitive's shape; negative inside.
function distance(prim, px, py) {
  if (prim.kind === 'capsule') {
    const [ax, ay] = prim.a, [bx, by] = prim.b;
    const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy;
    const u = len2 ? clamp01(((px - ax) * vx + (py - ay) * vy) / len2) : 0;
    return Math.hypot(px - (ax + vx * u), py - (ay + vy * u)) - prim.w / 2;
  }
  if (prim.kind === 'disc') return Math.hypot(px - prim.c[0], py - prim.c[1]) - prim.r;
  if (prim.kind === 'rect') {
    const r = prim.r ?? 0;
    const cx = prim.x + prim.w / 2, cy = prim.y + prim.h / 2;
    const qx = Math.abs(px - cx) - (prim.w / 2 - r), qy = Math.abs(py - cy) - (prim.h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  }
  throw new Error('No distance for ' + prim.kind);
}

function bounds(prim) {
  if (prim.kind === 'capsule') {
    const r = prim.w / 2;
    return [Math.min(prim.a[0], prim.b[0]) - r, Math.min(prim.a[1], prim.b[1]) - r, Math.max(prim.a[0], prim.b[0]) + r, Math.max(prim.a[1], prim.b[1]) + r];
  }
  if (prim.kind === 'disc') return [prim.c[0] - prim.r, prim.c[1] - prim.r, prim.c[0] + prim.r, prim.c[1] + prim.r];
  if (prim.kind === 'glow') return [prim.c[0] - prim.r, prim.c[1] - prim.r, prim.c[0] + prim.r, prim.c[1] + prim.r];
  return [prim.x - 1, prim.y - 1, prim.x + prim.w + 1, prim.y + prim.h + 1];
}

// Colour and coverage of one prepared primitive at one logical point; null when the point is not covered.
function sample(prim, px, py, pixel) {
  const c = prim.clip;
  if (c && (px < c.x || py < c.y || px > c.x + c.w || py > c.y + c.h)) return null;
  if (prim.kind === 'glow') {
    const alpha = prim.alpha * clamp01(1 - Math.hypot(px - prim.c[0], py - prim.c[1]) / prim.r);
    return alpha > 0 ? {rgb: prim.rgb, alpha} : null;
  }
  const d = distance(prim, px, py);
  if (prim.stroke) {
    const alpha = clamp01(0.5 - (Math.abs(d) - prim.strokeW / 2) / pixel);
    return alpha > 0 ? {rgb: prim.rgb, alpha} : null;
  }
  const alpha = clamp01(0.5 - d / pixel);
  if (alpha <= 0) return null;
  let rgb = prim.rgb;
  if (prim.stops) {
    const u = prim.vgrad ? (py - prim.y) / prim.h : (px - prim.x) / prim.w;
    rgb = stopColor(prim.stops, u);
  }
  return {rgb, alpha};
}

/**
 * Draws primitives into a transparent RGBA buffer. Logical coordinates scale uniformly to the buffer width.
 * Returns {width, height, rgba} with straight (non-premultiplied) alpha.
 */
export function rasterize(primitives, {width, height}) {
  const scale = width / LOGICAL.width, pixel = 1 / scale;
  const out = new Float64Array(width * height * 4);
  for (const raw of primitives) {
    const prim = prepare(raw);
    const [x0, y0, x1, y1] = bounds(prim);
    const ix0 = Math.max(0, Math.floor(x0 * scale)), iy0 = Math.max(0, Math.floor(y0 * scale));
    const ix1 = Math.min(width - 1, Math.ceil(x1 * scale)), iy1 = Math.min(height - 1, Math.ceil(y1 * scale));
    for (let y = iy0; y <= iy1; y++) {
      for (let x = ix0; x <= ix1; x++) {
        const hit = sample(prim, (x + .5) / scale, (y + .5) / scale, pixel);
        if (!hit) continue;
        const i = (y * width + x) * 4;
        const sa = hit.alpha, da = out[i + 3];
        const oa = sa + da * (1 - sa);
        if (oa <= 0) continue;
        for (let k = 0; k < 3; k++) out[i + k] = (hit.rgb[k] * sa + out[i + k] * da * (1 - sa)) / oa;
        out[i + 3] = oa;
      }
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < out.length; i++) rgba[i] = Math.round(clamp01(out[i]) * 255);
  return {width, height, rgba};
}

export function layerPng(primitives, size) {
  return encodePng(rasterize(primitives, size));
}

/**
 * One transparent PNG per frame, at the clip's frame rate. Frame i is drawn at time i / fps, so the motion is continuous
 * at playback speed. Nothing is interpolated between keyframes.
 */
export function renderRigFrames(kind, {seconds, fps = 30, width = 1280, height = 720}) {
  const count = Math.round(seconds * fps), frames = [];
  for (let i = 0; i < count; i++) {
    const layer = rigLayers(kind, i / fps);
    frames.push(layerPng([...layer.props, ...layer.subject], {width, height}));
  }
  return frames;
}
