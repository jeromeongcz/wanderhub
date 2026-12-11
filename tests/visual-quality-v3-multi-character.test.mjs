// V3 Phase 5: structured subject assignment, identity choice among several subjects, and anonymous extras and crowds.
// Mock ComfyUI only; the checks read the planned text and the prompts, not the pictures.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {scenarioDraft,scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';
import {selectShotReference} from '../app/shared/image-generation-v2.ts';
import {anonymousImportance,subjectFacings,subjectDepths} from '../app/shared/sequences.ts';
import {checkVisualStates} from '../app/shared/visual-state-checks.ts';

test('extras and crowds are never given an individual reference, and the importance levels are fixed',()=>{
  assert.deepEqual([...anonymousImportance].sort(),['crowd','extra']);
  // An anonymous extra that is marked as not conditioned never wins the reference, even when it is named in the framing.
  const chosen=selectShotReference([
    {id:'extra',name:'Shopper',kind:'character',enabled:false,available:true,importance:'extra',acting:true},
    {id:'mara',name:'Mara',kind:'character',enabled:true,available:true,importance:'supporting',acting:false}],'Close-up of Shopper').selectedId;
  assert.equal(chosen,'mara');
  assert.ok(subjectFacings.includes('toward camera')&&subjectDepths.includes('foreground'));
});

test('a planned three-character state carries position, facing, target and stillness into its prompt',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f,{draft:(draft)=>{
    const shot=draft.scenes[0].production.shots.find(s=>s.id==='three-interacting');
    shot.sequences[0].stateDirections[1]={...shot.sequences[0].stateDirections[1],primaryConditioningId:'mateo',subjectStates:[
      {identityId:'mateo',importance:'primary',facing:'left profile',depth:'foreground',target:'the brass handle',action:'reaches for the brass handle',changes:true},
      {identityId:'mara',importance:'secondary',facing:'toward camera',depth:'midground',changes:false,action:'sits and watches'},
      {identityId:'daniel',importance:'supporting',facing:'right profile',depth:'background',changes:false,action:'holds the flashlight'}]};
  }});
  const body={sequenceId:'three-interacting-sequence',frame:1,bypassConsistency:true};
  const inspected=await f.post(project.scope+'/inspect-generation',body);
  assert.equal(inspected.status,200,JSON.stringify(inspected.body).slice(0,500));
  const prompt=inspected.body.items[0].positive;
  assert.match(prompt,/facing: left profile/);assert.match(prompt,/interacting with: the brass handle/);
  assert.match(prompt,/depth: background/);assert.match(prompt,/remains stationary/);
  assert.match(prompt,/reaches for the brass handle/);
  // Mara's stillness does not borrow Mateo's action.
  assert.doesNotMatch(prompt,/Mara[^;]*reaches/);
});

test('an invalid facing or a non-boolean change is refused when the plan is saved',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const draft=structuredClone(project.draft);
  const direction=draft.scenes[0].production.shots.find(s=>s.id==='three-interacting').sequences[0].stateDirections[1];
  direction.subjectStates=[{identityId:'mateo',facing:'upside down'}];
  const version=(await f.state()).creative[project.id].version;
  await f.post(project.base+'/creative/unlock',{version});
  const refused=await f.post(project.base+'/creative/draft',{draft,version:(await f.state()).creative[project.id].version});
  assert.equal(refused.status,400);assert.match(refused.body.error,/facing/i);
  direction.subjectStates=[{identityId:'mateo',changes:'yes'}];
  const again=await f.post(project.base+'/creative/draft',{draft,version:(await f.state()).creative[project.id].version});
  assert.equal(again.status,400);assert.match(again.body.error,/changes/i);
});

test('a subject that changes without an action, and two subjects given the same action, are flagged in planning',()=>{
  const sequence=(states)=>({fullFrame:true,method:'frames',description:'',poses:['0s - Opening','2s - Later'],stateDirections:[
    {state:'Opening',change:'new-composition',preserve:'',visibleSubjectIds:['mateo','mara']},
    {state:'Later',change:'structural',preserve:'',visibleSubjectIds:['mateo','mara'],subjectStates:states}]});
  const codes=states=>checkVisualStates(sequence(states),{subjects:[{id:'mateo',name:'Mateo'},{id:'mara',name:'Mara'}]}).map(x=>x.code);
  assert.deepEqual(codes([{identityId:'mateo',changes:true}]),['changing-without-action']);
  assert.deepEqual(codes([{identityId:'mateo',action:'opens the door'},{identityId:'mara',action:'opens the door'}]),['shared-action']);
  assert.deepEqual(codes([{identityId:'mateo',action:'opens the door',changes:true},{identityId:'mara',action:'sits',changes:false}]),[]);
});
