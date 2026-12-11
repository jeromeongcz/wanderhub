/** Phase 5 review and targeted edits for one shot's full-frame visual states. Pure and deterministic: no AI request,
 * no artwork, no approval change. Existing state IDs and directions are kept; every edit is validated before it is returned. */
import type {Sequence,VisualStateDirection} from './sequences.ts';
import {stateDirectionAt,stateProgression,visualStateDescription,visualStateId,fullFrameDescriptionMax} from './sequences.ts';

export const maxVisualStates=24;
export type TimelineRow={index:number;stateId:string;at:number;endAt:number;description:string;movementIds:string[];
  subjects:{identityId:string;action?:string;phase?:string;changes?:boolean}[];expectedChange:string;artwork:'unknown'|'saved'|'missing'};

/** A stable basis for one sequence's visual states; a proposal made against an older basis is stale and is refused. */
export function proposalBasis(sequence:Sequence){
  const text=JSON.stringify([sequence.start,sequence.end,sequence.method,sequence.poses,sequence.visualStateIds??null,sequence.stateDirections??null]);
  let hash=0x811c9dc5;for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,0x01000193)>>>0;}
  return hash.toString(16).padStart(8,'0');
}
export function isStaleProposal(proposal:{basis:string},sequence:Sequence){return proposal.basis!==proposalBasis(sequence);}

/** One row per visual state with its time window, the movements that overlap it, and its authored directions. */
export function stateTimeline(sequence:Sequence,intervals:{id:string;start:number;end:number}[]=[],artwork:Record<string,'saved'|'missing'>={}):TimelineRow[]{
  const states=stateProgression(sequence);
  return states.map((state,i)=>{
    const at=state.at??sequence.start,endAt=states[i+1]?.at??sequence.end;
    const direction=stateDirectionAt(sequence,i);
    return {index:i,stateId:visualStateId(sequence,i),at,endAt,description:state.state,
      movementIds:intervals.filter(m=>m.start<endAt&&m.end>at).map(m=>m.id),
      subjects:(direction?.subjectStates??[]).map(s=>({identityId:s.identityId,action:s.action,phase:s.phase,changes:s.changes})),
      expectedChange:direction?.changes??direction?.change??'',
      artwork:artwork[visualStateId(sequence,i)]??'unknown'};
  });
}

/** Adds a visual state at a chosen time. Existing state IDs and directions move with their states, so unchanged artwork keeps its keys. */
export function insertState(sequence:Sequence,input:{at:number;description:string;id?:string}):{sequence:Sequence;stateId:string}{
  if(sequence.method!=='frames')throw new Error('Change this sequence to multiple visual states before inserting one.');
  const description=input.description.replace(/\s+/g,' ').trim();
  if(!description||description.length>fullFrameDescriptionMax)throw new Error('Describe the inserted state in up to '+fullFrameDescriptionMax+' characters.');
  if(!Number.isFinite(input.at)||input.at<=sequence.start||input.at>=sequence.end)throw new Error('Choose a time inside the sequence, after its first state and before its end.');
  const existing=stateProgression(sequence);
  if(existing.some(s=>Math.abs((s.at??-1)-input.at)<1e-6))throw new Error('Another state is already at this time.');
  if(existing.length>=maxVisualStates)throw new Error('A shot can have at most '+maxVisualStates+' visual states.');
  const ids=existing.map((_,i)=>visualStateId(sequence,i));
  const stateId=input.id??('state-'+Math.random().toString(36).slice(2,10));
  if(ids.includes(stateId))throw new Error('That state ID already exists.');
  const rows=existing.map((s,i)=>({at:s.at??sequence.start,id:ids[i]!,pose:sequence.poses[i]!,index:i}));
  rows.push({at:input.at,id:stateId,pose:input.at+'s - '+description,index:-1});
  rows.sort((a,b)=>a.at-b.at);
  // Materialise the old directions under their current IDs, so they follow their state when the order changes.
  const directions:VisualStateDirection[]=[];
  for(const row of rows){
    if(row.index<0)continue;
    const direction=stateDirectionAt(sequence,row.index);
    if(direction)directions.push({...direction,stateId:row.id});
  }
  return {stateId,sequence:{...sequence,poses:rows.map(r=>r.pose),visualStateIds:rows.map(r=>r.id),stateDirections:directions}};
}

/** Moves one existing state in time without changing its text, ID or direction. */
export function adjustStateTiming(sequence:Sequence,stateId:string,at:number):Sequence{
  const states=stateProgression(sequence);
  const index=states.findIndex(s=>s.stateId===stateId);
  if(index<0)throw new Error('That visual state is no longer in this sequence. Reopen the review.');
  if(index===0)throw new Error('The first state is fixed at the start of the sequence.');
  const previous=states[index-1]?.at??sequence.start,next=states[index+1]?.at??sequence.end;
  if(!Number.isFinite(at)||at<=previous||at>=next)throw new Error('Keep the state between its neighbours: after '+previous+'s and before '+next+'s.');
  const pose=sequence.poses[index]!;
  const text=visualStateDescription(pose);
  const poses=sequence.poses.map((p,i)=>i===index?at+'s - '+text:p);
  return {...sequence,poses};
}

export type ProposalDiff={added:string[];removed:string[];retimed:string[];reworded:string[];unchanged:string[];
  affected:string[];newArtwork:number;artworkCompatibility:'unknown'|'none-needed'};
/** What a proposal changes, by state ID. Artwork for added or reworded states is new; compatibility is unknown until the asset planner checks it. */
export function proposalDiff(before:Sequence,after:Sequence):ProposalDiff{
  const old=new Map(stateProgression(before).map((s,i)=>[visualStateId(before,i),s]));
  const next=new Map(stateProgression(after).map((s,i)=>[visualStateId(after,i),s]));
  const added=[...next.keys()].filter(id=>!old.has(id));
  const removed=[...old.keys()].filter(id=>!next.has(id));
  const retimed=[...next.keys()].filter(id=>old.has(id)&&old.get(id)!.at!==next.get(id)!.at&&old.get(id)!.state===next.get(id)!.state);
  const reworded=[...next.keys()].filter(id=>old.has(id)&&old.get(id)!.state!==next.get(id)!.state);
  const affected=[...new Set([...added,...reworded])];
  const unchanged=[...next.keys()].filter(id=>old.has(id)&&!affected.includes(id)&&!retimed.includes(id));
  return {added,removed,retimed,reworded,unchanged,affected:[...affected,...retimed],newArtwork:added.length+reworded.length,
    artworkCompatibility:affected.length?'unknown':'none-needed'};
}

/** A bounded decision note for the shot. It records the choice; it never changes timing, states or validation results. */
export function limitedAnimationDecision(input:{decision:'limited'|'alternative';reason:string;alternative?:string}):string{
  const reason=input.reason.replace(/\s+/g,' ').trim();
  if(!reason)throw new Error('Explain the limited-animation decision.');
  const alternative=(input.alternative??'').replace(/\s+/g,' ').trim();
  const text=(input.decision==='limited'?'Limited animation accepted: ':'Alternative proposed: ')+reason+(alternative?' Alternative: '+alternative:'')+' This records a review decision only; technical validity and approvals are unchanged.';
  if(text.length>800)throw new Error('Keep the decision under 800 characters.');
  return text;
}

/** Where a state is missing: a long gap inside a movement window, using the same advisory hold heuristic as coverage review.
 * Only times are suggested. The description is yours to write, so no filler or invented pose is produced. */
export type StateGapSuggestion={at:number;afterStateId:string;beforeStateId:string;gap:number;movementId:string;reason:string};
export function suggestStateGaps(sequence:Sequence,intervals:{id:string;start:number;end:number}[]=[]):StateGapSuggestion[]{
  if(sequence.method!=='frames')return [];
  const states=stateProgression(sequence).map((s,i)=>({at:s.at??sequence.start,id:visualStateId(sequence,i)}));
  const out:StateGapSuggestion[]=[];
  for(const movement of intervals){
    const duration=movement.end-movement.start;
    if(!(duration>0))continue;
    const threshold=Math.max(1,Math.min(2,duration/3));
    for(let i=0;i+1<states.length;i++){
      const a=states[i]!,b=states[i+1]!;
      // Only the part of the gap that lies inside the movement counts.
      const from=Math.max(a.at,movement.start),to=Math.min(b.at,movement.end);
      const gap=to-from;
      if(gap<=threshold)continue;
      const at=Math.round(((from+to)/2)*100)/100;
      if(at<=sequence.start||at>=sequence.end||states.some(s=>Math.abs(s.at-at)<0.05))continue;
      out.push({at,afterStateId:a.id,beforeStateId:b.id,gap:Math.round(gap*100)/100,movementId:movement.id,
        reason:'About '+(Math.round(gap*10)/10)+'s pass with no state during this movement. Consider a state at '+at+'s; you write what it shows.'});
    }
  }
  return out;
}

/** One row per state in a proposal, before and after, with the time each state moves from and to. */
export type ProposalStateRow={stateId:string;status:'added'|'removed'|'retimed'|'reworded'|'unchanged';fromAt:number|null;toAt:number|null;description:string};
export function proposalStateRows(before:Sequence,after:Sequence):ProposalStateRow[]{
  const old=new Map(stateProgression(before).map((s,i)=>[visualStateId(before,i),s]));
  const next=new Map(stateProgression(after).map((s,i)=>[visualStateId(after,i),s]));
  const rows:ProposalStateRow[]=[];
  for(const [id,s] of next){
    const prior=old.get(id);
    const status:ProposalStateRow['status']=!prior?'added':prior.state!==s.state?'reworded':prior.at!==s.at?'retimed':'unchanged';
    rows.push({stateId:id,status,fromAt:prior?.at??null,toAt:s.at??null,description:s.state});
  }
  for(const [id,s] of old)if(!next.has(id))rows.push({stateId:id,status:'removed',fromAt:s.at??null,toAt:null,description:s.state});
  return rows.sort((a,b)=>(a.toAt??a.fromAt??0)-(b.toAt??b.fromAt??0));
}

/** The shot summary shown above the movement details. Artwork cost stays unknown until a saved-artwork check has run. */
export type ShotReviewSummary={seconds:number;movements:{id:string;visible:string;start:number;end:number;complexity:string;advisory:string;findings:number}[];
  plannedStates:number;findings:number;artwork:{newImages:number|null;status:'unknown'|'checked'}};
export function shotReviewSummary(shot:{seconds:number;motionIntents?:{id:string;visible:string;start:number;end:number;planning?:{complexity?:string}}[]},report:{occurrences:number;movements:{intentId:string;recommendation:{desiredRange?:{min:number;max:number}|null};coverage:{findings:unknown[]}}[];checks:unknown[]},budget?:{requested?:number;newImages?:number|null}|null):ShotReviewSummary{
  const intents=new Map((shot.motionIntents??[]).map(m=>[m.id,m]));
  return {seconds:shot.seconds,plannedStates:report.occurrences,
    movements:report.movements.map(m=>{const intent=intents.get(m.intentId);const range=m.recommendation.desiredRange;
      return {id:m.intentId,visible:intent?.visible??m.intentId,start:intent?.start??0,end:intent?.end??0,complexity:intent?.planning?.complexity??'unspecified',
        advisory:range?`${range.min}–${range.max} states (advisory)`:'no advisory range',findings:m.coverage.findings.length};}),
    findings:report.checks.length+report.movements.reduce((n,m)=>n+m.coverage.findings.length,0),
    artwork:budget&&typeof budget.newImages==='number'?{newImages:budget.newImages,status:'checked'}:{newImages:null,status:'unknown'}};
}
