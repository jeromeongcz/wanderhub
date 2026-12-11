import type {MotionPlanning} from './motion-planning.ts';
import type {Layer} from './sequence-frame.ts';
import type {MotionIntent} from './motion-intent.ts';
import {fullFrameStateLimit,type Sequence} from './sequences.ts';
import {sequenceMethodCapability,sequenceCameraCapability} from './production-capabilities.ts';
import {effectKind} from './sequence-readiness.ts';
import {creativeExportRates,visualStateFrame,visualStateTimingProblem} from './visual-state-timing.ts';

/** Advisory planning, not creative validation, artistic evidence or an executable schedule. */
export const motionPolicyVersion=1;
export const motionPlanningCategories=['intentional-still','subtle-facial','head-movement','gesture','one-time-physical','cyclic-body','locomotion','object-interaction','multi-character-interaction','complex-physical','environmental','camera','speech-related','custom'] as const;
export type PlanningCategory=typeof motionPlanningCategories[number];
type Detail=MotionPlanning['detail'];
type Range={min:number;max:number};
type Intent=Pick<MotionIntent,'type'|'visible'|'subjectId'|'start'|'end'|'importance'>;
export type MotionPolicyContext={
 /** Explicit categories/patterns are hints, never an allowlist of creative actions. */
 category?:string;pattern?:string;detail?:Detail;shotSeconds:number;
 complexity?:'simple'|'moderate'|'complex';storyCritical?:boolean;continuous?:boolean;simultaneousActions?:number;
 framing?:'close'|'medium'|'wide'|'unknown';faceVisible?:boolean;bodyVisible?:boolean;subjectVisible?:boolean;
 sequence?:Sequence;camera?:string;
 /** Only supply counts verified compatible by the authoritative artwork planner. Unknown is not zero. */
 compatibleArtwork?:number;newImageBudget?:number;reservedStates?:number;
 cycle?:{seconds:number;stableComposition:boolean;stableIdentity:boolean;travel:'none'|'forward'|'unknown'};
 /** Already compiled by the retained engine, not a schedule invented by this policy. */
 playback?:Pick<Layer,'id'|'start'|'end'|'speed'|'phase'|'loop'|'frames'|'travel'>;
};
export type MotionRecommendation={
 version:1;advisory:true;artisticVerification:'unverified';action:string;category:PlanningCategory;
 detail:Detail;status:'recommended'|'needs-review';
 /** Before technical feasibility limits, so a conflict never silently reduces the intended progression. */
 desiredRange:Range|null;recommendedRange:Range|null;technicalStateLimit:number;
 phases:string[];reasons:{code:string;detail:string}[];review:string[];alternatives:string[];
 newImages:Range|null;budgetStatus:'unknown'|'within'|'partial'|'insufficient';
 cycle:{reuse:'not-requested'|'eligible-for-review'|'not-suitable';completeCycles:number|null;remainingSeconds:number|null};
};
// User-provided starting guidance. No range is a tested artistic guarantee or a hard minimum.
const ranges={
 head:[[2,3],[3,4],[4,5]],expression:[[2,3],[3,4],[4,6]],gesture:[[2,3],[3,5],[4,6]],
 door:[[3,4],[4,6],[5,8]],sit:[[3,4],[4,6],[5,8]],walk:[[4,6],[6,8],[8,12]],
 run:[[4,6],[6,10],[8,12]],jump:[[3,5],[5,8],[6,10]],complex:[[4,6],[6,12],[8,16]],
} as const;
type Pattern=keyof typeof ranges;
const aliases:Record<string,{category:PlanningCategory;pattern?:Pattern}>={
 turn:{category:'one-time-physical',pattern:'gesture'},'head-turn':{category:'head-movement',pattern:'head'},glance:{category:'head-movement',pattern:'head'},
 expression:{category:'subtle-facial',pattern:'expression'},blink:{category:'subtle-facial',pattern:'expression'},
 gesture:{category:'gesture',pattern:'gesture'},reach:{category:'gesture',pattern:'gesture'},walk:{category:'locomotion',pattern:'walk'},run:{category:'locomotion',pattern:'run'},
 'door-opening':{category:'object-interaction',pattern:'door'},'sit-stand':{category:'one-time-physical',pattern:'sit'},jump:{category:'one-time-physical',pattern:'jump'},
 interact:{category:'object-interaction'},lift:{category:'object-interaction'},'environment-motion':{category:'environmental'},speak:{category:'speech-related'},
};
const defaultPatterns:Partial<Record<PlanningCategory,Pattern>>={'subtle-facial':'expression','head-movement':'head',gesture:'gesture','one-time-physical':'gesture','cyclic-body':'gesture',locomotion:'complex','object-interaction':'complex','multi-character-interaction':'complex','complex-physical':'complex',environmental:'gesture'};
const phasesFor=(category:PlanningCategory,pattern?:Pattern):string[]=>{
 if(category==='intentional-still'||category==='camera')return ['initial'];
 if(pattern==='walk'||pattern==='run')return ['initial','anticipation','action-initiation','contact-or-critical-change','weight-transfer','continued-stride','final'];
 if(pattern==='jump')return ['initial','anticipation','takeoff','airborne-progression','landing','recovery'];
 if(pattern==='door')return ['initial','contact-or-critical-change','intermediate-progression','final'];
 if(pattern==='sit')return ['initial','anticipation','weight-transfer','intermediate-progression','contact-or-critical-change','final'];
 if(['object-interaction','multi-character-interaction','complex-physical'].includes(category))return ['initial','anticipation','action-initiation','intermediate-progression','contact-or-critical-change','follow-through','final'];
 if(category==='speech-related'||category==='custom')return [];
 return ['initial','action-initiation','intermediate-progression','final'];
};
const whole=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>=0;

/** Explicit semantic hints allow entirely new creative actions without guessing from prose.
 * Recognized existing type labels supply a fallback only; unrecognized prose remains reviewable. */
export function recommendMotionStates(intent:Intent,context:MotionPolicyContext):MotionRecommendation{
 const type=intent.type.trim().toLowerCase(),hint=Object.hasOwn(aliases,type)?aliases[type]:undefined;
 const declared=context.category??(motionPlanningCategories.includes(type as PlanningCategory)?type:undefined);
 const knownCategory=declared&&motionPlanningCategories.includes(declared as PlanningCategory);
 const category:PlanningCategory=knownCategory?declared as PlanningCategory:declared?'custom':hint?.category??'custom';
 const explicitPattern=context.pattern&&Object.hasOwn(ranges,context.pattern)?context.pattern as Pattern:undefined;
 // A category override must not accidentally inherit a conflicting movement's pattern.
 const pattern=explicitPattern??(!declared||declared===hint?.category?hint?.pattern:undefined)??defaultPatterns[category];
 const detail=context.detail??'balanced';
 const result:MotionRecommendation={version:motionPolicyVersion,advisory:true,artisticVerification:'unverified',action:intent.visible,category,detail,status:'recommended',desiredRange:null,recommendedRange:null,technicalStateLimit:fullFrameStateLimit,
  phases:phasesFor(category,pattern),reasons:[],review:[],alternatives:[],newImages:null,budgetStatus:'unknown',cycle:{reuse:'not-requested',completeCycles:null,remainingSeconds:null}};
 const reason=(code:string,detail:string)=>result.reasons.push({code,detail});
 const review=(text:string)=>{result.status='needs-review';result.review.push(text);};
 const alternative=(text:string)=>{if(!result.alternatives.includes(text))result.alternatives.push(text);};
 if(!Number.isFinite(intent.start)||!Number.isFinite(intent.end)||intent.start<0||intent.end<=intent.start||!Number.isFinite(context.shotSeconds)||context.shotSeconds<=0||context.shotSeconds>600||intent.end>context.shotSeconds){
  review('Use a valid positive movement interval inside the authored shot (up to the existing 600-second bound).');return result;
 }
 if(!['limited','balanced','detailed'].includes(detail)||context.simultaneousActions!==undefined&&(!whole(context.simultaneousActions)||context.simultaneousActions<1)||context.compatibleArtwork!==undefined&&!whole(context.compatibleArtwork)||context.newImageBudget!==undefined&&!whole(context.newImageBudget)||context.reservedStates!==undefined&&(!whole(context.reservedStates)||context.reservedStates>fullFrameStateLimit)){
  review('Detail, concurrency, reserved states, compatible artwork and budget inputs must be valid; no guessed cost was produced.');return result;
 }
 const duration=intent.end-intent.start;
 result.technicalStateLimit=Math.min(fullFrameStateLimit-(context.reservedStates??0),...creativeExportRates.map(fps=>visualStateFrame(intent.end,fps)-visualStateFrame(intent.start,fps)));
 if(context.reservedStates)reason('reserved-states',`${context.reservedStates} unchanged authored states reserve part of the existing per-shot capacity; do not delete them to fit this action.`);
 reason('category',knownCategory?'Use the explicitly supplied planning category.':hint?'Use the recognized existing movement type as an advisory hint.':'No safe category was inferred from the creative wording.');
 let range:Range|null=null;
 if(category==='intentional-still'){
  range={min:1,max:1};reason('explicit-still','An explicitly chosen still uses one complete image, independent of detail, duration or concurrent camera effects.');
 }else if(category==='camera'){
  if(context.camera&&sequenceCameraCapability(context.camera).state==='supported'){
   range={min:1,max:1};reason('native-camera','Apply the existing supported screen-space camera move to one complete image; this does not cover another subject action.');
  }else{review('Choose a verified native camera move. Do not assume 3D movement or subject tracking.');}
 }else if(category==='environmental'&&context.sequence?.method==='procedural'&&['environment','lighting'].includes(context.sequence.kind)&&effectKind(context.sequence)){
  range={min:1,max:1};reason('native-effect','The existing native procedural effect can run over one complete illustration; separate physical changes still need their own progression.');
 }else if(category==='speech-related'){
  review('Speech duration is not an image count. Review face visibility, expression changes and any separately verified mouth-artwork/phoneme technique. Ordinary full-frame playback does not establish accurate lip-sync.');
  alternative('Use reviewed expression changes, listener reactions, cutaways or explicitly approved off-screen speech.');
 }else if(category==='custom'){
  review('Preserve this open-ended action. Supply a semantic planning hint or review its phases and production method; no fixed state count was invented.');
 }else if(pattern){
  const values=ranges[pattern][['limited','balanced','detailed'].indexOf(detail)]!;
  range={min:values[0],max:values[1]};
  reason('starting-range',`${pattern}: ${detail} starts at ${range.min}–${range.max} distinct meaningful states; advisory, not an artistic guarantee.`);
 }
 // Reuse is a candidate only: the real planner/renderer must still validate assets and schedule.
 let reusableCycle=false;
 if(context.cycle){
  const cycle=context.cycle,seq=context.sequence,playback=context.playback;
  let executableLoop=false;
  if(playback&&playback.id===seq?.id&&playback.loop&&playback.travel===0&&playback.frames.length>=2&&Number.isFinite(playback.speed)&&playback.speed>0&&Number.isFinite(playback.phase)&&playback.phase>=0&&Number.isFinite(playback.start)&&playback.start>=0&&playback.start<=intent.start&&Number.isFinite(playback.end)&&playback.end>=intent.end&&playback.end<=context.shotSeconds){
   const total=playback.frames.reduce((sum,frame)=>sum+frame.duration,0),seconds=total/playback.speed;
   let at=0;const times=playback.frames.map(frame=>{const start=at;at+=frame.duration/playback.speed;return start;});
   executableLoop=playback.frames.every(frame=>Number.isFinite(frame.duration)&&frame.duration>0&&creativeExportRates.every(fps=>frame.duration/playback.speed*fps>=1-1e-8))&&new Set(playback.frames.map(frame=>frame.src)).size>=2&&playback.phase<total&&Math.abs(seconds-cycle.seconds)<.001&&visualStateTimingProblem(times,0,seconds,creativeExportRates)===null;
  }
  reusableCycle=['locomotion','cyclic-body'].includes(category)&&cycle.stableComposition===true&&cycle.stableIdentity===true&&cycle.travel==='none'&&Number.isFinite(cycle.seconds)&&cycle.seconds>0&&cycle.seconds<=duration&&seq?.method==='frames'&&seq.fullFrame===true&&seq.loop===true&&sequenceMethodCapability(seq.method)==='supported'&&executableLoop;
  result.cycle.reuse=reusableCycle?'eligible-for-review':'not-suitable';
  if(reusableCycle){
   result.cycle.completeCycles=Math.floor((duration+1e-8)/cycle.seconds);
   result.cycle.remainingSeconds=Math.max(0,Math.round((duration-result.cycle.completeCycles*cycle.seconds)*1000)/1000);
   result.technicalStateLimit=Math.min(result.technicalStateLimit,...creativeExportRates.map(fps=>Math.floor(cycle.seconds*fps+1e-8)));
   reason('cycle-reuse','Recommend unique cycle poses separately from repeated playback. Composition, identity and stationary travel were explicitly supplied; execution and visual continuity still require review.');
  }else{
   review('Cycle reuse is not established: verify compiled native frame looping, matching period and visible states, stable composition/identity and no forward or screen-space travel. Repeating a full frame must not reset the subject or environment.');
   alternative('Author the forward progression as independent full-frame states, or explicitly review a stationary composition.');
  }
 }
 if(range&&range.max>1){
  if((['locomotion','cyclic-body'].includes(category)||context.continuous)&&!reusableCycle){
   const extra=Math.max(0,Math.ceil(duration/4)-1)*2;
   range={min:range.min+extra,max:range.max+extra};
   if(extra)reason('duration',`Add ${extra} advisory progression states for sustained movement beyond four seconds; do not fill the time with identical poses.`);
  }else reason('duration','Longer shot duration alone does not require more unique poses for a one-time action or a reusable cycle.');
  const complexity=context.complexity==='complex'?2:context.complexity==='moderate'?1:0;
  const concurrent=Math.min(3,Math.max(0,(context.simultaneousActions??1)-1));
  range={min:range.min+complexity,max:range.max+complexity*2+concurrent+(context.storyCritical?1:0)};
  if(complexity)reason('complexity',`Allow ${complexity} additional lower-range phases and ${complexity*2} upper-range states for the supplied complexity.`);
  if(concurrent)reason('concurrency',`Widen the upper range by ${concurrent} for simultaneous actions; shared states may combine compatible changes instead of summing every subject's poses.`);
  if(context.storyCritical)reason('story-importance','Widen the upper range by one for a story-critical change; preserve its contact/change and outcome.');
 }
 const sequence=context.sequence;
 if(sequence&&sequenceMethodCapability(sequence.method)!=='supported')review('The selected production method is not supported by the retained engine. Preserve the action and choose an explicitly reviewed method.');
 if(range&&range.max>1&&sequence&&sequence.method!=='frames')review('Required physical progression needs distinct visual states; a static image, audio cue or procedural camera move does not establish that movement.');
 if(context.subjectVisible===false&&category!=='intentional-still')review('The intended subject is not visible. Review framing or explicitly choose an off-screen/completed-action alternative; do not silently discard the movement.');
 if(['subtle-facial','head-movement','speech-related'].includes(category)&&(context.faceVisible===false||context.framing==='wide')){
  review('Framing may not show the facial change clearly. More full-frame states cannot fix an unreadable face.');alternative('Review a closer framing or a cutaway while preserving the authored action.');
 }
 if(['locomotion','cyclic-body','one-time-physical'].includes(category)&&context.bodyVisible===false){review('The framing hides the body needed to read this action.');alternative('Review a framing that shows the relevant limbs or explicitly approve a different storytelling approach.');}
 if(range){
  result.desiredRange={...range};
  if(result.technicalStateLimit<1){review('No presentation frame is available for the movement at both output rates.');}
  else result.recommendedRange={min:Math.min(range.min,result.technicalStateLimit),max:Math.min(range.max,result.technicalStateLimit)};
  if(range.max>result.technicalStateLimit){
   review(`The advisory progression (${range.min}–${range.max}) exceeds the ${result.technicalStateLimit}-state timing/schema capacity. The desired range is preserved; the feasible range is not an accepted simplification.`);
   alternative('Review shot structure, timing or a different supported production method without changing the story automatically.');
  }
  if(context.compatibleArtwork!==undefined){
   result.newImages={min:Math.max(0,range.min-context.compatibleArtwork),max:Math.max(0,range.max-context.compatibleArtwork)};
   reason('reuse',`Subtract ${context.compatibleArtwork} externally verified compatible artwork states from the advisory range, not from the intended movement phases.`);
   if(context.newImageBudget!==undefined){
    result.budgetStatus=result.newImages.min>context.newImageBudget?'insufficient':result.newImages.max>context.newImageBudget?'partial':'within';
    if(result.budgetStatus!=='within'){
     review(`The available new-image budget (${context.newImageBudget}) cannot cover the entire advisory range (${result.newImages.min}–${result.newImages.max} new images). No phases were removed.`);
     alternative('Reuse verified compatible artwork or explicitly review the budget, scope or a creative alternative.');
    }
   }
  }else if(context.newImageBudget!==undefined)reason('unknown-reuse','Compatible artwork has not been resolved by the asset planner; new-image cost and budget fit remain unknown.');
 }
 return result;
}
