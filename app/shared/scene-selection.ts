// Identity of a narrative scene for remembered selection (Phase 1, CR-SP-005). A planned scene keeps its plan id, which the
// server keeps across regeneration. An unplanned scene has no plan id yet, so its title stands in for it.
export type SelectableScene={title:string;production?:{id:string}|null};

export function sceneKey(scene:SelectableScene){
  return scene.production?.id?'plan:'+scene.production.id:'title:'+scene.title;
}

/** Position of the remembered scene, or -1 when nothing is remembered or the scene is gone. */
export function indexOfSceneKey(scenes:SelectableScene[],key:string){
  return key?scenes.findIndex(scene=>sceneKey(scene)===key):-1;
}

/** Position to show: the remembered scene when it still exists, otherwise the first scene. */
export function resolveSceneIndex(scenes:SelectableScene[],key:string){
  return Math.max(0,indexOfSceneKey(scenes,key));
}
