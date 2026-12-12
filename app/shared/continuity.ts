// Phase 8 continuity review (8.5) and simultaneous movement notes (8.4). Pure: these notes come from the plan, not from a visual
// check. They say what to look at; they never say that two sides match.

export const continuityGuidance = 'Check identity, pose, framing and environment across this boundary. No visual comparison was run; these notes come from the plan.';

export type PictureSide = {identities: string[]; framing: string};

/** What the plan says changes between two pictures: visible subjects and framing. Empty when the plan says nothing changes. */
export function pictureChanges(from: PictureSide, to: PictureSide): string[] {
  const notes: string[] = [];
  const a = [...new Set(from.identities)], b = [...new Set(to.identities)];
  const same = [...a].sort().join('|') === [...b].sort().join('|');
  if (a.length && b.length && !same) notes.push(`Visible subjects change: ${a.join(', ')} to ${b.join(', ')}.`);
  const f = from.framing.trim().toLowerCase(), t = to.framing.trim().toLowerCase();
  if (f && t && f !== t) notes.push(`Framing changes: “${from.framing.trim()}” to “${to.framing.trim()}”.`);
  return notes;
}

/** The label of a boundary by what sits on each side. */
export function boundaryLabel(from: 'native' | 'clip', to: 'native' | 'clip', atStart: boolean, opening: boolean): string {
  if (from === 'clip' && to === 'clip') return 'Video to video';
  if (from === 'native' && to === 'clip') return opening && atStart ? 'Opening image to video' : 'Keyframe image to video';
  if (from === 'clip' && to === 'native') return 'Video to keyframe image';
  return 'Native animation';
}

/** Simultaneous movement (8.4): an interval clip carries its own motion, so the native camera is off while it plays. */
export const clipMovementNote = 'While an interval clip plays, native camera effects are off: any camera movement must already be in the video.';
