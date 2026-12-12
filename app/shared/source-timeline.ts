// Phase 8: one timeline model for what a shot shows at each time. A segment is an approved clip that owns its interval;
// the time between segments is native animation (or whatever the shot's native picture is). Pure: no export, no preview.
// Times are seconds from the shot's start. Boundaries are frame aligned at the output rate.

export type ClipSegment = {candidateId: string; start: number; end: number; trimStart: number};
export type SourceTimeline = {seconds: number; fps: number; segments: ClipSegment[]};
export type SourceAt =
  | {kind: 'clip'; candidateId: string; sourceSeconds: number}
  | {kind: 'native'};

const EPS = 1e-6;

/** Problems that would make the timeline wrong. An empty list means the timeline can be used. */
export function validateTimeline(t: SourceTimeline): string[] {
  const problems: string[] = [];
  if (!(t.seconds > 0)) problems.push('The shot has no length.');
  if (!(t.fps === 24 || t.fps === 30)) problems.push('The output rate must be 24 or 30 fps.');
  const frame = (x: number) => Math.abs(x * t.fps - Math.round(x * t.fps)) < 1e-4;
  for (const s of t.segments) {
    if (!(s.start >= -EPS) || !(s.end > s.start)) problems.push(`A clip must end after it starts (${s.start}–${s.end} s).`);
    if (s.end > t.seconds + EPS) problems.push(`A clip runs past the end of the shot (${s.end} s of ${t.seconds} s).`);
    if (!(s.trimStart >= -EPS)) problems.push('A clip starts before its first frame.');
    if (!frame(s.start) || !frame(s.end) || !frame(s.trimStart)) problems.push(`A clip boundary is not on a frame at ${t.fps} fps.`);
  }
  const sorted = [...t.segments].sort((a, b) => a.start - b.start);
  sorted.slice(1).forEach((s, i) => {
    const prev = sorted[i];
    if (prev && s.start < prev.end - EPS) problems.push(`Two clips overlap at ${s.start} s.`);
  });
  return problems;
}

/** The source shown at a shot time. A clip shows the frame at or before the time (the frame rule used by export), and holds
 * its last frame at its end. Outside every clip the shot shows its native animation. */
export function sourceAt(t: SourceTimeline, time: number): SourceAt {
  const at = Math.min(Math.max(0, time), Math.max(0, t.seconds - EPS));
  const s = t.segments.find(x => at + EPS >= x.start && at < x.end - EPS) ?? null;
  if (!s) return {kind: 'native'};
  const frames = Math.floor((at - s.start) * t.fps + 1e-7);
  const lastFrame = Math.max(0, Math.round((s.end - s.start) * t.fps) - 1);
  return {kind: 'clip', candidateId: s.candidateId, sourceSeconds: s.trimStart + Math.min(frames, lastFrame) / t.fps};
}

export type Boundary = {at: number; from: 'native' | 'clip'; to: 'native' | 'clip'; guidance: string};

/** The media boundaries of a timeline, with the review guidance the plan asks for. The notes describe what to check; they do
 * not claim that the two sides match, because technical metadata alone cannot show visual continuity. */
export function boundaries(t: SourceTimeline): Boundary[] {
  const sorted = [...t.segments].sort((a, b) => a.start - b.start);
  const out: Boundary[] = [];
  const check = 'Check identity, pose, framing and environment across this boundary; the timing alone does not show continuity.';
  for (const s of sorted) {
    if (s.start > EPS) out.push({at: s.start, from: 'native', to: 'clip', guidance: `Native animation to video. ${check}`});
    else out.push({at: 0, from: 'clip', to: 'clip', guidance: `Video starts the shot. ${check}`});
    if (s.end < t.seconds - EPS) out.push({at: s.end, from: 'clip', to: 'native', guidance: `Video to native animation. ${check}`});
  }
  const merged: Boundary[] = [];
  for (const b of out.sort((a, b) => a.at - b.at)) if (!merged.some(m => Math.abs(m.at - b.at) < EPS && m.from === b.from && m.to === b.to)) merged.push(b);
  return merged;
}
