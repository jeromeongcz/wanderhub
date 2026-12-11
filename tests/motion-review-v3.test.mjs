// V3 Phase 5: reviewing and targeting one shot's visual states. Pure functions over synthetic sequences; no AI, no artwork.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSequence,stateDirectionAt,visualStateId,stateProgression} from '../app/shared/sequences.ts';
import {proposalBasis,isStaleProposal,stateTimeline,insertState,adjustStateTiming,proposalDiff,limitedAnimationDecision} from '../app/shared/motion-review.ts';
import {evaluateMotionCoverage} from '../app/shared/motion-coverage.ts';

// A four-second walk with three visual states, two stages of which are authored, and a manual direction on the middle one.
function walk(){
  return {...newSequence(4),id:'walk',name:'Walk',kind:'background',fullFrame:true,subjectId:'town',track:'full-frame',alpha:false,method:'frames',
    description:'Walk',poses:['0s - Mateo stands at the gate','2s - Mateo takes a step','3.5s - Mateo reaches the gate'],frameHint:3,
    visualStateIds:['open','middle','arrive'],stateDirections:[
      {state:'Mateo stands at the gate',change:'new-composition',preserve:'',stateId:'open',visibleSubjectIds:['mateo']},
      {state:'Mateo takes a step',change:'structural',preserve:'',stateId:'middle',manualOverride:true,visibleSubjectIds:['mateo'],subjectStates:[{identityId:'mateo',phase:'intermediate',action:'takes a step',changes:true}]},
      {state:'Mateo reaches the gate',change:'structural',preserve:'',stateId:'arrive',visibleSubjectIds:['mateo']}]};
}

test('the timeline shows each state with its window, overlapping movements, phase and expected change',()=>{
  const sequence=walk();
  const rows=stateTimeline(sequence,[{id:'step',start:1,end:3.4}],{open:'saved'});
  assert.deepEqual(rows.map(r=>[r.stateId,r.at,r.endAt]),[['open',0,2],['middle',2,3.5],['arrive',3.5,4]]);
  assert.deepEqual(rows[0].movementIds,['step']);assert.deepEqual(rows[2].movementIds,[]);
  assert.equal(rows[1].subjects[0].phase,'intermediate');assert.equal(rows[1].expectedChange,'structural');
  assert.equal(rows[0].artwork,'saved');assert.equal(rows[1].artwork,'unknown','unknown stays unknown');
});

test('inserting a state keeps every existing state ID and its manual direction',()=>{
  const {sequence,stateId}=insertState(walk(),{at:1,description:'Mateo lifts a foot'});
  assert.deepEqual(stateProgression(sequence).map(s=>s.at),[0,1,2,3.5]);
  assert.deepEqual(sequence.visualStateIds.filter(id=>id!==stateId),['open','middle','arrive']);
  assert.equal(stateDirectionAt(sequence,2).manualOverride,true,'the manual direction follows its state');
  assert.equal(visualStateId(sequence,2),'middle');
  assert.equal(sequence.poses[1],'1s - Mateo lifts a foot');
});

test('a state cannot be inserted at an invalid time, onto another state, into a still, or past the limit',()=>{
  const sequence=walk();
  assert.throws(()=>insertState(sequence,{at:0,description:'x'}),/after its first state/);
  assert.throws(()=>insertState(sequence,{at:4,description:'x'}),/before its end/);
  assert.throws(()=>insertState(sequence,{at:2,description:'x'}),/already at this time/);
  assert.throws(()=>insertState({...sequence,method:'static'},{at:1,description:'x'}),/multiple visual states/);
  assert.throws(()=>insertState(sequence,{at:1,description:'   '}),/Describe the inserted state/);
  const full={...sequence,poses:Array.from({length:24},(_,i)=>(0.1+i*0.15).toFixed(2)+'s - pose '+i),visualStateIds:undefined,stateDirections:undefined};
  assert.throws(()=>insertState({...full,end:10},{at:9,description:'x'}),/at most 24/);
});

test('timing can move only within the neighbouring states, and keeps the text and ID',()=>{
  const sequence=walk();
  const moved=adjustStateTiming(sequence,'middle',2.8);
  assert.equal(moved.poses[1],'2.8s - Mateo takes a step');
  assert.equal(stateDirectionAt(moved,1).manualOverride,true);
  assert.throws(()=>adjustStateTiming(sequence,'middle',3.6),/between its neighbours/);
  assert.throws(()=>adjustStateTiming(sequence,'middle',0),/between its neighbours/);
  assert.throws(()=>adjustStateTiming(sequence,'open',1),/first state is fixed/);
  assert.throws(()=>adjustStateTiming(sequence,'gone',1),/no longer in this sequence/);
});

test('a moved state stays technically valid only while its timing is valid',()=>{
  const sequence=walk();
  const intent={id:'step',subjectId:'mateo',visible:'takes a step',start:1,end:3.4,importance:'required',type:'walk',sequenceIds:['walk'],actionIds:[]};
  const ok=evaluateMotionCoverage(intent,[adjustStateTiming(sequence,'middle',2.8)],30,false,{seconds:4});
  assert.equal(ok.coverage,'covered');
});

test('a proposal shows added, retimed, reworded and unchanged states, and what artwork is new',()=>{
  const before=walk();
  const after=insertState(before,{at:1,description:'Mateo lifts a foot'}).sequence;
  const diff=proposalDiff(before,after);
  assert.equal(diff.added.length,1);assert.deepEqual(diff.unchanged.sort(),['arrive','middle','open']);
  assert.equal(diff.newArtwork,1);assert.equal(diff.artworkCompatibility,'unknown');
  const retimed=proposalDiff(before,adjustStateTiming(before,'middle',2.8));
  assert.deepEqual(retimed.retimed,['middle']);assert.equal(retimed.newArtwork,0);
  assert.equal(proposalDiff(before,before).artworkCompatibility,'none-needed');
  const reworded=proposalDiff(before,{...before,poses:['0s - Mateo stands at the gate','2s - Mateo runs','3.5s - Mateo reaches the gate']});
  assert.deepEqual(reworded.reworded,['middle']);assert.equal(reworded.newArtwork,1);
});

test('a proposal made against an older sequence is stale and refused',()=>{
  const sequence=walk();
  const proposal={basis:proposalBasis(sequence)};
  assert.equal(isStaleProposal(proposal,sequence),false);
  const edited=adjustStateTiming(sequence,'middle',2.8);
  assert.equal(isStaleProposal(proposal,edited),true);
});

test('a limited-animation decision is recorded as text and is bounded',()=>{
  const text=limitedAnimationDecision({decision:'limited',reason:'The still reads as a pause, which is the intent.',alternative:'A cut to the gate'});
  assert.match(text,/Limited animation accepted/);assert.match(text,/records a review decision only/);
  assert.match(text,/Alternative: A cut to the gate/);
  assert.throws(()=>limitedAnimationDecision({decision:'limited',reason:'  '}),/Explain/);
  assert.throws(()=>limitedAnimationDecision({decision:'alternative',reason:'x'.repeat(790),alternative:'y'.repeat(30)}),/under 800/);
});

test('a long gap inside a movement is suggested as a time only, never as written text',async()=>{
  const {suggestStateGaps} = await import('../app/shared/motion-review.ts');
  const sequence=walk();
  // The walk has states at 0, 2 and 3.5s. For a 4s movement the hold threshold is 4/3 s: both the 2s and 1.5s gaps are longer.
  const suggestions=suggestStateGaps(sequence,[{id:'step',start:0,end:4}]);
  assert.deepEqual(suggestions.map(s=>[s.at,s.afterStateId,s.beforeStateId]),[[1,'open','middle'],[2.75,'middle','arrive']]);
  assert.match(suggestions[0].reason,/Consider a state at 1s; you write what it shows/);
  assert.deepEqual(suggestStateGaps(sequence,[{id:'short',start:2.9,end:3.4}]),[],'a movement too short to need a state gets no suggestion');
  assert.deepEqual(suggestStateGaps({...sequence,method:'static'},[{id:'step',start:0,end:4}]),[],'still sequences are never suggested states');
});

test('each proposed state reports its added, retimed or reworded status with the times it moves between',async()=>{
  const {proposalStateRows} = await import('../app/shared/motion-review.ts');
  const before=walk();
  const after=insertState(before,{at:1,description:'Mateo lifts a foot'}).sequence;
  const rows=proposalStateRows(before,after);
  assert.deepEqual(rows.map(r=>[r.status,r.toAt]),[['unchanged',0],['added',1],['unchanged',2],['unchanged',3.5]]);
  const retimed=proposalStateRows(before,adjustStateTiming(before,'middle',2.8));
  assert.deepEqual(retimed.find(r=>r.stateId==='middle'),{stateId:'middle',status:'retimed',fromAt:2,toAt:2.8,description:'Mateo takes a step'});
  const removed=proposalStateRows(after,before).find(r=>r.status==='removed');
  assert.equal(removed.description,'Mateo lifts a foot');
});

test('the shot summary gives duration, movements, advisory range, findings and an unknown artwork cost until checked',async()=>{
  const {shotReviewSummary} = await import('../app/shared/motion-review.ts');
  const shot={seconds:4,motionIntents:[{id:'step',visible:'takes a step',start:1,end:3.4,planning:{complexity:'moderate'}}]};
  const report={occurrences:3,checks:[{message:'x'}],movements:[{intentId:'step',recommendation:{desiredRange:{min:4,max:6}},coverage:{findings:[{code:'a'}]}}]};
  const unknown=shotReviewSummary(shot,report,null);
  assert.equal(unknown.seconds,4);assert.equal(unknown.plannedStates,3);assert.equal(unknown.findings,2);
  assert.deepEqual(unknown.movements[0],{id:'step',visible:'takes a step',start:1,end:3.4,complexity:'moderate',advisory:'4–6 states (advisory)',findings:1});
  assert.deepEqual(unknown.artwork,{newImages:null,status:'unknown'});
  assert.deepEqual(shotReviewSummary(shot,report,{newImages:2}).artwork,{newImages:2,status:'checked'});
});

test('a recorded limited-animation decision leaves the technical status of the movement unchanged',async()=>{
  const {shotMotionPlanning} = await import('../app/shared/motion-scene-planning.ts');
  const {compile,config:cfg} = await import('./fixtures/adaptive-motion-scene.mjs').then(m=>({compile:m.compile,config:m.config}));
  const {fixture} = await import('./fixtures/adaptive-motion-scene.mjs');
  const draft=compile(fixture());
  const shot=draft.scenes[0].production.shots[0];
  const before=shotMotionPlanning(shot,cfg);
  const decided={...shot,planningReview:limitedAnimationDecision({decision:'limited',reason:'A still reads as a pause.'})};
  const after=shotMotionPlanning(decided,cfg);
  assert.deepEqual(after.movements.map(m=>m.technicalCoverage),before.movements.map(m=>m.technicalCoverage));
  assert.match(after.planningReview,/records a review decision only/);
});
