import assert from 'node:assert/strict';
import test from 'node:test';
import {MUSIC_TRACK,SCENE_SOUND_TRACK,masterAudioMarkup,musicPlan,sceneSoundCues,speechIntervals} from '../app/server/export/master-audio.mjs';
import {defaultSound} from '../app/shared/sound.ts';

// Master audio, Phase 3 (pure). Timeline entries are shaped like the native export's timeline.
const entry=(over)=>({seconds:4,start:0,sceneId:'scene-a',sequence:{audio:[]},...over});
const asset=id=>({id,mime:'audio/wav'});

test('only narration and dialogue are speech; sound cues never count (D4)',()=>{
  const timeline=[entry({start:0,sequence:{audio:[
    {kind:'narration',start:1,duration:2},{kind:'dialogue',start:2,duration:1},{kind:'sound',start:0,duration:4}]}}),
    entry({start:4,sequence:{audio:[{kind:'narration',start:0.5,duration:1}]}})];
  assert.deepEqual(speechIntervals(timeline),[{start:1,end:3},{start:2,end:3},{start:4.5,end:5.5}]);
});

test('scene sound is grouped per scene, keeps its scene start, and is cut at the scene and video edges',()=>{
  const timeline=[entry({start:0,seconds:4,sceneId:'a'}),entry({start:4,seconds:4,sceneId:'a'}),entry({start:8,seconds:4,sceneId:'b'})];
  const sceneSound={
    a:{spec:{...defaultSound,bedGain:0.3,effectGain:0.1},tracks:[{slot:'bed',duration:20,asset:asset('bed-a')}]},
    b:{spec:{...defaultSound},tracks:[{slot:'effect',duration:10,asset:asset('fx-b')},{slot:'voice',duration:5,asset:asset('v-b')}]},
  };
  const cues=sceneSoundCues(timeline,sceneSound,10);
  const bed=cues.find(c=>c.asset.id==='bed-a');
  assert.deepEqual([bed.start,bed.duration,bed.mediaStart,bed.volume],[0,8,0,0.3],'the bed runs the length of scene a, once');
  const fx=cues.find(c=>c.asset.id==='fx-b');
  assert.deepEqual([fx.start,fx.duration],[8,2],'the effect is cut at the video end');
  assert.equal(cues.some(c=>c.asset.id==='v-b'),false,'voice is not used by scene sound');
  assert.equal(cues.filter(c=>c.asset.id==='bed-a').length,1,'no duplicate of the bed');
});

test('a sound effect does not duck the music, but narration does',()=>{
  const withEffect=[entry({start:0,seconds:4,sequence:{audio:[{kind:'sound',start:0,duration:4}]}})];
  const withSpeech=[entry({start:0,seconds:4,sequence:{audio:[{kind:'narration',start:1,duration:2}]}})];
  const track={duration:10,gain:0.5,loop:false,duck:true,fadeIn:0,fadeOut:0};
  const quiet=musicPlan(withEffect,4,{duration:10,settings:{gain:0.5,loop:false,duck:true,fadeIn:0,fadeOut:0}},'m.wav');
  assert.ok(quiet.every(s=>Math.abs(s.volume-0.5)<0.01),'no ducking from a sound effect');
  const ducked=musicPlan(withSpeech,4,{duration:10,settings:{gain:0.5,loop:false,duck:true,fadeIn:0,fadeOut:0}},'m.wav');
  assert.ok(ducked.some(s=>s.volume<0.25),'speech ducks the music');
  assert.ok(track.duck);
});

test('the markup puts scene sound and music on their own mixer tracks with unique ids',()=>{
  const html=masterAudioMarkup({
    sceneCues:[{src:'bed.wav',start:0,duration:8,mediaStart:0,volume:0.3}],
    musicSegments:[{src:'music.wav',start:0,duration:4,mediaStart:0,volume:0.25},{src:'music.wav',start:4,duration:4,mediaStart:0,volume:0.25}],
  });
  assert.match(html,new RegExp(`data-track-index="${SCENE_SOUND_TRACK}"`));
  assert.match(html,new RegExp(`data-track-index="${MUSIC_TRACK}"`));
  const ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,'ids are unique');
  assert.equal(ids.length,3);
});

import {masterAudioPlan} from '../app/server/export/master-audio.mjs';

test('the shared plan carries scene cues with their asset and the music only when it is included',()=>{
  const timeline=[entry({start:0,seconds:6,sceneId:'a',sequence:{audio:[{kind:'narration',start:1,duration:2}]}})];
  const sceneSound={a:{spec:{...defaultSound,bedGain:0.3,effectGain:0.1},tracks:[{slot:'bed',duration:20,asset:asset('bed-a')}]}};
  const music={asset:asset('music-1'),duration:30,settings:{gain:0.25,loop:true,duck:true,fadeIn:0,fadeOut:0}};
  const withMusic=masterAudioPlan({timeline,masterSound:{sceneSound,music},videoSeconds:6});
  assert.equal(withMusic.sceneCues[0].asset.id,'bed-a');
  assert.equal(withMusic.musicAsset.id,'music-1');
  assert.ok(withMusic.music.length>=2,'music is split at the speech so it can duck');
  assert.ok(withMusic.music.some(s=>s.volume<0.25),'narration ducks the music');
  const sceneOnly=masterAudioPlan({timeline,masterSound:{sceneSound,music:null},videoSeconds:6});
  assert.equal(sceneOnly.musicAsset,null);
  assert.deepEqual(sceneOnly.music,[],'no music without the music track (single-scene export)');
  // The bed is ducked under the narration (1 to 3 s), so it is carried as three pieces that cover the same 6 s.
  assert.equal(sceneOnly.sceneCues.length,3,'scene sound still carried for a single scene, ducked under speech');
  assert.equal(sceneOnly.sceneCues.reduce((n,c)=>n+c.duration,0),6);
});
