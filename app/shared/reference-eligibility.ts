/** One answer to "what may be generated for this reference", for the server's targets and the screen's counts alike. */
export type ReferenceStage='missing'|'failed'|'review'|'approved'|'outdated';
export type ReferenceBatchMode='missing'|'outdated'|'regenerate';

/** Missing means no usable picture: nothing yet, or only attempts that failed. A usable draft or a current approval is not missing. */
export const needsGeneration=(stage:string|undefined)=>stage===undefined||stage==='missing'||stage==='failed';
export function eligibleForBatch(stage:string|undefined,mode:ReferenceBatchMode){
  return mode==='missing'?needsGeneration(stage):mode==='outdated'?stage==='outdated':true;
}
