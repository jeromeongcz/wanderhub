import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {MotionBudgetSummary,type MotionBudget} from './motion-planning-settings.tsx';
import {shotMotionPlanning} from '../shared/motion-scene-planning.ts';
import {insertState,adjustStateTiming,stateTimeline,limitedAnimationDecision} from '../shared/motion-review.ts';
import {fullFrameDescriptionMax} from '../shared/sequences.ts';
import type {CreativeConfig} from '../shared/creative.ts';
import type {ShotSpec} from '../shared/creative-v2.ts';
import type {Sequence} from '../shared/sequences.ts';
export function MotionPlanningReadout({shot,config,projectId,environmentId,saved=false,onShotChange}:{shot:ShotSpec;config:CreativeConfig;projectId?:string;environmentId?:string;saved?:boolean;onShotChange?:(patch:Partial<ShotSpec>)=>void}){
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
 const label=(value:string)=>value.replaceAll('-',' ');
 const report=shotMotionPlanning(shot,config,{subjects:[...shot.characterIds,...shot.objectIds,...(environmentId?[environmentId]:[])]});if(!report)return null;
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
