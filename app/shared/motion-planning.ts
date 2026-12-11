/** Planning preferences only. No renderer capability registry or state-count policy. */
export const motionPlanningOptions={
 detail:[
  {value:'limited',label:'Limited',description:'Fewer unique artwork states for restrained, narration-led motion. Favor supported camera and environmental effects.'},
  {value:'balanced',label:'Balanced — Recommended',description:'Plan meaningful anticipation, progression and outcome while balancing generation time.'},
  {value:'detailed',label:'Detailed',description:'Add meaningful intermediate poses where needed for readability. More states cost more and do not guarantee smoother animation.'},
 ],
 stateMode:[
  {value:'adaptive',label:'Adaptive — Recommended',description:'Ask the planner to consider action, duration, framing, simultaneous movement and the existing image budget. Uses advisory action-aware state guidance; review the proposed movement phases and states before approval.'},
  {value:'ai',label:'AI decides',description:'Let the AI propose visual states freely, subject to technical validation and motion review.'},
  {value:'manual',label:'Manual',description:'Leave visual-state decisions to the user in Scene & Shot Planning. Technical validation and required-movement review still apply.'},
 ],
 facialPriority:[
  {value:'minimal',label:'Minimal facial movement',description:'Use restrained expression changes when the story needs them.'},
  {value:'important-visible',label:'Important visible characters — Recommended',description:'Prioritize expressions on story-important characters whose faces are readable in the framing.'},
  {value:'detailed',label:'Detailed facial movement',description:'Plan additional meaningful facial changes only with an executable production method.'},
 ],
 multiCharacterPriority:[
  {value:'story-critical',label:'Primary and story-critical characters — Recommended',description:'Prioritize primary and story-critical subjects while preserving unaffected characters.'},
  {value:'important-recurring',label:'All important recurring characters',description:'Preserve the identities and relevant actions of important recurring characters.'},
  {value:'flexible-extras',label:'Flexible anonymous background extras',description:'Keep anonymous extras and crowds collective; do not create an identity requirement for each person.'},
 ],
} as const;
export type MotionPlanningKey=keyof typeof motionPlanningOptions;
export type MotionPlanning={version:1}&{[K in MotionPlanningKey]:(typeof motionPlanningOptions)[K][number]['value']};
export const motionPlanningDefaults:MotionPlanning={version:1,detail:'balanced',stateMode:'adaptive',facialPriority:'important-visible',multiCharacterPriority:'story-critical'};
const keys=Object.keys(motionPlanningOptions) as MotionPlanningKey[];
export function validMotionPlanning(value:unknown):value is MotionPlanning{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return v.version===1&&Object.keys(v).length===keys.length+1&&keys.every(k=>motionPlanningOptions[k].some(o=>o.value===v[k]));
}
type Config={motionPlanning?:MotionPlanning;details?:{fields:Record<string,string>}};
export const motionPreferenceFields=['Animation style','Motion intensity','Motion complexity','Character motion preference','Camera motion preference','Environmental motion preference','Sequence smoothness','Motion continuity','Facial animation','Secondary movement'] as const;
export const motionPlanningPrecedence='Explicit structured motion settings take precedence for the same preference. Preserve advanced text as additional creative direction; surface conflicting instructions for review rather than silently changing required actions. Approved speech, story intentions and technical validation remain authoritative.';
export function advancedMotionPreferences(config:Config){
 return Object.fromEntries(motionPreferenceFields.filter(k=>config.details?.fields[k]?.trim()).map(k=>[k,config.details!.fields[k]]));
}
/** Empty for legacy projects: introducing this feature does not change their requests. */
export function motionPlanningDirective(config:Config):string{
 const selected=config.motionPlanning;
 if(!selected)return '';
 const guidance=keys.map(k=>motionPlanningOptions[k].find(o=>o.value===selected[k])!.description).join(' ');
 return 'Motion & Animation planning preferences: '+JSON.stringify({settings:selected,advancedPreferences:advancedMotionPreferences(config)})+'. '+guidance+' '+motionPlanningPrecedence+' '+
  'These preferences do not authorize a new renderer, lip-sync, facial rigs, interpolation or paid models. Do not replace required physical movement with camera motion, silently remove action phases to fit the budget, or invent filler actions. Preserve intentional stills. If budget or production methods cannot satisfy the intended movement, preserve it and flag an alternative for explicit review. Never generate artwork as part of creative planning. ';
}
