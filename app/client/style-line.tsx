import {styleEvidence} from '../shared/style-compatibility.ts';

/** One wording for style information, so every screen says the same thing. `compact` keeps narrow lists readable:
 * the style and whether it matches, with the full record on hover and for screen readers. */
export function StyleLine({meta,selected,compact=false}:{meta:Parameters<typeof styleEvidence>[0];selected?:string|null;compact?:boolean}){
  const full=styleEvidence(meta,selected);
  return compact?<small className="style-line" title={full} aria-label={full}>{full.split(' · ').slice(0,2).join(' · ')}</small>:<small className="style-line">{full}</small>;
}
