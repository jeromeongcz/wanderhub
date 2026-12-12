import assert from 'node:assert/strict';
import test from 'node:test';
import {pictureChanges,boundaryLabel,continuityGuidance,clipMovementNote} from '../app/shared/continuity.ts';

// Phase 8 continuity: notes come from the plan and never claim that two sides match.
test('the plan’s subject and framing changes are reported, and nothing is reported when the plan says nothing changes',()=>{
  assert.deepEqual(pictureChanges({identities:['Traveler'],framing:'Wide'},{identities:['Traveler'],framing:'wide'}),[]);
  assert.deepEqual(pictureChanges({identities:['Traveler'],framing:''},{identities:['Traveler','Dog'],framing:''}),['Visible subjects change: Traveler to Traveler, Dog.']);
  assert.deepEqual(pictureChanges({identities:[],framing:'Wide'},{identities:[],framing:'Close'}),['Framing changes: “Wide” to “Close”.']);
  assert.deepEqual(pictureChanges({identities:[],framing:''},{identities:[],framing:''}),[]);
});

test('boundaries are named by what sits on each side, and the guidance never claims continuity',()=>{
  assert.equal(boundaryLabel('native','clip',true,true),'Opening image to video');
  assert.equal(boundaryLabel('native','clip',true,false),'Keyframe image to video');
  assert.equal(boundaryLabel('clip','native',false,false),'Video to keyframe image');
  assert.equal(boundaryLabel('clip','clip',false,false),'Video to video');
  assert.match(continuityGuidance,/No visual comparison was run/);
  assert.doesNotMatch(continuityGuidance,/consistent|matches|same/i);
  assert.match(clipMovementNote,/native camera effects are off/);
});
