// Creative Studio step readiness (Phase 1). One pure evaluator that the stepper, the Next buttons, the approval buttons and the
// server all read. It adds no validator of its own: speech timing comes from the shared estimator (speech-timing.ts), and the
// script's existing checks (duration, scene count, sources) are passed in by the caller as text.
import {compareTiming,estimateSeconds,sceneTiming} from './speech-timing.ts';

export type StepStatus='Not started'|'In progress'|'Needs attention'|'Ready'|'Approved'|'Outdated';
export type CorrectionAction='rebalance'|'manual-timing'|'lengthen'|'edit-script';

export type TimedScene={title:string;seconds:number;narration:string;dialogue:{line:string}[];production?:{shots:TimedShot[]}|null};
export type TimedShot={id?:string;title:string;seconds:number;narration?:string;dialogue?:{line:string}[]};

export type SpeechDeficit={sceneIndex:number;sceneTitle:string;allocated:number;speech:number;deficit:number};
export type ShotDeficit={sceneIndex:number;shotIndex:number;shotTitle:string;allocated:number;speech:number;deficit:number};

export type ScriptReadiness={
  status:StepStatus;
  /** Approval is allowed: the script's own checks pass and no scene's speech overflows its duration. */
  canApprove:boolean;
  /** Forward navigation (Next: Visual Identity) is allowed. Approved scripts stay open so their outputs remain reachable. */
  canForward:boolean;
  /** Historical approval with unresolved speech overflow. Reported, not revoked (D1). */
  correctionNeeded:boolean;
  blocking:string[];
  warnings:string[];
  actions:CorrectionAction[];
};

export type ReadinessInput={
  scenes:TimedScene[];
  scriptApproved:boolean;
  /** Messages from the script's existing checks (total duration, scene count, sources). Passed in, not recomputed here. */
  scriptChecks?:string[];
};

export type CreativeReadiness={
  script:ScriptReadiness;
  /** Scene-level speech overflow (narration and dialogue together). Blocks script approval. */
  sceneSpeech:SpeechDeficit[];
  totalDeficit:number;
  /** Shot-level speech overflow. Blocks only the affected shot's production approval (D2). */
  shotSpeech:ShotDeficit[];
};

const seconds=(n:number)=>`${n}s`;

/** One shot's speech against its own duration, or null when it fits (exact fit included). The single shot-level check. */
export function shotSpeechDeficit(shot:TimedShot){
  const speech=estimateSeconds([shot.narration??'',...(shot.dialogue??[]).map(x=>x.line)].join(' '));
  const d=compareTiming(shot.seconds,speech);
  return d.deficit>0?{speech,deficit:d.deficit}:null;
}

/** Production shot IDs whose speech overflows their duration. Such a shot cannot be newly approved, and composition and export exclude it. */
export function timingBlockedShotIds(scenes:TimedScene[]){
  const ids=new Set<string>();
  for(const scene of scenes)for(const shot of scene.production?.shots??[])if(shot.id&&shotSpeechDeficit(shot))ids.add(shot.id);
  return ids;
}

/** The script-level block shared by the client and the server, or null when no scene overflows. */
export function scriptSpeechMessage(scenes:TimedScene[]){
  const r=evaluateCreativeReadiness({scenes,scriptApproved:false});
  if(!r.sceneSpeech.length)return null;
  const n=r.sceneSpeech.length;
  return `${n} scene${n===1?'':'s'} ${n===1?'needs':'need'} ${r.totalDeficit}s more speech time (estimated). Fix the timing in Speech & Timing (preview rebalance, manual timing or lengthen the video) or edit the script, then approve again. Nothing was changed.`;
}

export function evaluateCreativeReadiness(input:ReadinessInput):CreativeReadiness{
  const sceneSpeech:SpeechDeficit[]=[];
  const shotSpeech:ShotDeficit[]=[];
  input.scenes.forEach((scene,sceneIndex)=>{
    const t=sceneTiming(scene);
    if(t.deficit>0)sceneSpeech.push({sceneIndex,sceneTitle:scene.title,allocated:t.allocated,speech:t.speech,deficit:t.deficit});
    (scene.production?.shots??[]).forEach((shot,shotIndex)=>{
      const d=shotSpeechDeficit(shot);
      if(d)shotSpeech.push({sceneIndex,shotIndex,shotTitle:shot.title,allocated:shot.seconds,speech:d.speech,deficit:d.deficit});
    });
  });
  const totalDeficit=sceneSpeech.reduce((n,x)=>n+x.deficit,0);
  const speechBlocks=sceneSpeech.length?[`${sceneSpeech.length} scene${sceneSpeech.length===1?'':'s'} need${sceneSpeech.length===1?'s':''} ${seconds(totalDeficit)} more speech time (estimated).`]:[];
  const checks=input.scriptChecks??[];
  const hasScript=input.scenes.length>0;
  const correctionNeeded=input.scriptApproved&&sceneSpeech.length>0;
  const blocking=[...checks,...speechBlocks];
  const actions:CorrectionAction[]=sceneSpeech.length?['rebalance','manual-timing','lengthen','edit-script']:[];
  let status:StepStatus;
  if(!hasScript)status='Not started';
  else if(input.scriptApproved)status='Approved';
  else status=blocking.length?'Needs attention':'Ready';
  const canApprove=hasScript&&!input.scriptApproved&&blocking.length===0;
  const canForward=input.scriptApproved||(hasScript&&blocking.length===0);
  return {
    script:{status,canApprove,canForward,correctionNeeded,blocking:input.scriptApproved?[]:blocking,
      warnings:correctionNeeded?[`Approved script has ${seconds(totalDeficit)} of unresolved speech overflow in ${sceneSpeech.length} scene${sceneSpeech.length===1?'':'s'}. Correct it when the script is next revised.`]:[],
      actions:input.scriptApproved?[]:actions},
    sceneSpeech,totalDeficit,shotSpeech,
  };
}
