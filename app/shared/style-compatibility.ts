/** Whether saved artwork was made in the project's rendering style. Artwork with no recorded style is never called a match. */
import {resolveRenderingStyle} from './rendering-styles.ts';
export type StyleMatch='match'|'other'|'unverified';
export const styleMatch=(made:string|null|undefined,selected:string|null|undefined):StyleMatch=>
  !made||!selected?'unverified':made===selected?'match':'other';

export type StyleImpact={style:string;references:number;shotPictures:number;unrecorded:number;
  details?:{referenceNames:string[];openingFrames?:number;keyframes?:number;shotApprovals?:number;finalComposition?:boolean}};
const count=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
export function styleImpactMessage({style,references,shotPictures,unrecorded,details}:StyleImpact){
  if(!references&&!shotPictures&&!unrecorded)return '';
  return [
    references||shotPictures?'Changing to '+style+' marks '+[references?count(references,'approved reference','approved references'):'',shotPictures?count(shotPictures,'shot picture in use','shot pictures in use'):''].filter(Boolean).join(' and ')+' as outdated.':'',
    unrecorded?count(unrecorded,'approved reference has','approved references have')+' no recorded style and cannot be checked.':'',
    details?.referenceNames.length?'References: '+details.referenceNames.slice(0,6).join(', ')+(details.referenceNames.length>6?' and '+(details.referenceNames.length-6)+' more':'')+'.':'',
    details?.openingFrames||details?.keyframes?'Approved in shots: '+count(details.openingFrames??0,'opening frame','opening frames')+' and '+count(details.keyframes??0,'keyframe','keyframes')+'.':'',
    details?.shotApprovals||details?.finalComposition?'To review again: '+[details.shotApprovals?count(details.shotApprovals,'shot approval','shot approvals'):'',details.finalComposition?'the final composition':''].filter(Boolean).join(' and ')+'.':'',
    'Everything stays in history; nothing is generated or deleted.',
  ].filter(Boolean).join(' ');
}

type Recorded={renderingStyle?:string|null;checkpoint?:string|null;model?:string|null;positive?:string|null;dispatchedPositive?:string|null};
/** What a saved picture or job records about its style. Requested style and sent wording are facts from the record;
 * nothing here inspects the picture, so the look is never reported as verified. */
export function styleEvidence(recorded:Recorded|null|undefined,selected?:string|null){
  if(!recorded||recorded.model==='local-import')return 'Imported picture · no recorded style · look not verified';
  const requested=recorded.renderingStyle;
  if(!requested)return 'No recorded style · look not verified';
  const sent=(recorded.dispatchedPositive??recorded.positive??'').toLowerCase();
  const phrase=resolveRenderingStyle(requested)?.positive.split(',')[0]!.toLowerCase();
  const guidance=!sent?'sent prompt not recorded':phrase&&sent.includes(phrase)?'style guidance sent':'style guidance not in the sent prompt';
  const match=selected===undefined?'':styleMatch(requested,selected);
  return [requested,match==='match'?'matches project':match==='other'?'project uses '+selected:'',recorded.checkpoint??'',guidance,'look not verified'].filter(Boolean).join(' · ');
}
