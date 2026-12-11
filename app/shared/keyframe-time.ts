import {poseDurations} from './image-generation-v2.ts';

/**
 * Presentation time of one keyframe (CR-006). It uses the same timing as playback: authored pose times when they exist,
 * otherwise the sequence span divided evenly. The result is aligned to the output frame boundary at `fps`.
 * Returns null when the time cannot be known, so the UI shows no timestamp rather than a wrong one.
 */
export function keyframeSeconds(sequence:{start:number;end:number;poses:string[];fullFrame?:boolean},count:number,index:number,fps:number,alignToFrame=true):number|null{
  if(!sequence.fullFrame||!(count>0)||index<0||index>=count||!(sequence.end>sequence.start)||!(fps>0))return null;
  let durations:number[]|null;
  try{durations=poseDurations(sequence.poses,count,sequence.start,sequence.end);}catch{return null;}
  const each=(sequence.end-sequence.start)/count;
  const before=(durations??Array.from({length:count},()=>each)).slice(0,index).reduce((sum,d)=>sum+d,0);
  const time=sequence.start+before;
  return alignToFrame?Math.round(time*fps)/fps:time;
}
