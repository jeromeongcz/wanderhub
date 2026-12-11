/** Speech and face checks for one shot (Adaptive Motion V3 Phase 6). Deterministic, read-only, non-blocking: they describe
 * whether a spoken line's speaker is visibly present in the states it speaks over. They never claim lip-sync: full-frame
 * keyframes do not move the mouth, and a mouth technique needs prepared artwork that this planner cannot verify. */
import type {Sequence} from './sequences.ts';
import {stateDirectionAt,stateProgression} from './sequences.ts';

export type SpeechFinding={code:'speaker-not-in-shot'|'speaker-hidden-while-speaking'|'speaker-face-hidden'|'speaking-while-moving'|'mouth-unverified';severity:'warning'|'info';speakerId:string;detail:string};
export type SpeechLine={sequenceId:string;kind:'dialogue'|'narration';speakerId:string;start:number;end:number;
  visible:boolean|null;faceVisible:boolean|null;movingSameSubject:number;findings:SpeechFinding[]};

type Movement={subjectId:string;start:number;end:number;visible:string};

/** The state windows a sequence covers, with the directions authored for each. Unknown when the sequence has no states. */
function windows(sequence:Sequence){
  if(!sequence.fullFrame&&sequence.method!=='frames'&&sequence.method!=='static')return [];
  const states=sequence.method==='static'?[{at:sequence.start}]:stateProgression(sequence);
  return states.map((s,i)=>({at:s.at??sequence.start,endAt:states[i+1]?.at??sequence.end,direction:stateDirectionAt(sequence,i)}));
}

export function speechPlanningFindings(shot:{characterIds?:string[];sequences?:Sequence[];motionIntents?:Movement[]}):SpeechLine[]{
  const cast=new Set(shot.characterIds??[]);
  const movements=shot.motionIntents??[];
  const sequences=shot.sequences??[];
  return sequences.filter(s=>s.kind==='dialogue'||s.kind==='narration').map(sequence=>{
    const speaker=sequence.subjectId??'';
    const start=sequence.start,end=sequence.end;
    const overlapping=windows(sequences.find(s=>s.fullFrame)??sequence).filter(w=>w.at<end&&w.endAt>start);
    // Visible only if every overlapping state that lists its visible subjects includes the speaker; unknown when no state lists them.
    const listed=overlapping.filter(w=>w.direction?.visibleSubjectIds);
    const visible=!listed.length?null:listed.every(w=>w.direction!.visibleSubjectIds!.includes(speaker));
    const faces=overlapping.map(w=>w.direction?.subjectStates?.find(x=>x.identityId===speaker)?.faceVisible).filter(x=>x!==undefined);
    const faceVisible=faces.length?faces.every(Boolean):null;
    const moving=movements.filter(m=>m.subjectId===speaker&&m.start<end&&m.end>start);
    const findings:SpeechFinding[]=[];
    if(sequence.kind==='dialogue'&&!cast.has(speaker))findings.push({code:'speaker-not-in-shot',severity:'warning',speakerId:speaker,detail:'The speaker is not one of this shot’s characters, so no state can show them speaking.'});
    if(sequence.kind==='dialogue'&&cast.has(speaker)&&visible===false)findings.push({code:'speaker-hidden-while-speaking',severity:'warning',speakerId:speaker,detail:'The speaker is not visible in the states this line is spoken over. Add or reveal the speaker, or move the line.'});
    if(sequence.kind==='dialogue'&&faceVisible===false)findings.push({code:'speaker-face-hidden',severity:'info',speakerId:speaker,detail:'The face is hidden while this line is spoken. Mouth movement cannot be shown in that framing.'});
    if(sequence.kind==='dialogue'&&moving.length)findings.push({code:'speaking-while-moving',severity:'info',speakerId:speaker,detail:'The speaker moves during this line ('+moving.map(m=>m.visible).join('; ')+'). Speech and movement are planned separately; neither is lip-synced.'});
    if(sequence.kind==='dialogue')findings.push({code:'mouth-unverified',severity:'info',speakerId:speaker,detail:'Mouth movement is not produced by full-frame keyframes. It needs prepared mouth artwork, which is not verified here.'});
    return {sequenceId:sequence.id,kind:sequence.kind as 'dialogue'|'narration',speakerId:speaker,start,end,visible,faceVisible,movingSameSubject:moving.length,findings};
  });
}
