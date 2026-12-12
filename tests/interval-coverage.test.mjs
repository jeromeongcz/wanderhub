import assert from 'node:assert/strict';
import test from 'node:test';
import {keyframeCovered} from '../app/shared/interval-coverage.ts';

// Phase 9: a keyframe is covered only when the clips on both sides of it play.
test('a keyframe is covered only between two clip intervals, never at the opening',()=>{
  assert.equal(keyframeCovered([false,true,true,false],2),true,'between two clips');
  assert.equal(keyframeCovered([false,true,false,false],1),false,'a clip on one side only');
  assert.equal(keyframeCovered([true,true,false],1),true,'the opening clip and the first keyframe clip');
  assert.equal(keyframeCovered([true,false],0),false,'the opening is never covered by this rule');
  assert.equal(keyframeCovered([true,true,true],2),true,'the last keyframe of a run of clips');
  assert.equal(keyframeCovered([true],5),false,'an index outside the shot');
});
