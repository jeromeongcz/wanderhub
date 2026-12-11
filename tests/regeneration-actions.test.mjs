// V2.1 Phase 3: what each regeneration action targets, which settings it sends, and what happens when they no longer fit.
// Mock ComfyUI only; no image is generated.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,job,until,generateReferences,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {referenceBatch} from '../app/shared/reference-batch.ts';
import {reuseChoices} from '../app/shared/reuse-settings.ts';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',30000);
const workflows=mock=>[...mock.state.jobs.values()].map(j=>({model:j.workflow[1].inputs.ckpt_name,width:j.workflow[4].inputs.width,height:j.workflow[4].inputs.height,
  seed:j.workflow[5].inputs.seed,steps:j.workflow[5].inputs.steps,cfg:j.workflow[5].inputs.cfg,sampler:j.workflow[5].inputs.sampler_name,scheduler:j.workflow[5].inputs.scheduler}));
const reuse=meta=>Object.fromEntries(['positive','negative','seed','model','width','height','steps','cfg','sampler','scheduler'].map(k=>[k,meta[k]]));

async function project(t,options){
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,...options});
  const base='/projects/'+setup.id;
  return {mock,f,setup,base};
}
async function reference(t,style='Anime'){
  const p=await project(t,{reference:true,renderingStyle:style});
  const row=(await p.f.get(p.setup.scope)).body.references[0];
  const plan=overrides=>p.f.post(p.base+'/imagegen/plan',{scope:'selected',requirementIds:[row.id],overrides});
  const generate=async overrides=>{const started=await generateReferences(p.f,p.setup.id,{scope:'selected',requirementIds:[row.id],overrides,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));await settled(p.f,started.body.id);};
  const latest=async()=>(await p.f.state()).imagegen.results.filter(r=>r.requirement_id===row.id).sort((a,b)=>b.created-a.created)[0];
  return {...p,row,plan,generate,latest};
}
async function changeStyle(f,setup,style){
  const base='/projects/'+setup.id,plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  assert.equal((await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:style}})).status,200);
}

test('batch buttons target exactly their own stages',()=>{
  const rows=['missing','failed','review','approved','outdated'].map(stage=>({key:stage,kind:'object',name:stage,stage}));
  const keys=mode=>referenceBatch(rows,'required',mode).keys;
  assert.deepEqual(keys('missing'),['missing','failed']);
  assert.deepEqual(keys('outdated'),['outdated']);
  assert.deepEqual(keys('regenerate'),rows.map(r=>r.key));
});

test('generate another takes a new seed; regenerate with these settings sends the saved ones',async t=>{
  const r=await reference(t);
  await r.generate();const first=workflows(r.mock)[0],meta=(await r.latest()).meta;
  await r.generate();
  assert.notEqual(workflows(r.mock)[1].seed,first.seed);
  await r.generate({[r.row.id]:reuse(meta)});
  assert.deepEqual(workflows(r.mock)[2],first,'model, size, seed and sampling are the saved ones');
});

test('settings that cannot make the new style are offered as two explicit choices, each listing what changes',async t=>{
  const r=await reference(t);
  await r.generate();const meta=(await r.latest()).meta;
  await changeStyle(r.f,r.setup,'Watercolor');
  const refused=await r.plan({[r.row.id]:reuse(meta)});
  assert.equal(refused.status,409);
  const [current,compatible]=refused.body.choices;
  assert.deepEqual([current.id,compatible.id],['current','compatible']);
  assert.ok(current.changes.some(c=>c.setting==='Prompt')&&compatible.changes.some(c=>c.setting==='Image model'&&c.from==='animagine'&&c.to==='sdxl'),JSON.stringify(refused.body.choices));
  assert.equal(r.mock.state.submissions,1,'nothing is sent until a choice is made');
  await r.generate(compatible.overrides);
  const kept=workflows(r.mock)[1];
  assert.match(kept.model,/^sd_xl/);
  for(const key of ['seed','width','height','steps','cfg','sampler','scheduler'])assert.equal(kept[key],meta[key],key);
  await r.generate(current.overrides);
  assert.notEqual(workflows(r.mock)[2].seed,meta.seed);
});

test('an explicitly chosen project checkpoint is never swapped',()=>{
  const choices=reuseChoices({model:'animagine',seed:5,positive:'x'},{model:'sdxl'});
  assert.deepEqual(choices[1].overrides,{model:'sdxl',seed:5,positive:'x'});
  assert.ok(choices.every(choice=>choice.changes.some(c=>c.setting==='Image model')),'every change of model is shown');
});

async function shot(t){
  const p=await project(t,{fullFrame:true,animated:true,shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const rows=async()=>(await p.f.get(p.setup.scope)).body.assets.filter(a=>a.uses.some(u=>u.shotId===p.setup.shot.id));
  const run=async(body,path='')=>{const answer=await p.f.post(p.setup.scope+path,body);assert.equal(answer.status,202,JSON.stringify(answer.body));await settled(p.f,answer.body.id);};
  const artwork=(kind,targets,extra={})=>({shotId:p.setup.shot.id,sceneId:p.setup.sceneId,shotArtwork:kind,targets,intent:kind==='missing'?'missing':'regenerate',replace:kind!=='missing',confirm:true,...extra});
  return {...p,rows,run,artwork};
}

test('opening and keyframe actions touch only their own states and leave approved artwork active',async t=>{
  const s=await shot(t);
  const states=await s.rows(),full=states.filter(a=>a.fullFrame);
  assert.equal(full.length,3,'one opening state and two later states');
  const [opening,...later]=full.sort((a,b)=>a.uses[0].frame-b.uses[0].frame);
  await s.run({...opening.uses[0],confirm:true}); // the first opening comes from its own button
  assert.equal(s.mock.state.submissions,1);
  await s.run({shotId:s.setup.shot.id},'/prepare');
  assert.equal((await s.f.post(s.setup.scope+'/approve-frames',{fingerprint:opening.fingerprint})).status,200);
  const approved=async()=>(await s.rows()).find(a=>a.fingerprint===opening.fingerprint).binding.original_id;
  const keptId=await approved();
  await s.run(s.artwork('missing',later.map(a=>a.fingerprint)));
  assert.equal(s.mock.state.submissions,3,'only the two missing states');
  const counts=async()=>Object.fromEntries((await s.rows()).filter(a=>a.fullFrame).map(a=>[a.uses[0].frame,a.candidates.length]));
  assert.deepEqual(await counts(),{0:1,1:1,2:1});
  await s.run(s.artwork('existing',[later[0].fingerprint]));
  assert.deepEqual(await counts(),{0:1,1:2,2:1});
  await s.run(s.artwork('opening',[opening.fingerprint]));
  assert.deepEqual(await counts(),{0:2,1:2,2:1},'regenerating the opening remakes nothing else');
  assert.equal(await approved(),keptId,'the approved opening stays active until its replacement is approved');
});

test('reusing a seed sends that seed with the current recipe',async t=>{
  const s=await shot(t);
  const opening=(await s.rows()).filter(a=>a.fullFrame).sort((a,b)=>a.uses[0].frame-b.uses[0].frame)[0];
  await s.run({...opening.uses[0],confirm:true});
  await s.run(s.artwork('opening',[opening.fingerprint]));
  const seeds=workflows(s.mock).map(w=>w.seed);
  assert.notEqual(seeds[0],seeds[1],'generating another moves to a new seed');
  await s.run({...opening.uses[0],replace:true,confirm:true,seed:seeds[0]});
  assert.equal(workflows(s.mock)[2].seed,seeds[0]);
  assert.equal(s.mock.state.submissions,3);
});
