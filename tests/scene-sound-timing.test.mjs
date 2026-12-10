import assert from 'node:assert/strict';
import test from 'node:test';
import {placeSceneSound} from '../app/shared/scene-sound-timing.ts';

// Decision D3: scene sound is placed relative to its scene, keeps its authored timing, and is only cut at the scene or video edge.
test('a cue keeps its start, offset by its scene position on the master timeline',()=>{
  const placed=placeSceneSound({sceneStart:6,sceneSeconds:4,videoSeconds:20,cues:[{src:'wind.wav',slot:'bed',start:1,duration:2}]});
  assert.deepEqual(placed,[{src:'wind.wav',slot:'bed',start:7,duration:2,mediaStart:0}]);
});

test('a cue running past its scene is cut at the scene end, and past the video at the video end',()=>{
  const sceneEnd=placeSceneSound({sceneStart:0,sceneSeconds:4,videoSeconds:20,cues:[{src:'a.wav',slot:'effect',start:3,duration:3}]});
  assert.deepEqual(sceneEnd[0],{src:'a.wav',slot:'effect',start:3,duration:1,mediaStart:0});
  const videoEnd=placeSceneSound({sceneStart:18,sceneSeconds:10,videoSeconds:20,cues:[{src:'b.wav',slot:'bed',start:1,duration:5}]});
  assert.deepEqual(videoEnd[0],{src:'b.wav',slot:'bed',start:19,duration:1,mediaStart:0});
});

test('a cue that starts before the scene is trimmed from its start, keeping the right media position',()=>{
  const placed=placeSceneSound({sceneStart:5,sceneSeconds:5,videoSeconds:20,cues:[{src:'c.wav',slot:'effect',start:-2,duration:4}]});
  assert.deepEqual(placed[0],{src:'c.wav',slot:'effect',start:5,duration:2,mediaStart:2});
});

test('cues outside the scene or the video are dropped, and overlapping cues are kept as authored',()=>{
  const placed=placeSceneSound({sceneStart:0,sceneSeconds:5,videoSeconds:5,cues:[
    {src:'x.wav',slot:'effect',start:6,duration:1},
    {src:'y.wav',slot:'effect',start:1,duration:2},
    {src:'z.wav',slot:'bed',start:1.5,duration:2},
    {src:'empty.wav',slot:'bed',start:0,duration:0},
  ]});
  assert.deepEqual(placed.map(p=>p.src),['y.wav','z.wav'],'out-of-range and empty cues are dropped; overlaps stay');
});

test('invalid scene timing is refused',()=>{
  assert.throws(()=>placeSceneSound({sceneStart:-1,sceneSeconds:4,videoSeconds:20,cues:[]}),/from zero/);
  assert.throws(()=>placeSceneSound({sceneStart:0,sceneSeconds:Number.NaN,videoSeconds:20,cues:[]}),/finite/);
});
