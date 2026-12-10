/**
 * Derived scene status from records the app already keeps (CR-012). No new approval step is added.
 * Reference, motion and audio readiness are not derived yet; they belong to the artwork and motion checks.
 */
export function sceneStatus(scene:{planned:boolean;approved?:boolean},shots:{approved?:boolean}[],composed:boolean):string{
  if(!scene.planned)return 'Not planned';
  if(!scene.approved)return 'Planning complete';
  if(shots.some(q=>!q.approved))return 'Artwork pending';
  return composed?'Completed':'Ready for review';
}
