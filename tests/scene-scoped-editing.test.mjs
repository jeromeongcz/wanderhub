import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {newIdentity} from '../app/shared/creative-v2.ts';

// Phase 2 regression tests (D1, D2): scene-scoped editing and regeneration on an approved creative plan. The provider is a mock
// whose behaviour is switched per test: 'same' returns the current plan, 'changed' returns a different shot, 'fail' throws.
const model={id:'fixture',label:'Local test fixture',reasoning:['default','low']};
const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{script:{provider:'Claude Code',model:'fixture',reasoning:'low'}}};
const seconds=[8,7,8];

function plan(){
  const mira=newIdentity(),forest=newIdentity();
  return {title:'Grove',logline:'Mira crosses a grove.',storyArc:'She walks on.',
    characters:[{name:'Mira',description:'Green coat',identity:{...mira,fields:{Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}}}],
    environments:[{name:'Forest',description:'A cedar grove',identity:forest}],props:[],artDirection:{fields:{'Art style':'Painted','Color palette':'Amber'}}};
}

async function setup(t,{planAll=false}={}){
  const dir=await mkdtemp(join(tmpdir(),'scene-scoped-'));
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  const mode={value:'same'};
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    let result;
    if(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production){
      result={...plan(),script:[],scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds}))};
      result.characters=result.characters.map(({name,description})=>({name,description}));
      result.environments=result.environments.map(({name,description})=>({name,description}));
      result.props=[];
    }else{
      if(mode.value==='fail')throw new Error('Provider unavailable.');
      const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),s=brief.scene;
      const title=mode.value==='changed'?s.title+' close':s.title+' wide';
      result={objective:s.beat,emotion:'Quiet',style:[],shots:[{title,seconds:s.seconds,fields:[{key:'Objective',value:s.beat},{key:'Framing',value:'Wide view'}],characterIds:brief.characters.map(x=>x.id),objectIds:[],camera:'Static',narration:s.narration,dialogue:[],states:[{at:0,description:'Complete forest view',change:'new-composition',preserve:'Same forest',visibleSubjectIds:[brief.environment[0].id],focus:'Forest',framing:'Wide view',visibleText:''}],movements:[]}]};
    }
    return {result,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json().catch(()=>null)};};
  const state=async()=>(await call('/state')).body;
  const doc=async id=>(await state()).creative[id];
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job did not finish');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  assert.equal(created.status,201,JSON.stringify(created.body));
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const version=async()=>(await doc(id)).version;
  const script=await call(`/projects/${id}/creative/generate`,{version:await version(),stage:'script'});
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:await version(),confirmSources:true})).status,200);
  const identified=structuredClone((await doc(id)).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:await version(),draft:identified})).status,200);
  const ids=(await doc(id)).staging.scenes.map(s=>s.id);
  // Plan scenes 1 and 2 (and 3 when planAll), approve scenes 1 and 2, then approve the creative plan.
  const toPlan=planAll?ids:ids.slice(0,2);
  for(const sid of toPlan){
    const job=await call(`/projects/${id}/creative/generate`,{version:await version(),stage:'scene-shots',sceneBatch:'missing',sceneIds:[sid],force:true});
    assert.equal(job.status,202,JSON.stringify(job.body));
    assert.equal((await wait(job.body.id)).state,'completed');
  }
  for(const sid of ids.slice(0,2))assert.equal((await call(`/projects/${id}/creative/approve-scene`,{version:await version(),sceneId:sid})).status,200);
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:await version(),continue:true})).status,200);
  const approvals=async()=>(await doc(id)).staging.scenes.map(s=>!!s.approved);
  return {id,ids,call,doc:()=>doc(id),version,wait,mode,approvals};
}

test('an approved plan accepts a scene edit; only that scene’s approval lapses and the other scenes keep theirs',async t=>{
  const f=await setup(t);
  assert.deepEqual(await f.approvals(),[true,true,false]);
  const draft=structuredClone((await f.doc()).draft);
  draft.scenes[0].production.shots[0].title='Edited wide shot';
  const saved=await f.call(`/projects/${f.id}/creative/draft`,{version:await f.version(),draft});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,300));
  assert.ok((await f.doc()).approved,'the creative plan stays approved');
  assert.deepEqual(await f.approvals(),[false,true,false]);
});

test('a save that changes anything outside the scenes is refused on an approved plan',async t=>{
  const f=await setup(t);
  const before=(await f.doc()).draft;
  const brief=structuredClone(before);brief.title='A different title';
  const sceneText=structuredClone(before);sceneText.scenes[0].narration='Changed narration.';
  const shotText=structuredClone(before);shotText.scenes[0].production.shots[0].narration='Changed shot narration.';
  for(const draft of [brief,sceneText,shotText]){
    const r=await f.call(`/projects/${f.id}/creative/draft`,{version:await f.version(),draft});
    assert.equal(r.status,409,JSON.stringify(draft).slice(0,80));
    assert.match(r.body.error,/Unlock the approved plan/);
  }
  assert.deepEqual((await f.doc()).draft,before,'the approved draft is unchanged');
  assert.deepEqual(await f.approvals(),[true,true,false]);
});

test('a save with no change keeps every scene approval',async t=>{
  const f=await setup(t);
  const same=structuredClone((await f.doc()).draft);
  assert.equal((await f.call(`/projects/${f.id}/creative/draft`,{version:await f.version(),draft:same})).status,200);
  assert.deepEqual(await f.approvals(),[true,true,false]);
});

test('regenerating an approved scene needs explicit confirmation, and nothing changes without it',async t=>{
  const f=await setup(t);
  const before=(await f.doc()).draft;
  const r=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneId:f.ids[0],force:true});
  assert.equal(r.status,409);
  assert.match(r.body.error,/Confirm regenerating this approved scene/);
  assert.deepEqual((await f.doc()).draft,before);
});

test('a confirmed regeneration that changes the plan lapses only that scene, after the replacement is saved',async t=>{
  const f=await setup(t);
  f.mode.value='changed';
  const job=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneId:f.ids[0],force:true,confirmRegenerate:true});
  assert.equal(job.status,202,JSON.stringify(job.body));
  assert.equal((await f.wait(job.body.id)).state,'completed');
  const current=await f.doc();
  assert.ok(current.approved,'the creative plan stays approved');
  assert.match(current.draft.scenes[0].production.shots[0].title,/close$/);
  assert.deepEqual(await f.approvals(),[false,true,false]);
});

test('a confirmed regeneration that returns an identical plan keeps the approval',async t=>{
  const f=await setup(t);
  f.mode.value='same';
  const job=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneId:f.ids[0],force:true,confirmRegenerate:true});
  assert.equal(job.status,202,JSON.stringify(job.body));
  assert.equal((await f.wait(job.body.id)).state,'completed');
  assert.deepEqual(await f.approvals(),[true,true,false]);
});

test('a failed regeneration preserves the scene and every approval',async t=>{
  const f=await setup(t);
  const before=(await f.doc()).draft;
  f.mode.value='fail';
  const job=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneId:f.ids[0],force:true,confirmRegenerate:true});
  assert.equal(job.status,202,JSON.stringify(job.body));
  assert.equal((await f.wait(job.body.id)).state,'failed');
  assert.deepEqual((await f.doc()).draft,before,'the existing scene plan is unchanged');
  assert.deepEqual(await f.approvals(),[true,true,false]);
});

test('a regeneration against a stale revision is refused',async t=>{
  const f=await setup(t);
  const stale=(await f.version())-1;
  const r=await f.call(`/projects/${f.id}/creative/generate`,{version:stale,stage:'scene-shots',sceneId:f.ids[0],force:true,confirmRegenerate:true});
  assert.equal(r.status,409);
  assert.deepEqual(await f.approvals(),[true,true,false]);
});

test('more than one scene cannot be regenerated at once on an approved plan',async t=>{
  const f=await setup(t);
  const r=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneBatch:'all',sceneIds:[f.ids[0],f.ids[1]],force:true,confirmRegenerate:true});
  assert.equal(r.status,409);
  assert.match(r.body.error,/Unlock the approved plan/);
});

test('a planned scene that is not approved can be regenerated on an approved plan without confirmation',async t=>{
  const f=await setup(t,{planAll:true});
  f.mode.value='changed';
  const job=await f.call(`/projects/${f.id}/creative/generate`,{version:await f.version(),stage:'scene-shots',sceneId:f.ids[2],force:true});
  assert.equal(job.status,202,JSON.stringify(job.body));
  assert.equal((await f.wait(job.body.id)).state,'completed');
  assert.deepEqual(await f.approvals(),[true,true,false]);
});
