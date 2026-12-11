// A movement whose planned coverage asks for more states is repairable, so Repair all and the motion review show it again.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture,compile,config} from './fixtures/adaptive-motion-scene.mjs';
import {inspectProduction} from '../app/shared/creative-review.ts';
import {repairCandidates,scopedRepair} from '../app/server/creative/scoped-repair.mjs';
import {stateProgression} from '../app/shared/sequences.ts';

test('planned motion that needs more states is a repairable warning, and only with adaptive motion planning on',()=>{
  const draft=compile(fixture());
  const shot=draft.scenes[0].production.shots.find(s=>s.sequences.some(x=>x.fullFrame&&x.method==='frames'));
  const seq=shot.sequences.find(x=>x.fullFrame&&x.method==='frames');
  const issues=inspectProduction({draft,config,kind:'Folklore',concept:'Premise',library:[]}).issues;
  const planned=issues.find(i=>i.id?.startsWith('["planned-motion"')&&i.shotId===shot.id);
  assert.ok(planned,'the planned-motion warning exists for this shot');
  assert.equal(planned.repair,'motion');assert.equal(planned.sequenceId,seq.id);
  assert.ok(repairCandidates(draft,config).some(q=>q.id===shot.id),'the shot is a repair candidate with adaptive planning');
  assert.ok(!repairCandidates(draft).some(q=>q.id===shot.id),'without adaptive planning the shot is not a candidate');
});

test('an expansion on a planned-gap movement is proposed, names only that movement, and keeps its existing states',()=>{
  const draft=compile(fixture());
  const shot=draft.scenes[0].production.shots.find(s=>s.sequences.some(x=>x.fullFrame&&x.method==='frames'));
  const seq=shot.sequences.find(x=>x.fullFrame&&x.method==='frames');
  const repair=scopedRepair(draft,[shot.id],[],config,[seq.id]);
  assert.ok(repair.prompt.includes(seq.id));
  const states=stateProgression(seq).map((s,i)=>({at:s.at,description:s.state,visibleSubjectIds:seq.stateDirections?.[i]?.visibleSubjectIds??[shot.characterIds[0]],preserve:'same'}));
  const out=repair.apply({replacements:[{sequenceId:seq.id,method:'frames',effect:'',actions:[],states:[...states,{at:1.2,description:'Mateo lifts his left foot',visibleSubjectIds:[shot.characterIds[0]],preserve:'same'}]}]});
  assert.equal(out.changes.length,1,JSON.stringify(out.skipped));
  assert.equal(out.changes[0].diff.added.length,1);
  assert.equal(out.changes[0].diff.unchanged.length,states.length,'every existing state keeps its ID');
});
