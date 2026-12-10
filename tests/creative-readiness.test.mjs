import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluateCreativeReadiness} from '../app/shared/creative-readiness.ts';

const words=n=>Array.from({length:n},(_,i)=>'w'+i).join(' ');
const scene=(title,seconds,narrationWords,extra={})=>({title,seconds,narration:words(narrationWords),dialogue:[],production:null,...extra});

test('no scenes is Not started, and nothing can be approved or passed forward',()=>{
  const r=evaluateCreativeReadiness({scenes:[],scriptApproved:false});
  assert.equal(r.script.status,'Not started');
  assert.equal(r.script.canApprove,false);
  assert.equal(r.script.canForward,false);
});

test('speech that overflows blocks script approval and forward navigation, with the total and the scene count',()=>{
  // 40 words is 17s of speech; 4s and 1s of screen time are short by 13s and 16s.
  const r=evaluateCreativeReadiness({scenes:[scene('A',4,40),scene('B',1,40),scene('C',20,40)],scriptApproved:false});
  assert.equal(r.script.status,'Needs attention');
  assert.equal(r.script.canApprove,false);
  assert.equal(r.script.canForward,false);
  assert.equal(r.sceneSpeech.length,2);
  assert.equal(r.totalDeficit,29);
  assert.match(r.script.blocking[0],/2 scenes need 29s more speech time/);
  assert.deepEqual(r.script.actions,['rebalance','manual-timing','lengthen','edit-script']);
});

test('speech that exactly fits the duration is not an overflow',()=>{
  // 40 words is 17s, so a 17s scene is exact.
  const r=evaluateCreativeReadiness({scenes:[scene('Exact',17,40)],scriptApproved:false});
  assert.equal(r.sceneSpeech.length,0);
  assert.equal(r.script.status,'Ready');
  assert.equal(r.script.canApprove,true);
  assert.equal(r.script.canForward,true);
});

test('the script’s own checks still block approval, and the speech check adds to them',()=>{
  const r=evaluateCreativeReadiness({scenes:[scene('Exact',17,40)],scriptApproved:false,scriptChecks:['Scene lengths must add up to the planned duration.']});
  assert.equal(r.script.canApprove,false);
  assert.deepEqual(r.script.blocking,['Scene lengths must add up to the planned duration.']);
});

test('an approved script with speech overflow stays approved, is flagged, and stays reachable (D1)',()=>{
  const r=evaluateCreativeReadiness({scenes:[scene('A',4,40)],scriptApproved:true});
  assert.equal(r.script.status,'Approved');
  assert.equal(r.script.correctionNeeded,true);
  assert.equal(r.script.canForward,true);
  assert.equal(r.script.canApprove,false);
  assert.deepEqual(r.script.blocking,[]);
  assert.match(r.script.warnings[0],/unresolved speech overflow in 1 scene/);
});

test('shot-level overflow is reported for that shot only; the other shots and the scene are unaffected (D2)',()=>{
  const production={shots:[
    {title:'Long shot',seconds:2,narration:words(40)},
    {title:'Fits',seconds:20,narration:words(10)},
    {title:'Exact',seconds:17,narration:words(40)},
  ]};
  const r=evaluateCreativeReadiness({scenes:[scene('A',39,0,{production})],scriptApproved:true});
  assert.deepEqual(r.shotSpeech.map(x=>[x.shotIndex,x.shotTitle,x.deficit]),[[0,'Long shot',15]]);
  assert.equal(r.sceneSpeech.length,0,'the scene’s own speech fits, so the script is not blocked by the shot');
});

test('unplanned scenes are not blocked by shot checks, and their scene-level speech is still checked',()=>{
  const r=evaluateCreativeReadiness({scenes:[scene('Unplanned',4,40,{production:{shots:[]}})],scriptApproved:false});
  assert.equal(r.shotSpeech.length,0);
  assert.equal(r.script.canApprove,false,'scene-level speech still blocks the script');
});
