// Phase 4 (CR-SP-007, D3): the planning banner shows the selected scene by default. Issues with no scene are genuine global
// blockers and stay visible. Issues of other scenes belong in the project-wide summary.
export function scopedIssues<T extends {sceneId?:string}>(issues:T[],selectedSceneId:string){
  return issues.filter(issue=>!issue.sceneId||issue.sceneId===selectedSceneId);
}

// Counts per scene for the project-wide summary. Issues with no scene are counted under ''.
export function countsByScene<T extends {sceneId?:string}>(issues:T[]){
  const counts=new Map<string,number>();
  for(const issue of issues)counts.set(issue.sceneId??'',(counts.get(issue.sceneId??'')??0)+1);
  return counts;
}
