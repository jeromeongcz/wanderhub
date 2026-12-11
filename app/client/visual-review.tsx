import {styleEvidence,styleMatch} from '../shared/style-compatibility.ts';
import {useState} from 'react';
import {Popup} from './popup.tsx';
import {visualReviewCriteria} from '../shared/visual-review.ts';
import type {VisualReview,VisualReviewChoice} from '../shared/visual-review.ts';
import type {ImageGenResult} from '../shared/model.ts';

type ReviewPayload={basis:string;checks:Record<string,VisualReviewChoice>;notes:string;confirm:true};
export function RecordedGeneration({meta,approval,selectedStyle}:{meta?:ImageGenResult['meta'];approval?:string;selectedStyle?:string|null}){
 const [showGraph,setShowGraph]=useState(false),[showEvidence,setShowEvidence]=useState(false);
 if(!meta)return null;
 return <>
 <button type="button" className="popup-toggle" aria-haspopup="dialog" onClick={()=>setShowEvidence(true)}>Generation Evidence</button>
 {showEvidence&&<Popup title="Generation Evidence" onClose={()=>setShowEvidence(false)} className="evidence-popup"><div className="recorded-generation">
 <p>{meta.dispatchEvidence==='confirmed'?'Confirmed dispatched ComfyUI workflow.':'Unverified: no dispatched workflow was recorded for this version.'}</p>
 <p>1. Requested style: {meta.renderingStyle??'Not recorded'}{selectedStyle?' · '+(styleMatch(meta.renderingStyle,selectedStyle)==='match'?'matches the project':styleMatch(meta.renderingStyle,selectedStyle)==='other'?'the project now uses '+selectedStyle:'cannot be compared'):''}</p>
 <p>2. Style wording sent: {styleEvidence(meta).split(' · ').find(x=>/sent|prompt/.test(x))??'not recorded'}</p>
 <p>3. Look reviewed by you: {meta.visualReview?.status==='accepted'?'accepted':meta.visualReview?.status==='needs-correction'?'needs correction':'not reviewed'}. Records alone do not show that pictures look consistent.</p>
 {(meta.reason||approval)&&<p>{[meta.reason?'Made as: '+meta.reason:'',approval].filter(Boolean).join(' · ')}</p>}
 {meta.recipeHash&&<p>Recipe {meta.recipeHash}{meta.parentId?' · follows version '+meta.parentId:''}</p>}
 {meta.checkpoint&&<p>{meta.checkpoint} · {meta.method??'Unknown method'} · seed {meta.seed} · {meta.steps} steps · CFG {meta.cfg} · denoise {meta.denoise??'Unknown'}</p>}
 {meta.continuityDecision&&<p>{meta.continuityDecision.reason}</p>}
 {meta.reference&&<p>Reference {meta.reference.libraryId??meta.reference.asset} · {meta.reference.purpose??'Purpose not recorded'} · weight {meta.reference.weight??'Unknown'} · window {meta.reference.startAt??'Unknown'}–{meta.reference.endAt??'Unknown'}</p>}
 {meta.referenceSelection&&<ul>{meta.referenceSelection.references.map((r,i)=><li key={r.id+':'+i}>{r.name} · {r.selected?'Selected':'Omitted'} · {r.reason}</li>)}</ul>}
 {meta.source&&<p>Source artwork: {meta.source.asset}{meta.source.provisional?' (provisional)':''}</p>}
 <strong>Exact positive prompt sent</strong><p>{meta.dispatchedPositive??meta.positive??'Not recorded'}</p>
 <strong>Exact negative prompt sent</strong><p>{(meta.dispatchedNegative??meta.negative)||'None recorded'}</p>
 {meta.dispatchedPositive!==undefined&&meta.dispatchedPositive!==meta.positive&&<><strong>Your editable prompt</strong><p>{meta.positive}</p></>}
 {meta.dispatchedWorkflow&&<><button type="button" aria-expanded={showGraph} onClick={()=>setShowGraph(s=>!s)}>{showGraph?'Hide':'Show'} exact workflow JSON</button>{showGraph&&<pre>{JSON.stringify(meta.dispatchedWorkflow,null,2)}</pre>}</>}
 </div></Popup>}
 </>;
}
