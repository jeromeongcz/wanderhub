/** How much of one picture differs from another, from small per-area brightness averages. It finds change that a
 * handful of sampled pixels would miss. It cannot tell intended movement from a changed background or light. */
export const cellsAcross=32;
export function changedShare(a?:number[]|null,b?:number[]|null){
  if(!a||!b||a.length!==b.length||!a.length)return null;
  return a.reduce((n,v,i)=>n+(Math.abs(v-b[i]!)>8?1:0),0)/a.length;
}
