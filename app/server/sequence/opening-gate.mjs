export const openingSequences=plan=>plan.sequences.filter(s=>s.fullFrame&&s.method==='frames'&&s.assets.length>1);
export const openingApproved=(loaded,fingerprint)=>!!loaded.bindings.get(fingerprint)?.approved&&
 !loaded.visualRejected?.has(fingerprint)&&(loaded.config.generation?.productionMode!=='guided'||loaded.visualAccepted?.has(fingerprint));

/** Gate only complete animated shot states. Never make creative approval or
 * existing approved artwork contingent on a generation gate. */
export function openingGate(loaded,rows,scope={}){
 const {plan}=loaded;
 const openingKeys=new Map(openingSequences(plan).map(s=>[s.sequenceId,s.assets[0]]));
 const pending=new Set(rows.map(a=>a.fingerprint)),ready=[],waiting=[];
 for(const row of rows){
   const blockers=row.uses.flatMap(use=>{
     const opening=openingKeys.get(use.sequenceId);
     if(!opening||use.frame<=0||opening===row.fingerprint)return [];
     const approved=openingApproved(loaded,opening);
     return approved&&!(scope.replace===true&&pending.has(opening))?[]:[{fingerprint:row.fingerprint,openingFingerprint:opening,shotId:use.shotId,sequenceId:use.sequenceId}];
   });
   if(blockers.length)waiting.push(...blockers);
   else ready.push(row);
 }
 return {ready,waiting};
}
