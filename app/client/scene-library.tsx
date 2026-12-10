import {sceneLibrary,type LibraryScene} from '../shared/scene-library.ts';

// CR-017: read-only list of the scenes the master video can use. Editing stays in Scene Production and the timeline below.
export function SceneLibrary({scenes}:{scenes:readonly LibraryScene[]}){
  const lib=sceneLibrary(scenes);
  return <section className="panel form scene-library" aria-label="Approved scene library">
    <h4>Approved scenes</h4>
    <p className="muted">{lib.approved.length} of {scenes.length} {scenes.length===1?'scene':'scenes'} approved{lib.approved.length?` · ${lib.totalSeconds.toFixed(2)} s`:''}.</p>
    {lib.approved.length?<ol className="scene-library-list">{lib.approved.map(scene=><li key={scene.id}>
      <strong>{scene.position}. {scene.title}</strong><small>{(scene.seconds??0).toFixed(2)} s</small>
    </li>)}</ol>:<p className="muted">No scene is approved yet. Approve its shots in Scene Production.</p>}
    {lib.pending.length>0&&<small>Not yet approved: {lib.pending.map(scene=>scene.title).join(', ')}</small>}
  </section>;
}
