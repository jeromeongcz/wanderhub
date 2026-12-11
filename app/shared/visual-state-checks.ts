/** Local checks of a shot's authored visual states. They read wording only: they flag likely problems in a plan and
 * never judge a picture. Nothing here blocks saving or generating. */
import {stateDirectionAt,visualStateDescription} from './sequences.ts';
import type {Sequence} from './sequences.ts';

export type StateCheck={code:'repeated-state'|'face-too-small'|'action-outside-frame'|'named-but-hidden'|'same-placement';index:number;message:string};
const plain=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const distant=(framing:string)=>/\b(?:extreme wide|wide|establishing|long shot|distant|aerial|overhead)\b/i.test(framing)&&!/\bmedium\b/i.test(framing);
const faceDetail=/\b(?:smil\w*|frown\w*|eyebrows?|blink\w*|eyes? (?:widen|narrow)\w*)\b/i;
const closeUp=/\b(?:close[- ]?up|portrait|headshot)\b/i;
const lowerBody=/\b(?:walk\w*|feet|foot|legs?|knees?|boots?|sits|sitting|kneel\w*|steps? through)\b/i;

export function checkVisualStates(sequence:Sequence,{framing='',subjects=[]}:{framing?:string;subjects?:{id:string;name:string}[]}={}):StateCheck[]{
  if(!sequence.fullFrame)return [];
  const states=sequence.method==='frames'?sequence.poses.map(visualStateDescription):[sequence.description];
  const found:StateCheck[]=[];
  states.forEach((state,index)=>{
    const direction=stateDirectionAt(sequence,index),view=direction?.framing||framing,people=direction?.subjectStates??[];
    const add=(code:StateCheck['code'],message:string)=>found.push({code,index,message:'State '+(index+1)+': '+message});
    if(index>0&&sequence.method==='frames'){
      const before=stateDirectionAt(sequence,index-1);
      const detail=(d:typeof before)=>JSON.stringify([d?.subjectStates??null,d?.changes??'',d?.expression??'',d?.framing??'']);
      if(plain(state)===plain(states[index-1]!)&&detail(direction)===detail(before))add('repeated-state','it repeats the state before it, so nothing visibly changes.');
    }
    if(distant(view)&&(direction?.faceImportance==='required'||direction?.expression||people.some(x=>x.expression)||faceDetail.test(state)))
      add('face-too-small','it asks for a facial detail, but in this wide framing faces are too small to show it.');
    if(closeUp.test(view)&&!/\b(?:feet|foot|legs?|full[- ]body)\b/i.test(view)&&lowerBody.test(state))add('action-outside-frame','the action involves the legs or feet, which a close-up leaves out of frame.');
    const visible=direction?.visibleSubjectIds;
    if(visible)for(const subject of subjects)
      if(!visible.includes(subject.id)&&new RegExp('\\b'+subject.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(state))add('named-but-hidden',subject.name+' is described but is not listed as visible.');
    const places=people.map(x=>plain(x.placement??'')).filter(Boolean);
    if(new Set(places).size!==places.length)add('same-placement','two subjects are placed in the same spot.');
  });
  return found;
}
