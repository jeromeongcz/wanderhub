// Adaptive Motion V3 Phase 6: speech and face checks. Pure, synthetic shots; nothing is generated and no lip-sync is claimed.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSequence} from '../app/shared/sequences.ts';
import {speechPlanningFindings} from '../app/shared/speech-planning.ts';

// A four-second shot: Mateo stands at the gate, then steps; Mara listens. Each state lists the subjects it shows.
function shot({speaker='mateo',visibleLater=['mateo','mara'],faceLater=true,speech={start:1,end:3},movement=null,cast=['mateo','mara']}={}){
  const frames={...newSequence(4),id:'walk',kind:'background',fullFrame:true,method:'frames',subjectId:'town',track:'full-frame',alpha:false,description:'Walk',
    poses:['0s - Mateo at the gate','2s - Mateo steps forward'],frameHint:2,visualStateIds:['a','b'],stateDirections:[
      {state:'Mateo at the gate',change:'new-composition',preserve:'',stateId:'a',visibleSubjectIds:['mateo','mara']},
      {state:'Mateo steps forward',change:'structural',preserve:'',stateId:'b',visibleSubjectIds:visibleLater,subjectStates:[{identityId:speaker,faceVisible:faceLater}]}]};
  const line={...newSequence(4),id:'line',kind:'dialogue',subjectId:speaker,track:'speech',name:'Dialogue 1',start:speech.start,end:speech.end,method:'static',poses:[]};
  return {characterIds:cast,sequences:[frames,line],motionIntents:movement?[{id:'m',subjectId:speaker,start:movement.start,end:movement.end,visible:movement.visible}]:[]};
}

test('a speaker visible and face-readable across the line raises no speech warning, only the mouth limit',()=>{
  const [line]=speechPlanningFindings(shot());
  assert.equal(line.visible,true);assert.equal(line.faceVisible,true);
  assert.deepEqual(line.findings.map(f=>f.code),['mouth-unverified']);
  assert.equal(line.findings[0].severity,'info');
  assert.match(line.findings[0].detail,/not verified/);
});

test('a speaker hidden in a state the line is spoken over is flagged',()=>{
  const [line]=speechPlanningFindings(shot({visibleLater:['mara']}));
  assert.equal(line.visible,false);
  assert.ok(line.findings.some(f=>f.code==='speaker-hidden-while-speaking'&&f.severity==='warning'));
});

test('a hidden face while speaking is reported, and a moving speaker is noted without a lip-sync claim',()=>{
  const [line]=speechPlanningFindings(shot({faceLater:false,movement:{start:1.5,end:3.5,visible:'steps toward the gate'}}));
  assert.equal(line.faceVisible,false);
  assert.ok(line.findings.some(f=>f.code==='speaker-face-hidden'));
  const moving=line.findings.find(f=>f.code==='speaking-while-moving');
  assert.match(moving.detail,/steps toward the gate/);assert.match(moving.detail,/neither is lip-synced/);
  assert.equal(line.movingSameSubject,1);
});

test('a speaker outside the shot cast is flagged, and a line spoken over no visible state is not invented',()=>{
  const [line]=speechPlanningFindings(shot({speaker:'daniel',cast:['mateo','mara']}));
  assert.ok(line.findings.some(f=>f.code==='speaker-not-in-shot'));
  const sheet=shot();
  sheet.sequences[0]={...sheet.sequences[0],stateDirections:undefined};
  const [unknown]=speechPlanningFindings(sheet);
  assert.equal(unknown.visible,null,'unknown stays unknown when no state lists its subjects');
  assert.ok(!unknown.findings.some(f=>f.code==='speaker-hidden-while-speaking'));
});

test('narration has no speaker check, and it is never reported as lip-synced',()=>{
  const plan=shot();
  plan.sequences.push({...newSequence(4),id:'narr',kind:'narration',subjectId:'',track:'speech',name:'Narration',start:0,end:4,method:'static',poses:[]});
  const narration=speechPlanningFindings(plan).find(l=>l.kind==='narration');
  assert.deepEqual(narration.findings,[]);
});
