/** Whether saved artwork was made in the project's rendering style. Artwork with no recorded style is never called a match. */
export type StyleMatch='match'|'other'|'unverified';
export const styleMatch=(made:string|null|undefined,selected:string|null|undefined):StyleMatch=>
  !made||!selected?'unverified':made===selected?'match':'other';

export type StyleImpact={style:string;references:number;shotPictures:number;unrecorded:number};
const count=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
export function styleImpactMessage({style,references,shotPictures,unrecorded}:StyleImpact){
  if(!references&&!shotPictures&&!unrecorded)return '';
  return [
    references||shotPictures?'Changing to '+style+' marks '+[references?count(references,'approved reference','approved references'):'',shotPictures?count(shotPictures,'shot picture in use','shot pictures in use'):''].filter(Boolean).join(' and ')+' as outdated.':'',
    unrecorded?count(unrecorded,'approved reference has','approved references have')+' no recorded style and cannot be checked.':'',
    'Everything stays in history; nothing is generated or deleted.',
  ].filter(Boolean).join(' ');
}
