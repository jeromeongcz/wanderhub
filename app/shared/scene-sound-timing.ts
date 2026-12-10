// Scene sound (sound effects and ambient beds) placed on the master timeline (decision D3).
// A cue's start is relative to its scene. The cue keeps its authored start and length; it is only cut where it would
// run past its scene or past the video. Cues may overlap on purpose; nothing is merged or repeated here.

export type SceneCue={src:string;start:number;duration:number;slot:'bed'|'effect'|'voice'};
export type PlacedCue={src:string;slot:SceneCue['slot'];start:number;duration:number;mediaStart:number};

export function placeSceneSound(input:{sceneStart:number;sceneSeconds:number;videoSeconds:number;cues:readonly SceneCue[]}):PlacedCue[]{
  const {sceneStart,sceneSeconds,videoSeconds}=input;
  for(const [name,value] of [['Scene start',sceneStart],['Scene length',sceneSeconds],['Video length',videoSeconds]] as const){
    if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new Error(`${name} must be a finite number from zero.`);
  }
  const end=Math.min(sceneStart+sceneSeconds,videoSeconds);
  const placed:PlacedCue[]=[];
  for(const cue of input.cues){
    if(!(cue.duration>0)||!Number.isFinite(cue.start)||!Number.isFinite(cue.duration))continue;
    const start=sceneStart+cue.start;
    const from=Math.max(start,sceneStart,0);
    const to=Math.min(start+cue.duration,end);
    if(to-from<=1e-6)continue;
    placed.push({src:cue.src,slot:cue.slot,start:from,duration:to-from,mediaStart:from-start});
  }
  return placed;
}
