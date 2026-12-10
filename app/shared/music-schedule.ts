// Background music schedule (Phase 2). Pure: the same function will drive the preview and the native export (Phase 3),
// so timing and volume match in both. Speech means narration and dialogue cues only (decision D4).

export type MusicTrackSettings={duration:number;gain:number;loop:boolean;duck:boolean;fadeIn:number;fadeOut:number};
export type Interval={start:number;end:number};
export type MusicClip={start:number;end:number;mediaStart:number};
export type GainPoint={t:number;gain:number};
export type MusicSchedule={seconds:number;clips:MusicClip[];envelope:GainPoint[];speech:Interval[]};

// Decision D4: speech lowers the music to this share of its configured volume.
export const SCHEDULE_DUCK_LEVEL=0.36;
// Timing of the ducking ramps and the merge rule. Speech closer together than MERGE_GAP is treated as one interval,
// so the music does not rise and fall between two nearby lines.
export const DUCK_ATTACK=0.2;
export const DUCK_RELEASE=0.5;
export const MERGE_GAP=0.3;
const STEP=0.05;
const EPS=1e-9;

function assertFinite(value:number,name:string){
  if(typeof value!=='number'||!Number.isFinite(value))throw new Error(`${name} must be a finite number.`);
}

/** Merge speech intervals that overlap or sit within MERGE_GAP of each other, after clipping them to the video. */
export function mergeSpeech(intervals:readonly Interval[],seconds:number):Interval[]{
  const clipped=intervals
    .map(i=>({start:Math.max(0,i.start),end:Math.min(seconds,i.end)}))
    .filter(i=>Number.isFinite(i.start)&&Number.isFinite(i.end)&&i.end>i.start)
    .sort((a,b)=>a.start-b.start);
  const merged:Interval[]=[];
  for(const interval of clipped){
    const last=merged.at(-1);
    if(last&&interval.start<=last.end+MERGE_GAP)last.end=Math.max(last.end,interval.end);
    else merged.push({...interval});
  }
  return merged;
}

/** How far the music is ducked at time t, from 0 (full volume) to 1 (fully ducked), with ramps at each edge. */
export function duckAmount(t:number,speech:readonly Interval[]):number{
  let amount=0;
  for(const {start,end} of speech){
    let level=0;
    if(t>=start&&t<=end)level=1;
    else if(t<start&&t>=start-DUCK_ATTACK)level=1-(start-t)/DUCK_ATTACK;
    else if(t>end&&t<=end+DUCK_RELEASE)level=1-(t-end)/DUCK_RELEASE;
    amount=Math.max(amount,level);
  }
  return amount;
}

/** Where the music plays: loops fill the video, a track longer than the video is trimmed, and a short track without loop stops. */
export function musicClips(seconds:number,track:MusicTrackSettings):MusicClip[]{
  const clips:MusicClip[]=[];
  if(track.loop){
    for(let start=0;start<seconds-EPS;start+=track.duration){
      const end=Math.min(seconds,start+track.duration);
      clips.push({start,end,mediaStart:0});
    }
  }else{
    const end=Math.min(seconds,track.duration);
    if(end>0)clips.push({start:0,end,mediaStart:0});
  }
  return clips;
}

/** Full schedule: clips plus a gain envelope (fades, ducking) sampled at the boundaries of every ramp. */
export function musicSchedule(input:{seconds:number;track:MusicTrackSettings;speech:readonly Interval[]}):MusicSchedule{
  const {seconds,track}=input;
  assertFinite(seconds,'Video length');
  if(seconds<=0)throw new Error('Video length must be greater than zero.');
  assertFinite(track.duration,'Track duration');
  if(track.duration<=0)throw new Error('Track duration must be greater than zero.');
  assertFinite(track.gain,'Volume');
  if(track.gain<0||track.gain>1)throw new Error('Volume must be from 0 to 1.');
  for(const key of ['fadeIn','fadeOut'] as const){
    assertFinite(track[key],key);
    if(track[key]<0||track[key]>10)throw new Error('Fades must be from 0 to 10 seconds.');
  }
  const clips=musicClips(seconds,track);
  const speech=track.duck?mergeSpeech(input.speech,seconds):[];
  const musicEnd=clips.length?clips.at(-1)!.end:0;
  const inClip=(t:number)=>clips.some(c=>t>=c.start-EPS&&t<=c.end+EPS);
  const gainAt=(t:number):number=>{
    if(!inClip(t))return 0;
    let gain=track.gain;
    if(track.fadeIn>0&&t<track.fadeIn)gain*=Math.max(0,t)/track.fadeIn;
    if(track.fadeOut>0&&musicEnd-t<track.fadeOut)gain*=Math.max(0,musicEnd-t)/track.fadeOut;
    if(speech.length)gain*=1-duckAmount(t,speech)*(1-SCHEDULE_DUCK_LEVEL);
    return gain;
  };
  // Sample on a fixed grid, plus the edges of every clip, speech interval and ramp, so linear segments are exact.
  const times=new Set<number>([0,seconds]);
  for(let t=0;t<=seconds+EPS;t+=STEP)times.add(Math.min(seconds,+t.toFixed(4)));
  for(const c of clips)for(const t of [c.start,c.end,c.start-EPS,c.end+EPS])if(t>=0&&t<=seconds)times.add(+t.toFixed(4));
  for(const s of speech)for(const t of [s.start-DUCK_ATTACK,s.start,s.end,s.end+DUCK_RELEASE])if(t>=0&&t<=seconds)times.add(+t.toFixed(4));
  for(const t of [track.fadeIn,musicEnd-track.fadeOut])if(t>=0&&t<=seconds)times.add(+t.toFixed(4));
  const envelope=[...times].sort((a,b)=>a-b).map(t=>({t,gain:+gainAt(t).toFixed(4)}));
  return {seconds,clips,envelope,speech};
}
