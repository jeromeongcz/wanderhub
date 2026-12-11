/** A corrected shot prompt, assembled on the server from the current requirements in order of precedence. Whole parts
 * only: optional detail is left out first, and nothing required is ever cut. Counts are characters and words, not tokens. */
type Fragment={label:string;value:string};
export const promptLimits={characters:3800,words:300};

const stateLabels=['Current visual state','Complete artwork direction','Shot description','Visible subjects'];
const identity=(label:string)=>/identity if visible$|continuity|^visible text$|^elements changing now$/i.test(label);
const scene=/^(shot composition|shot framing|framing|camera angle|camera direction|perspective|visual focus|subject placement|composition|location appearance|lighting|atmosphere|foreground|midground|background|state precedence)$/i;
const words=(text:string)=>text.split(/\s+/).filter(Boolean).length;

export function assembleCorrection({prompt,fragments=[],style,correction}:{prompt:string;fragments?:Fragment[];style:{name:string;positive:string};correction:string}){
  const line=(f:Fragment)=>f.label+': '+f.value;
  const rest=fragments.filter(f=>f.label!=='Rendering style'&&f.value);
  const pick=(match:(label:string)=>boolean)=>rest.filter(f=>match(f.label)).map(line);
  const state=pick(l=>stateLabels.includes(l)).sort((a,b)=>stateLabels.findIndex(l=>a.startsWith(l))-stateLabels.findIndex(l=>b.startsWith(l)));
  const required=['Rendering style: '+style.name+'; '+style.positive,
    // A shot without compiled parts keeps its whole stored prompt: it cannot be reduced safely.
    ...(rest.length?state:[prompt]),'Correction: '+correction.trim(),...pick(identity)];
  const used=new Set([...state,...pick(identity)]);
  const optional=[...pick(l=>scene.test(l)),...pick(l=>!scene.test(l)&&!identity(l)&&!stateLabels.includes(l))].filter(x=>!used.has(x));
  const fits=(parts:string[])=>{const text=parts.join(', ');return text.length<=promptLimits.characters&&words(text)<=promptLimits.words;};
  if(!fits(required))return {positive:null,omitted:[] as string[]};
  const kept=[...required],omitted:string[]=[];
  for(const part of optional)if(fits([...kept,part]))kept.push(part);else omitted.push(part.split(':')[0]!);
  return {positive:kept.join(', '),omitted};
}
