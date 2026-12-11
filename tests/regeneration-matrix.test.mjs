// V2.1 Phase 7: every directed style change, queued jobs, partial failures and recovery of history. Deterministic
// functions and a mock ComfyUI only; nothing here says how a picture looks.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,job,until,generateReferences} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {styleMatch} from '../app/shared/style-compatibility.ts';
import {protectStyle} from '../app/shared/protected-style.ts';
import {reuseChoices} from '../app/shared/reuse-settings.ts';
import {excludedByNegative} from '../app/shared/style-conflicts.ts';
import {routeCheckpoint,checkpointModels} from '../app/server/imagegen/registry.mjs';
import {compileFor} from '../benchmarks/rendering-style-v2/compile.mjs';

const settled=(f,id)=>until(async()=>['completed','failed','cancelled','interrupted'].includes((await job(f,id))?.state),'job did not finish',40000);
const registry=['sdxl','animagine'].map(id=>({id,filename:id+'.safetensors',compatible:true,styles:checkpointModels[id].styles,label:checkpointModels[id].label,verified:true}));

test('all 306 directed style changes: old artwork is incompatible, old wording goes, and the checkpoint is kept only if it can',()=>{
  let changes=0,switched=0;
  const compiled=new Map(renderingStyles.map(style=>[style,compileFor(style)]));
  for(const from of renderingStyles)for(const to of renderingStyles){
    if(from===to)continue;changes++;
    const label=from+' to '+to,old=compiled.get(from),model=old.model;
    assert.equal(styleMatch(from,to),'other',label);
    const moved=protectStyle(old.keyframe.positive,old.keyframe.negative,to,{edited:true});
    assert.ok(!moved.positive.toLowerCase().includes('rendering style: '+from.toLowerCase()+';'),label);
    assert.deepEqual(excludedByNegative(moved.negative,to),[],label+': '+moved.negative);
    const keeps=checkpointModels[model].styles.includes(to);
    if(keeps)assert.equal(routeCheckpoint({registry,override:model,style:to}).id,model,label);
    else{
      switched++;
      assert.throws(()=>routeCheckpoint({registry,override:model,style:to}),label);
      const next=routeCheckpoint({registry,style:to}).id,[,compatible]=reuseChoices({model,seed:7},{model:next});
      assert.deepEqual([compatible.overrides.model,compatible.overrides.seed],[next,7],label);
      assert.ok(compatible.changes.some(c=>c.setting==='Image model'),label);
    }
  }
  assert.equal(changes,306);
  // Animagine cannot make 16 of the 18 styles, so exactly the changes from its two styles to those need another model.
  assert.equal(switched,32);
});

async function project(t){
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true,objects:true,renderingStyle:'Anime'});
  const ids=(await f.get(setup.scope)).body.references.map(r=>r.id),base='/projects/'+setup.id;
  const start=requirementIds=>generateReferences(f,setup.id,{scope:'selected',requirementIds,confirm:true});
  const style=async name=>{const plan=async()=>(await f.state()).creative[setup.id];
    assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
    const current=await plan();
    assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:name}})).status,200);};
  return {mock,f,setup,ids,base,start,style};
}

test('a job still waiting in the queue when the style changes sends nothing',async t=>{
  const p=await project(t);
  assert.ok(p.ids.length>=3,'the fixture needs three references');
  p.mock.hold();
  const running=await p.start(p.ids.slice(0,1)),waiting=await p.start(p.ids.slice(1,2));
  assert.equal(waiting.status,202,JSON.stringify(waiting.body));
  await until(()=>p.mock.state.submissions===1,'first image was not submitted',15000);
  await p.style('Watercolor');
  p.mock.release();await settled(p.f,running.body.id);await settled(p.f,waiting.body.id);
  assert.equal(p.mock.state.submissions,1,'the waiting job was submitted with the old style');
});

test('after a partial failure, retry sends only the failed pictures with their saved seeds',async t=>{
  const p=await project(t);
  for(const n of [2,3])p.mock.state.failNumbers.add(n); // the second picture fails on both of its automatic attempts
  const first=await p.start(p.ids);await settled(p.f,first.body.id);
  const saved=(await p.f.state()).imagegen.results.length,sent=p.mock.state.submissions;
  assert.ok(saved>=1&&saved<p.ids.length,'some pictures saved and some failed: '+saved);
  const seeds=()=>[...p.mock.state.jobs.values()].map(j=>j.workflow[5].inputs.seed);
  const failedSeed=seeds()[1];
  p.mock.state.failNumbers.clear();
  const retry=await p.f.post('/jobs/'+first.body.id+'/image-retry',{});
  assert.equal(retry.status,202,JSON.stringify(retry.body));await settled(p.f,retry.body.id);
  assert.equal(p.mock.state.submissions-sent,p.ids.length-saved,'completed pictures are not made again');
  assert.ok(seeds().slice(sent).includes(failedSeed),'the failed picture keeps its seed');
});

test('earlier approved artwork can be restored after changing style away and back',async t=>{
  const p=await project(t),[id]=p.ids;
  const make=async()=>{const started=await p.start([id]);await settled(p.f,started.body.id);
    return (await p.f.state()).imagegen.results.filter(r=>r.requirement_id===id).sort((a,b)=>b.created-a.created)[0];};
  const approve=resultId=>p.f.post('/asset-list/'+id+'/approve',{resultId});
  const old=await make();assert.equal((await approve(old.id)).status,200);
  const newer=await make();assert.equal((await approve(newer.id)).status,200);
  await p.style('Watercolor');
  assert.equal((await approve(old.id)).status,409,'not usable while the project has another style');
  await p.style('Anime');
  assert.equal((await approve(old.id)).status,200);
  const row=(await p.f.state()).imagegen.requirements.find(r=>r.id===id);
  assert.equal(row.chosen_asset_id,old.id);
  assert.deepEqual([...new Set(row.versions.map(v=>v.asset_id))].sort(),[old.id,newer.id].sort(),'both stay in history');
});
