// V3 Phase 5: a movement-scoped AI expansion. The provider is never called: these tests use the pure repair functions
// with synthetic responses, which is the same path the engine uses after the provider returns.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture,compile,config} from './fixtures/adaptive-motion-scene.mjs';
import {scopedRepair} from '../app/server/creative/scoped-repair.mjs';
import {proposalBasis,isStaleProposal} from '../app/shared/motion-review.ts';
import {stateProgression,visualStateId} from '../app/shared/sequences.ts';

function scene(){
  const draft=compile(fixture());
  const shot=draft.scenes[0].production.shots.find(s=>s.sequences.some(x=>x.fullFrame&&x.method==='frames'));
  const seq=shot.sequences.find(x=>x.fullFrame&&x.method==='frames');
  return {draft,shot,seq};
}
function replacement(seq,shot,extra){
  const states=stateProgression(seq).map((s,i)=>({at:s.at,description:s.state,visibleSubjectIds:seq.stateDirections?.[i]?.visibleSubjectIds??[shot.characterIds[0]],preserve:'same'}));
  return {sequenceId:seq.id,method:'frames',effect:'',actions:[],states:extra?[...states,extra]:states};
}

test('a movement expansion targets only the named sequence and leaves the rest of the shot alone',()=>{
  const {draft,shot,seq}=scene();
  const repair=scopedRepair(draft,[shot.id],[],config,[seq.id]);
  assert.ok(repair.prompt.includes(seq.id),'the named movement is in the request');
  const other=shot.sequences.find(x=>x.id!==seq.id);
  if(other)assert.ok(!repair.prompt.includes(other.id),'other sequences are not sent');
  assert.throws(()=>scopedRepair(draft,[shot.id],[],config,['not-a-movement']),/not in the selected shots/);
  assert.throws(()=>scopedRepair(draft,[shot.id],[],config,[]),/Select 1–9 movements/);
});

test('an accepted expansion records what changes, the new artwork, and a basis for stale-check',()=>{
  const {draft,shot,seq}=scene();
  const before=JSON.stringify(draft);
  const out=scopedRepair(draft,[shot.id],[],config,[seq.id]).apply({replacements:[replacement(seq,shot,{at:1.2,description:'Mateo lifts his left foot',visibleSubjectIds:[shot.characterIds[0]],preserve:'same'})]});
  assert.equal(out.changes.length,1);
  const change=out.changes[0];
  assert.equal(change.diff.added.length,1);assert.equal(change.diff.newArtwork,1);assert.equal(change.diff.artworkCompatibility,'unknown');
  assert.ok(change.diff.unchanged.length>=1,'existing states keep their IDs');
  for(const id of change.diff.unchanged)assert.ok(seq.visualStateIds?.includes(id)||stateProgression(seq).some(s=>s.stateId===id),id);
  assert.equal(change.basis,proposalBasis(seq));
  assert.equal(JSON.stringify(draft),before,'the saved draft is not mutated by a proposal');
  assert.equal(isStaleProposal({basis:change.basis},seq),false);
});

test('an invalid expansion is refused and leaves no change, with its reason kept',()=>{
  const {draft,shot,seq}=scene();
  // A state outside the movement window is not a valid timestamp inside the shot.
  const outside=scopedRepair(draft,[shot.id],[],config,[seq.id]).apply({replacements:[replacement(seq,shot,{at:shot.seconds+5,description:'Mateo waves',visibleSubjectIds:[shot.characterIds[0]],preserve:'same'})]});
  assert.equal(outside.changes.length,0);
  assert.equal(outside.skipped.length,1);
  assert.ok(outside.skipped[0].reason,'the refusal has a reason');
  // A response with no new state is also refused.
  const none=scopedRepair(draft,[shot.id],[],config,[seq.id]).apply({replacements:[replacement(seq,shot)]});
  assert.equal(none.changes.length,0);
  assert.match(none.skipped[0].reason,/No new visual states/);
});

test('a proposal made for an older sequence is stale once the sequence changes',()=>{
  const {draft,shot,seq}=scene();
  const change=scopedRepair(draft,[shot.id],[],config,[seq.id]).apply({replacements:[replacement(seq,shot,{at:1.2,description:'Mateo lifts his left foot',visibleSubjectIds:[shot.characterIds[0]],preserve:'same'})]}).changes[0];
  const edited={...seq,poses:seq.poses.map((p,i)=>i===0?p+' ':p)};
  assert.equal(isStaleProposal({basis:change.basis},edited),true);
  assert.equal(visualStateId(seq,0)!==undefined,true);
});

test('an applied expansion keeps the shot duration, narration, dialogue and every other shot unchanged',()=>{
  const {draft,shot,seq}=scene();
  const shotBefore=structuredClone(shot);
  const otherShots=draft.scenes.flatMap(s=>s.production.shots).filter(q=>q.id!==shot.id).map(q=>structuredClone(q));
  const out=scopedRepair(draft,[shot.id],[],config,[seq.id]).apply({replacements:[replacement(seq,shot,{at:1.2,description:'Mateo lifts his left foot',visibleSubjectIds:[shot.characterIds[0]],preserve:'same'})]});
  const shotAfter=out.draft.scenes.flatMap(s=>s.production.shots).find(q=>q.id===shot.id);
  assert.equal(shotAfter.seconds,shotBefore.seconds,'authored duration is kept');
  assert.deepEqual(shotAfter.dialogue,shotBefore.dialogue,'dialogue is kept verbatim');
  assert.deepEqual(shotAfter.fields,shotBefore.fields,'narration and other fields are kept verbatim');
  for(const other of otherShots)assert.deepEqual(out.draft.scenes.flatMap(s=>s.production.shots).find(q=>q.id===other.id),other,'other shots are unchanged');
});
