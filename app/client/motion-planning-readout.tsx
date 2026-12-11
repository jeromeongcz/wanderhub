import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {MotionBudgetSummary,type MotionBudget} from './motion-planning-settings.tsx';
import {shotMotionPlanning} from '../shared/motion-scene-planning.ts';
import {insertState,adjustStateTiming,stateTimeline,limitedAnimationDecision,suggestStateGaps,proposalBasis,type ProposalDiff} from '../shared/motion-review.ts';
import {fullFrameDescriptionMax} from '../shared/sequences.ts';
import type {CreativeConfig} from '../shared/creative.ts';
import type {ShotSpec} from '../shared/creative-v2.ts';
import type {Sequence} from '../shared/sequences.ts';
/** A saved AI proposal for one movement, as the server stores it. Accepting it applies only this sequence. */
export type MovementProposal={sequenceId:string;before?:string;after?:string;basis?:string;diff?:ProposalDiff};
/** Shot-level repair state from the creative studio. The expansion request and accept go through its confirmations. */
export type MovementRepair={route:unknown|null;jobId:string|null;proposals:MovementProposal[];unavailable:boolean;busy:boolean;
  request:(shotId:string,sequenceId:string,title:string)=>void;apply:(sequenceId:string)=>void};
export function MotionPlanningReadout({movementRepair,shot,config,projectId,environmentId,saved=false,onShotChange}:{movementRepair?:MovementRepair;shot:ShotSpec;config:CreativeConfig;projectId?:string;environmentId?:string;saved?:boolean;onShotChange?:(patch:Partial<ShotSpec>)=>void}){
 const [budget,setBudget]=useState<MotionBudget|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),epoch=useRef(0);
 const [note,setNote]=useState(''),[insertAt,setInsertAt]=useState(''),[insertText,setInsertText]=useState(''),[retime,setRetime]=useState<Record<string,string>>({}),[editError,setEditError]=useState('');
 // The first full-frame sequence is the one this readout reviews; other sequences are reviewed in their own shots.
 const sequence=shot.sequences?.find(s=>s.fullFrame);
 const saveSequence=(next:Sequence)=>{setEditError('');onShotChange?.({sequences:(shot.sequences??[]).map(s=>s.id===next.id?next:s)});};
 const tryEdit=(change:()=>void)=>{try{change();}catch(e){setEditError((e as Error).message);}};
 const basis=JSON.stringify([shot,config,projectId,environmentId,saved]);
 useEffect(()=>{epoch.current++;setBudget(null);return ()=>{epoch.current++;};},[basis]);
 const check=async()=>{const at=++epoch.current;await runLifecycle({begin:()=>{setBusy(true);setError('');},fail:setError,end:()=>setBusy(false)},async()=>{
  const value=await request<MotionBudget>(`/projects/${projectId}/sequences/planning-budget?shotId=${encodeURIComponent(shot.id)}`);if(at===epoch.current)setBudget(value);
 },'Could not inspect saved shot artwork.');};
 const [replanAt,setReplanAt]=useState('');
 const label=(value:string)=>value.replaceAll('-',' ');
 const report=shotMotionPlanning(shot,config,{subjects:[...shot.characterIds,...shot.objectIds,...(environmentId?[environmentId]:[])]});if(!report)return null;
 const proposal=sequence&&movementRepair?.proposals.find(p=>p.sequenceId===sequence.id);
 const stale=!!proposal?.basis&&!!sequence&&proposal.basis!==proposalBasis(sequence);
 const gaps=sequence?suggestStateGaps(sequence,report.movements.map(m=>({id:m.intentId,start:m.start,end:m.end}))):[];
 return <details className="soft-details" aria-label="Action-aware motion plan"><summary>Action-aware motion plan · {report.occurrences} state occurrences</summary>
  <p>Planning mode: {report.mode}. Recommendations are advisory; timing validity does not establish artistic motion. {report.uniqueArtwork}</p>
  {report.planningReview&&<p role="status">Alternative awaiting your review: {report.planningReview}</p>}
  <p className="muted">{report.occurrences} visual-state occurrences · {report.movements.length} authored movement{report.movements.length===1?'':'s'} · {report.checks.length} planning check{report.checks.length===1?'':'s'}. Artwork cost is shown only after the saved-artwork check.</p>
  {sequence&&<section aria-label="Visual-state timeline"><h4>Visual-state timeline</h4>
    <ol className="state-timeline">{stateTimeline(sequence,report.movements.map(m=>({id:m.intentId,start:m.start,end:m.end}))).map(row=><li key={row.stateId}>
      <strong>{row.at}–{row.endAt}s</strong> · {row.description}
      {row.movementIds.length>0&&<small> · movement: {row.movementIds.join(', ')}</small>}
      {row.subjects.length>0&&<small> · {row.subjects.map(x=>[x.identityId,x.phase,x.action].filter(Boolean).join(' ')).join('; ')}</small>}
      {row.expectedChange&&<small> · change: {row.expectedChange}</small>}
      <small> · artwork {row.artwork}</small>
      {row.index>0&&onShotChange&&<label>Move to (seconds)<input type="number" step="0.1" value={retime[row.stateId]??''} aria-label={'Move '+row.description+' to seconds'} onChange={e=>setRetime({...retime,[row.stateId]:e.target.value})}/></label>}
      {row.index>0&&onShotChange&&<button type="button" disabled={retime[row.stateId]===undefined||retime[row.stateId]===''} onClick={()=>tryEdit(()=>{saveSequence(adjustStateTiming(sequence,row.stateId,Number(retime[row.stateId])));setRetime({...retime,[row.stateId]:''});})}>Adjust timing</button>}
    </li>)}</ol>
    {onShotChange&&<div className="inline"><label>Insert a state at (seconds)<input type="number" step="0.1" value={insertAt} onChange={e=>setInsertAt(e.target.value)}/></label>
      <label>Describe the state<input maxLength={fullFrameDescriptionMax} value={insertText} onChange={e=>setInsertText(e.target.value)}/></label>
      <button type="button" disabled={!insertAt||!insertText.trim()} onClick={()=>tryEdit(()=>{saveSequence(insertState(sequence,{at:Number(insertAt),description:insertText}).sequence);setInsertAt('');setInsertText('');})}>Insert state</button></div>}
    {editError&&<p role="alert" className="error">{editError}</p>}
    <p className="muted">Inserted and moved states keep the existing states' IDs and manual directions. Nothing is generated; approved artwork is kept.</p>
  </section>}
  {sequence&&movementRepair&&<section aria-label="AI movement expansion"><h4>AI expansion for this movement</h4>
    <p className="muted">Asks the repair provider for more states on this movement, after you confirm. Other movements and shots are not sent. Existing states are kept and nothing changes until you accept.</p>
    <button type="button" disabled={movementRepair.unavailable||movementRepair.busy||!movementRepair.route} onClick={()=>movementRepair.request(shot.id,sequence.id,shot.title)}>Request AI expansion for this movement</button>
    {movementRepair.unavailable&&<small> Accept or dismiss the pending proposals first.</small>}
    {proposal&&<div className="proposal-preview" role="group" aria-label="Proposed states for this movement">
      <p><strong>Proposed change</strong>{stale?' · stale: this movement changed after the proposal was made. Request a new one.':''}</p>
      {proposal.diff&&<ul>
        <li>{proposal.diff.added.length} added state{proposal.diff.added.length===1?'':'s'}</li>
        <li>{proposal.diff.retimed.length} retimed · {proposal.diff.reworded.length} reworded</li>
        <li>{proposal.diff.unchanged.length} unchanged, keeping their IDs</li>
        <li>New artwork: {proposal.diff.newArtwork} state{proposal.diff.newArtwork===1?'':'s'}. Compatibility with approved artwork is unknown until the saved-artwork check.</li></ul>}
      <p className="muted">Only the changed states are expected to need review. Unchanged states keep their saved artwork where their fingerprints still match; this preview does not re-check that.</p>
      <details><summary>Before and after</summary><p>Before: {proposal.before}</p><p>After: {proposal.after}</p></details>
      <div className="inline"><button type="button" className="primary" disabled={stale||movementRepair.busy} onClick={()=>movementRepair.apply(sequence.id)}>Accept this movement's change</button></div>
    </div>}
  </section>}
  {sequence&&gaps.length>0&&<section aria-label="Suggested states"><h4>Where a state may be missing</h4>
    <p className="muted">Suggested times only. You write any state; nothing is inserted automatically.</p>
    <ul>{gaps.map(g=><li key={g.at}>{g.reason}{onShotChange&&<button type="button" onClick={()=>setInsertAt(String(g.at))}> Use {g.at}s</button>}</li>)}</ul>
  </section>}
  <section aria-label="Replan"><button type="button" onClick={()=>setReplanAt(new Date().toLocaleTimeString())}>Recalculate this movement's advisory plan</button>
    {replanAt&&<p role="status">Recalculated at {replanAt} from the current shot. No states were changed.</p>}</section>
  {onShotChange&&<section aria-label="Limited-animation decision"><label>Limited-animation decision or alternative<textarea maxLength={800} value={note} onChange={e=>setNote(e.target.value)}/></label>
    <div className="inline"><button type="button" disabled={!note.trim()} onClick={()=>tryEdit(()=>{onShotChange({planningReview:limitedAnimationDecision({decision:'limited',reason:note})});setNote('');})}>Record as limited animation</button></div>
  </section>}
  {report.movements.length?report.movements.map(m=><section key={m.intentId}>
   <strong>{m.visible}</strong><p>{m.start}–{m.end}s · {m.coverage.planned.nativeProcedural?'Native procedural motion; no additional visual states required':`${m.plannedStates} planned states · ${m.recommendation.desiredRange?`Advisory range ${m.recommendation.desiredRange.min}–${m.recommendation.desiredRange.max}`:'Movement/method review needed'}`}</p>
   <p>Technical status: {label(m.coverage.technical.status)}. Planned coverage: {label(m.coverage.planned.status)}. Artistic verification from planning: {label(m.coverage.artistic.status)}.</p>
   {m.coverage.findings.length>0&&<ul>{m.coverage.findings.map(f=><li key={f.code}><strong>{label(f.code)}</strong>: {f.detail}</li>)}</ul>}
   <small>{m.coverage.artistic.reason} Saved human artwork reviews remain separate and unchanged.</small>
   {m.recommendation.phases.length>0&&<p>Consider phases: {m.recommendation.phases.join(', ')}.</p>}
   {m.technicalReason&&<p>{m.technicalReason}</p>}
   {m.recommendation.alternatives.length>0&&<p>Alternatives to review: {m.recommendation.alternatives.join(' ')}</p>}
   {m.recommendation.review.length>0&&<ul>{m.recommendation.review.map((text,i)=><li key={i}>{text}</li>)}</ul>}
  </section>):<p>No authored subject movements. Camera effects alone do not need additional generated images.</p>}
  {report.checks.length>0&&<ul>{report.checks.map((finding,i)=><li key={i}>{finding.message}</li>)}</ul>}
  {projectId&&<section><button type="button" disabled={!saved||busy} onClick={()=>void check()}>{busy?'Checking saved shot artwork…':'Check saved shot artwork requirements'}</button>{!saved&&<p>Save changes before checking artwork costs.</p>}{error&&<p role="alert">{error}</p>}{budget&&<MotionBudgetSummary budget={budget}/>}</section>}
  <small>Suggestions never approve an alternative, change timing or generate artwork automatically.</small>
 </details>;
}
