import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sceneStatus } from '../shared/scene-status.ts';
export { sceneStatus };

/** One shot in the approved plan, as the Scene Production sheet lists it. */
export type NavigatorShot = { id: string; sceneId: string; sceneTitle: string; title: string; seconds: number; approved?: boolean };
/** One scene of the creative plan, planned or not (CR-012). */
export type NavigatorScene = { id: string; title: string; planned: boolean; approved?: boolean; seconds?: number };

/**
 * Scene Production's left navigator: every scene of the plan, including unplanned ones, with its status, shot count and length.
 * It changes only the scene and shot selection the workspace already uses; it does not edit the plan.
 */
export function SceneNavigator({ shots, scenes, composed = false, scene, shot, disabled, onScene, onShot }: {
  shots: NavigatorShot[]; scenes?: NavigatorScene[]; composed?: boolean; scene: string; shot: string; disabled: boolean;
  onScene: (sceneId: string) => void; onShot: (shotId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const planned: NavigatorScene[] = scenes ?? [...new Map<string, NavigatorScene>(shots.map(q => [q.sceneId, { id: q.sceneId, title: q.sceneTitle, planned: true, approved: true }])).values()];
  const groups = planned.map(s => {
    const own = shots.filter(q => q.sceneId === s.id);
    return { id: s.id, title: s.title, shots: own, status: sceneStatus(s, own, composed), seconds: s.seconds ?? own.reduce((sum, q) => sum + q.seconds, 0) };
  });
  return <nav className={'scene-navigator' + (open ? '' : ' is-collapsed')} aria-label="Scene navigator">
    <div className="scene-navigator-head">
      {open && <strong>Scenes</strong>}
      <button type="button" className="icon" aria-expanded={open} aria-controls="scene-navigator-list"
        aria-label={open ? 'Collapse scene list' : 'Expand scene list'} title={open ? 'Collapse scene list' : 'Expand scene list'}
        onClick={() => setOpen(value => !value)}>{open ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}</button>
    </div>
    {open && <div id="scene-navigator-list" className="scene-navigator-list">
      <button type="button" className="scene-nav-all" aria-pressed={!scene} disabled={disabled} onClick={() => onScene('')}>
        All scenes <small>{shots.length} {shots.length === 1 ? 'shot' : 'shots'}</small>
      </button>
      {groups.map((group, index) => <div key={group.id} className="scene-nav-scene">
        <button type="button" aria-pressed={scene === group.id} aria-label={`Open scene ${group.title}`} disabled={disabled} onClick={() => onScene(group.id)}>
          <span className="scene-nav-number">{index + 1}</span>
          <span><strong>{group.title}</strong><small>{group.shots.length} {group.shots.length === 1 ? 'shot' : 'shots'} · {group.seconds}s · {group.status}</small></span>
        </button>
        {scene === group.id && group.shots.length > 0 && <ol className="scene-nav-shots" aria-label={`Shots in ${group.title}`}>
          {group.shots.map((q, position) => <li key={q.id}>
            <button type="button" aria-pressed={shot === q.id} aria-label={`Open shot ${q.title}`} disabled={disabled} onClick={() => onShot(q.id)}>
              <span>{position + 1}. {q.title}</span><small>{q.seconds}s</small>
            </button>
          </li>)}
        </ol>}
      </div>)}
    </div>}
  </nav>;
}
