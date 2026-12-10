// Master video audio (Phase 3): background music and scene sound (sound effects and beds) placed on the master timeline.
// Pure functions. The native export stages the files and calls these; the same schedule rules will drive the preview.
import {musicSchedule} from '../../shared/music-schedule.ts';
import {musicAudioMarkup,musicSegments} from '../../shared/music-markup.ts';
import {placeSceneSound} from '../../shared/scene-sound-timing.ts';

// Mixer tracks: 3 is the bed track in the existing native audio, 5 is the music track (decision D4 keeps speech separate).
export const SCENE_SOUND_TRACK=3;
export const MUSIC_TRACK=5;
const SPEECH=new Set(['narration','dialogue']);

/** Narration and dialogue on the master timeline. Only these duck the music (D4). */
export function speechIntervals(timeline){
  return timeline.flatMap(entry=>(entry.sequence?.audio??[])
    .filter(cue=>SPEECH.has(cue.kind))
    .map(cue=>({start:entry.start+cue.start,end:entry.start+cue.start+cue.duration})));
}

/**
 * Scene sound (beds and effects) for each planning scene, placed on the master timeline (D3). A scene's start and length come
 * from its entries on the timeline, so its sound stays with it. Voice tracks are not used here: narration is carried by the
 * sequence audio, and using both would repeat it.
 */
export function sceneSoundCues(timeline,sceneSound,videoSeconds){
  const scenes=new Map();
  for(const entry of timeline){
    if(!entry.sceneId)continue;
    const found=scenes.get(entry.sceneId);
    if(found)found.seconds+=entry.seconds;
    else scenes.set(entry.sceneId,{start:entry.start,seconds:entry.seconds});
  }
  const cues=[];
  for(const [sceneId,group] of scenes){
    const sound=sceneSound[sceneId];
    if(!sound)continue;
    const tracks=sound.tracks.filter(track=>track.slot==='bed'||track.slot==='effect');
    if(!tracks.length)continue;
    const placed=placeSceneSound({sceneStart:group.start,sceneSeconds:group.seconds,videoSeconds,
      cues:tracks.map(track=>({src:track.asset.id,slot:track.slot,start:0,duration:track.duration}))});
    for(const cue of placed){
      const track=tracks.find(t=>t.asset.id===cue.src&&t.slot===cue.slot);
      cues.push({asset:track.asset,slot:cue.slot,start:cue.start,duration:cue.duration,mediaStart:cue.mediaStart,
        volume:cue.slot==='bed'?sound.spec.bedGain:sound.spec.effectGain});
    }
  }
  return cues;
}

/** Background music segments: the schedule of Phase 2, with ducking from narration and dialogue only. */
export function musicPlan(timeline,videoSeconds,music,src){
  const schedule=musicSchedule({seconds:videoSeconds,speech:speechIntervals(timeline),track:{
    duration:music.duration,gain:music.settings.gain,loop:music.settings.loop,duck:music.settings.duck,
    fadeIn:music.settings.fadeIn,fadeOut:music.settings.fadeOut}});
  return musicSegments(schedule,src);
}

/**
 * The master audio timing, shared by the export and the browser preview so they cannot drift apart. Returns cues with their
 * asset reference (the caller supplies the file source) and the music segments with the music file's source left to the caller.
 */
export function masterAudioPlan({timeline,masterSound,videoSeconds}){
  const sceneCues=sceneSoundCues(timeline,masterSound.sceneSound,videoSeconds);
  const music=masterSound.music;
  const segments=music?musicPlan(timeline,videoSeconds,music,music.asset.id):[];
  return {sceneCues,music:segments,musicAsset:music?.asset??null};
}

/** Audio elements for the master video. Cues and music segments are separate mixer tracks. */
export function masterAudioMarkup({sceneCues,musicSegments:segments}){
  const sceneMarkup=musicAudioMarkup(sceneCues.map(cue=>({src:cue.src,start:cue.start,duration:cue.duration,mediaStart:cue.mediaStart,volume:cue.volume})),'master-scene',SCENE_SOUND_TRACK);
  const musicMarkup=musicAudioMarkup(segments,'master-music',MUSIC_TRACK);
  return sceneMarkup+musicMarkup;
}
