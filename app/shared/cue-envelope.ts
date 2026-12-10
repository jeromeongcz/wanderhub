/** Source-clock envelope, shared by live preview and the native export staging path.
 * The source clock survives shot crops, automatic ducking splits and composition edits. */
export type CueFade={start:number;end:number;fadeIn:number;fadeOut:number};
export function cueEnvelopeGain(fade:CueFade|undefined,sourceTime:number):number{
  if(!fade)return 1;
  const clamp=(x:number)=>Math.max(0,Math.min(1,x));
  if(sourceTime<fade.start||sourceTime>fade.end)return 0;
  return Math.min(fade.fadeIn?clamp((sourceTime-fade.start)/fade.fadeIn):1,fade.fadeOut?clamp((fade.end-sourceTime)/fade.fadeOut):1);
}
export function cueFadeFilters(fade:CueFade):string[]{
  const {start,end,fadeIn,fadeOut}=fade;
  if(![start,end,fadeIn,fadeOut].every(Number.isFinite)||start<0||end<=start||fadeIn<0||fadeOut<0||fadeIn+fadeOut>end-start+1e-8)throw new Error('Invalid cue fade envelope.');
  const seconds=(n:number)=>n.toFixed(6);
  return [
    ...(fadeIn>0?['afade=t=in:st='+seconds(start)+':d='+seconds(fadeIn)+':curve=tri']:[]),
    ...(fadeOut>0?['afade=t=out:st='+seconds(end-fadeOut)+':d='+seconds(fadeOut)+':curve=tri']:[])
  ];
}
