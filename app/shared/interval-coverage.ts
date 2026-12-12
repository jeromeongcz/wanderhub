// Phase 9: which keyframe pictures a shot still needs. A keyframe sits between two intervals of its shot: the one before it and
// the one after it. Native animation needs a keyframe picture wherever it meets native animation, so a keyframe is covered only
// when the intervals on both sides of it are played by approved clips. The opening (index 0) is never covered by this rule.

/** `active[i]` says whether the interval starting at keyframe i (the opening for i = 0) is played by an approved clip. */
export function keyframeCovered(active: readonly boolean[], index: number): boolean {
  return index >= 1 && index < active.length && active[index - 1] === true && active[index] === true;
}
