import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {newIdentity} from '../app/shared/creative-v2.ts';

// CR-004: each scene's shot plan can be approved on its own, after creative approval. The approval lapses when that plan changes.
const model={id:'fixture',label:'Local test fixture',reasoning:['default','low']};
const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{script:{provider:'Claude Code',model:'fixture',reasoning:'low'}}};
const seconds=[8,7,8];
function plan(){const mira=newIdentity(),forest=newIdentity();return {title:'Grove',logline:'Mira crosses a grove.',storyArc:'She walks on.',characters:[{name:'Mira',description:'Green coat',identity:{...mira,fields:{Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}}}],environments:[{name:'Forest',description:'A cedar grove',identity:forest}],props:[],artDirection:{fields:{'Art style':'Painted','Color palette':'Amber'}}};}
test('scene shot plans are approved one scene at a time and the approval lapses when a plan changes',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'scene-shot-approval-'));
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  let shotRound=0;
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    let result;
    if(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production){
      const base=plan();result={...base,script:[],scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})),characters:base.characters.map(({name,description})=>({name,description})),environments:base.environments.map(({name,description})=>({name,description})),props:[]};
    }else{
      const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),s=brief.scene;shotRound++;
      result={objective:s.beat,emotion:'Quiet',style:[],shots:[{title:s.title+' wide '+shotRound,seconds:s.seconds,fields:[{key:'Objective',value:s.beat},{key:'Framing',value:'Wide view'}],characterIds:brief.characters.map(x=>x.id),objectIds:[],camera:'Static',narration:s.narration,dialogue:[],states:[{at:0,description:'Complete forest view',change:'new-composition',preserve:'Same forest',visibleSubjectIds:[brief.environment[0].id],focus:'Forest',framing:'Wide view',visibleText:''}],movements:[]}]};
    }
    return {result,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const state=async()=>(await call('/state')).body;
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job timed out');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const doc=async()=>(await state()).creative[id];
  const script=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'script'});
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:(await doc()).version,confirmSources:true})).status,200);
  const identified=structuredClone((await doc()).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:identified})).status,200);
  const ids=(await doc()).staging.scenes.map(s=>s.id);
  const planned=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneBatch:'missing',sceneIds:[ids[0]],force:true});
  assert.equal(planned.status,202,JSON.stringify(planned.body).slice(0,300));
  assert.equal((await wait(planned.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true})).status,200);
  // Approve scene 1's shot plan only. Scene 2 is unplanned and cannot be approved.
  const unplannedApproval=await call(`/projects/${id}/creative/approve-scene`,{version:(await doc()).version,sceneId:ids[1]});
  assert.equal(unplannedApproval.status,409);
  const first=await call(`/projects/${id}/creative/approve-scene`,{version:(await doc()).version,sceneId:ids[0]});
  assert.equal(first.status,200,JSON.stringify(first.body).slice(0,300));
  let scenesNow=(await doc()).staging.scenes;
  assert.deepEqual(scenesNow.map(s=>[s.planned,s.approved]),[[true,true],[false,false],[false,false]]);
  // Re-planning an approved scene still needs an explicit unlock of the creative plan.
  const refused=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneBatch:'all',sceneIds:[ids[0]],force:true});
  assert.equal(refused.status,409,JSON.stringify(refused.body).slice(0,200));
  // After an unlock, re-planning scene 1 lapses its approval; approving again restores it.
  assert.equal((await call(`/projects/${id}/creative/unlock`,{version:(await doc()).version})).status,200);
  const replan=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneId:ids[0],force:true});
  assert.equal(replan.status,202,JSON.stringify(replan.body).slice(0,200));
  assert.equal((await wait(replan.body.id)).state,'completed');
  scenesNow=(await doc()).staging.scenes;
  assert.deepEqual(scenesNow.map(s=>[s.planned,s.approved]),[[true,false],[false,false],[false,false]]);
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true})).status,200);
  assert.equal((await call(`/projects/${id}/creative/approve-scene`,{version:(await doc()).version,sceneId:ids[0]})).status,200);
  assert.deepEqual((await doc()).staging.scenes.map(s=>[s.planned,s.approved]),[[true,true],[false,false],[false,false]]);
  // Creative approval is untouched by scene approvals.
  assert.notEqual((await doc()).approved,null);
});

test('an unplanned scene can be planned by id after creative approval, from Scene Production',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'scene-by-id-'));
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    let result;
    if(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production){
      const base=plan();result={...base,script:[],scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})),characters:base.characters.map(({name,description})=>({name,description})),environments:base.environments.map(({name,description})=>({name,description})),props:[]};
    }else{
      const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),s=brief.scene;
      result={objective:s.beat,emotion:'Quiet',style:[],shots:[{title:s.title+' wide',seconds:s.seconds,fields:[{key:'Objective',value:s.beat},{key:'Framing',value:'Wide view'}],characterIds:brief.characters.map(x=>x.id),objectIds:[],camera:'Static',narration:s.narration,dialogue:[],states:[{at:0,description:'Complete forest view',change:'new-composition',preserve:'Same forest',visibleSubjectIds:[brief.environment[0].id],focus:'Forest',framing:'Wide view',visibleText:''}],movements:[]}]};
    }
    return {result,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const state=async()=>(await call('/state')).body;
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job timed out');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const doc=async()=>(await state()).creative[id];
  const script=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'script'});
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:(await doc()).version,confirmSources:true})).status,200);
  const identified=structuredClone((await doc()).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:identified})).status,200);
  const ids=(await doc()).staging.scenes.map(s=>s.id);
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true})).status,200);
  // Scene Production's Generate action plans one unplanned scene by id, with the plan approved.
  const generated=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneId:ids[2],force:true});
  assert.equal(generated.status,202,JSON.stringify(generated.body).slice(0,300));
  assert.equal((await wait(generated.body.id)).state,'completed');
  assert.deepEqual((await doc()).staging.scenes.map(s=>s.planned),[false,false,true]);
});
