import {windowTrack} from '../../shared/shot-window.ts';

// All src values come from staged, sanitized names, not user-facing labels.
// The pieces of a track in scene time: where each piece starts, how long it plays, its volume, and where in the media it starts.
export function trackPieces(track,spec,sceneSeconds){
  const offset=track.slot==='voice'?spec.voiceOffset:0;
  const available=Math.min(track.duration??sceneSeconds,sceneSeconds-offset);
  if(!(available>0))return [];
  const gain=track.slot==='voice'?spec.voiceGain:track.slot==='bed'?spec.bedGain:spec.effectGain;
  if(track.slot!=='bed'||!spec.ducking||!(track.voiceDuration>0))return [{key:track.slot,start:offset,span:available,vol:gain,trim:0,slot:track.slot}];
  const begin=Math.min(available,spec.voiceOffset);
  const end=Math.min(available,spec.voiceOffset+track.voiceDuration);
  return [{key:'bed-start',start:0,span:begin,vol:gain,trim:0,slot:'bed'},{key:'bed-duck',start:begin,span:end-begin,vol:gain*.36,trim:begin,slot:'bed'},
    {key:'bed-end',start:end,span:available-end,vol:gain,trim:end,slot:'bed'}];
}

function element(track,key,start,span,vol,trim,sceneStart,prefix){
  return span>.001&&vol>0?
    `<audio class="clip" id="${prefix}-${key}" src="${track.src}" data-start="${(sceneStart+start).toFixed(4)}" data-media-start="${trim.toFixed(4)}" data-duration="${span.toFixed(4)}" data-track-index="${track.slot==='voice'?2:track.slot==='bed'?3:4}" data-volume="${vol}"></audio>`:'';
}

export function nativeAudio(track,spec,sceneSeconds,sceneStart=0,prefix='clip'){
  return trackPieces(track,spec,sceneSeconds).map(p=>element(track,p.key,p.start,p.span,p.vol,p.trim,sceneStart,prefix)).join('');
}

/** Phase 8 step 3: the parts of a track that fall inside a window of its shot, at window time. The shot is `shotSeconds` long. */
export function nativeAudioWindow(track,spec,shotSeconds,from,length,sceneStart=0,prefix='clip'){
  return trackPieces(track,spec,shotSeconds).flatMap(p=>{
    const w=windowTrack({start:p.start,offset:p.trim,duration:p.span},from,length);
    return w?[element(track,p.key,w.start,w.duration,p.vol,w.offset,sceneStart,prefix)]:[];
  }).join('');
}
