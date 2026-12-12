// Phase 8 step 2: a window of a shot's timeline. A track or cue that lies in shot time is trimmed to the window and moved to
// window time. Pure: the export uses it for sequence audio and subtitles of a windowed scene.

export type WindowedTrack = {start: number; offset: number; duration: number};

/** Where a track sits in shot time ([start, start+duration), with media starting at offset) inside the window [from, from+length).
 * Null when the track does not overlap the window. */
export function windowTrack(t: WindowedTrack, from: number, length: number): WindowedTrack | null {
  const a = Math.max(t.start, from), b = Math.min(t.start + t.duration, from + length);
  if (!(b - a > 1e-6)) return null;
  return {start: a - from, offset: t.offset + (a - t.start), duration: b - a};
}

/** The part of a shot-time cue inside the window, in window time. Null when the cue is outside it. */
export function windowCue(c: {start: number; end: number}, from: number, length: number): {start: number; end: number} | null {
  const a = Math.max(c.start, from), b = Math.min(c.end, from + length);
  if (!(b - a > 1e-6)) return null;
  return {start: a - from, end: b - from};
}
