import assert from 'node:assert/strict';
import test from 'node:test';
import {sceneStatus} from '../app/shared/scene-status.ts';

// CR-012: status comes from records the app already keeps.
test('a scene moves through the derived statuses',()=>{
  assert.equal(sceneStatus({planned:false},[],false),'Not planned');
  assert.equal(sceneStatus({planned:true,approved:false},[{approved:false}],false),'Planning complete');
  assert.equal(sceneStatus({planned:true,approved:true},[{approved:true},{approved:false}],false),'Artwork pending');
  assert.equal(sceneStatus({planned:true,approved:true},[{approved:true},{approved:true}],false),'Ready for review');
  assert.equal(sceneStatus({planned:true,approved:true},[{approved:true},{approved:true}],true),'Completed');
});
