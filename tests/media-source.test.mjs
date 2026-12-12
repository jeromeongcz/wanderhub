import assert from 'node:assert/strict';
import test from 'node:test';
import {pictureSource,shotSource,keyframeCovered} from '../app/shared/media-source.ts';

// Phase 7: source labels are concise and separate from approval status.
test('a picture is labelled by where it came from',()=>{
  assert.equal(pictureSource({source:'upload'}),'Uploaded Image');
  assert.equal(pictureSource({source:'generated'}),'Generated Image');
  assert.equal(pictureSource({}),'Generated Image');
  assert.equal(pictureSource(undefined),'Generated Image');
});

test('a shot shows one source: full-shot video first, then hybrid, uploaded video, native animation, or its picture',()=>{
  const base={videoKeyframes:0,animated:false,picture:'Generated Image'};
  assert.equal(shotSource({...base,fullShotVideo:true,animated:true,videoKeyframes:2}),'Full-Shot Video');
  assert.equal(shotSource({...base,fullShotVideo:false,animated:true,videoKeyframes:1}),'Hybrid');
  assert.equal(shotSource({...base,fullShotVideo:false,animated:false,videoKeyframes:1}),'Uploaded Video');
  assert.equal(shotSource({...base,fullShotVideo:false,animated:true}),'Native Animation');
  assert.equal(shotSource({...base,fullShotVideo:false,picture:'Uploaded Image'}),'Uploaded Image');
});

test('keyframes are covered only while the shot plays its approved full-shot video',()=>{
  assert.equal(keyframeCovered(true),true);
  assert.equal(keyframeCovered(false),false);
});
