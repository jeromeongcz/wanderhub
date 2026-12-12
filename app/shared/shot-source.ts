// Phase 8: the one rule for what a shot shows at a given time. Preview draws with it, and export uses the same decision
// (a shot with an active approved clip is its clip; otherwise its native picture). A clip plays from the shot's start,
// with no trim and no speed change, so clip time equals shot time.

export type ShotSource={kind:'clip';candidateId:string;sourceSeconds:number}|{kind:'native'};

export function shotSourceAt(shot:{seconds:number;sourceVideo?:{candidateId:string;trimStartSeconds?:number}|null},localSeconds:number):ShotSource{
  if(!shot.sourceVideo)return {kind:'native'};
  // Never past the last frame of the shot: the final instant stays on the last picture.
  const local=Math.min(Math.max(0,localSeconds),Math.max(0,shot.seconds-1e-6));
  // Phase 6: the clip plays from its chosen start, so its time is the shot's time plus that start.
  return {kind:'clip',candidateId:shot.sourceVideo.candidateId,sourceSeconds:(shot.sourceVideo.trimStartSeconds??0)+local};
}
