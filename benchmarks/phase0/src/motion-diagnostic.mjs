// DIAGNOSTIC ONLY, not a motion quality gate. Phase 5 measured its limits (see MOTION-FEASIBILITY.md).
// Per tile, compare the current grayscale frame with the previous one unshifted and shifted by up to maxShift pixels.
// A "displaced" transition is one where a tile matches a shifted copy of the previous frame clearly better than no shift.
// It detects translation (for example a scrolling background). It does NOT validate articulated limbs, rotation or
// occlusion (a door opening, an arm turning), and a blend can look like none of these. Do not use it to accept or reject shots.

export const PROXY = { width: 192, height: 108, cols: 4, rows: 4 };
export const LIMITS = { minTileChange: 1.5, maxShift: 6, displacedRatio: 0.5 };

// Mean absolute difference of one tile between cur and prev shifted by (dx, dy). Out-of-frame pixels are skipped.
function tileError(prev, cur, width, height, x0, y0, x1, y1, dx, dy) {
  let sum = 0, count = 0;
  for (let y = y0; y < y1; y++) {
    const py = y + dy;
    if (py < 0 || py >= height) continue;
    for (let x = x0; x < x1; x++) {
      const px = x + dx;
      if (px < 0 || px >= width) continue;
      sum += Math.abs(cur[y * width + x] - prev[py * width + px]);
      count++;
    }
  }
  return count ? sum / count : Infinity;
}

// Per tile: the unshifted change and the best shift when it beats no shift.
export function tileMotion(prev, cur, { width = PROXY.width, height = PROXY.height, cols = PROXY.cols, rows = PROXY.rows, maxShift = LIMITS.maxShift } = {}) {
  const tiles = [];
  const tw = width / cols, th = height / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = Math.round(c * tw), x1 = Math.round((c + 1) * tw), y0 = Math.round(r * th), y1 = Math.round((r + 1) * th);
    const still = tileError(prev, cur, width, height, x0, y0, x1, y1, 0, 0);
    let best = still, shift = [0, 0];
    for (let dy = -maxShift; dy <= maxShift; dy++) for (let dx = -maxShift; dx <= maxShift; dx++) {
      if (dx === 0 && dy === 0) continue;
      const e = tileError(prev, cur, width, height, x0, y0, x1, y1, dx, dy);
      if (e < best) { best = e; shift = [dx, dy]; }
    }
    tiles.push({ change: still, best, shift });
  }
  return tiles;
}

// none: no tile changed enough. displaced: a changed tile matches a shifted copy well. blend: changed, no displacement.
export function classifyTransition(tiles, limits = LIMITS) {
  const changed = tiles.filter(t => t.change >= limits.minTileChange);
  if (!changed.length) return 'none';
  const displaced = changed.filter(t => (t.shift[0] !== 0 || t.shift[1] !== 0) && t.best <= limits.displacedRatio * t.change);
  return displaced.length ? 'displaced' : 'blend';
}

// Classify every transition of a raw grayscale sequence of PROXY frames.
export function classifySequence(raw, n = PROXY.width * PROXY.height) {
  const kinds = [];
  for (let i = n; i + n <= raw.length; i += n) kinds.push(classifyTransition(tileMotion(raw.subarray(i - n, i), raw.subarray(i, i + n))));
  const total = kinds.length || 1;
  const share = kind => kinds.filter(k => k === kind).length / total;
  return { transitions: kinds.length, shares: { none: share('none'), displaced: share('displaced'), blend: share('blend') }, kinds };
}
