import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {runLifecycle} from './action-lifecycle.ts';
import {MotionBudgetSummary,type MotionBudget} from './motion-planning-settings.tsx';
import {shotMotionPlanning} from '../shared/motion-scene-planning.ts';
import type {CreativeConfig} from '../shared/creative.ts';
import type {ShotSpec} from '../shared/creative-v2.ts';
export function MotionPlanningReadout({shot,config,projectId,environmentId,saved=false}:{shot:ShotSpec;config:CreativeConfig;projectId?:string;environmentId?:string;saved?:boolean}){
 const [budget,setBudget]=useState<MotionBudget|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),epoch=useRef(0);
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
