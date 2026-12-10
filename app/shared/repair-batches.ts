// Splits a repair selection into requests that each fit the prompt limit (Phase: batch repair size). The per-shot sizes come from
// the server's read-only estimate. Their sum is an upper bound for a combined request, because the combined prompt shares one header,
// so a batch that fits by this rule also fits when sent.
export function splitRepairBatches(ids:string[],perShot:Record<string,number>,limit:number){
  const batches:string[][]=[];
  let current:string[]=[],sum=0;
  for(const id of ids){
    const size=perShot[id]??0;
    if(current.length&&sum+size>limit){batches.push(current);current=[];sum=0;}
    current.push(id);sum+=size;
  }
  if(current.length)batches.push(current);
  return batches;
}
