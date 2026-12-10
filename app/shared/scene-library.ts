// CR-017: the approved scene library. Scenes whose shots are approved are the ones the master video can use.
// Pure, so the rule is tested without the browser.
export type LibraryScene={id:string;title:string;planned:boolean;approved?:boolean;seconds?:number};
export type LibraryEntry=LibraryScene&{position:number};
export type SceneLibrary={approved:LibraryEntry[];pending:LibraryScene[];totalSeconds:number};

export function sceneLibrary(scenes:readonly LibraryScene[]):SceneLibrary{
  const approved:LibraryEntry[]=[],pending:LibraryScene[]=[];
  scenes.forEach((scene,index)=>{
    if(scene.approved)approved.push({...scene,position:index+1});
    else pending.push(scene);
  });
  const totalSeconds=approved.reduce((sum,scene)=>sum+(scene.seconds??0),0);
  return {approved,pending,totalSeconds};
}
