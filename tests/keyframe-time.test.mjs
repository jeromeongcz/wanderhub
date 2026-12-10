import assert from 'node:assert/strict';
import test from 'node:test';
import {keyframeSeconds} from '../app/shared/keyframe-time.ts';

const seq=(poses)=>({start:0,end:4,poses,fullFrame:true});

test('even spans match playback when no pose times are authored',()=>{
  const sequence=seq(['a','b','c','d']);
  assert.equal(keyframeSeconds(sequence,4,1,30),1);
  assert.equal(keyframeSeconds(sequence,4,3,30),3);
});

test('authored pose times are used, not an even division (the review example)',()=>{
  const sequence=seq(['0.00s - a','1.33s - b','2.67s - c','3.96s - d']);
  // Each value is within half a frame of its authored time at 30 fps.
  const near=(actual,authored)=>assert.ok(Math.abs(actual-authored)<=0.5/30+1e-9,actual+' vs '+authored);
  near(keyframeSeconds(sequence,4,1,30),1.33);
  near(keyframeSeconds(sequence,4,2,30),2.67);
  near(keyframeSeconds(sequence,4,3,30),3.96);
});

test('times land on output frame boundaries at 24 and 30 fps',()=>{
  const sequence=seq(['0.00s - a','1.33s - b','2.67s - c','3.96s - d']);
  // 1.33 s at 24 fps is 31.92 frames: the boundary is frame 32, which is 1.333 s.
  assert.equal(keyframeSeconds(sequence,4,1,24),32/24);
  // 2.67 s at 30 fps is 80.1 frames: frame 80, which is 2.667 s.
  assert.equal(keyframeSeconds(sequence,4,2,30),80/30);
});

test('unknown times are null, not a guess',()=>{
  assert.equal(keyframeSeconds({start:0,end:4,poses:['a','b'],fullFrame:false},2,1,30),null);
  assert.equal(keyframeSeconds(seq(['a','b','c','d']),4,9,30),null);
  assert.equal(keyframeSeconds(seq(['a','b','c','d']),4,1,0),null);
});
