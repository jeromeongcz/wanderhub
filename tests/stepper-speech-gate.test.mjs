import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {newIdentity} from '../app/shared/creative-v2.ts';
import {scriptSpeechMessage,shotSpeechDeficit,timingBlockedShotIds} from '../app/shared/creative-readiness.ts';

// Phase 4 (server) and Phase 3 (navigation rules): speech that overflows its scene blocks script approval on the server too.
const words=n=>Array.from({length:n},(_,i)=>'w'+i).join(' ');
const scene=(title,seconds,narration,extra={})=>({title,seconds,narration,dialogue:[],production:null,...extra});

test('the shared messages: none when every scene fits, and a count with the total when one does not',()=>{
  assert.equal(scriptSpeechMessage([scene('Fits',17,words(40))]),null,'exact fit is allowed');
  assert.match(scriptSpeechMessage([scene('A',4,words(40)),scene('B',1,words(40))]),/^2 scenes need 29s more speech time/);
  assert.match(scriptSpeechMessage([scene('A',4,words(40))]),/^1 scene needs 13s more speech time/);
});

test('shot-level checks: one shot’s deficit, and only that shot is timing-blocked',()=>{
  assert.equal(shotSpeechDeficit({title:'Fits',seconds:17,narration:words(40)}),null);
  assert.equal(shotSpeechDeficit({title:'Long',seconds:2,narration:words(40)}).deficit,15);
  const ids=timingBlockedShotIds([scene('A',39,'',{production:{shots:[{id:'long',title:'Long',seconds:2,narration:words(40)},{id:'ok',title:'Ok',seconds:20,narration:words(10)}]}})]);
  assert.deepEqual([...ids],['long']);
});

test('script approval is refused on the server while speech overflows, and allowed once it fits',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'stepper-gate-'));
  const seconds=[8,7,8];
  const model={id:'fixture',label:'Local test fixture',reasoning:['default','low']};
  const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{script:{provider:'Claude Code',model:'fixture',reasoning:'low'}}};
  const narrations=seconds.map(()=>'Quietly she walks.');
  narrations[0]=words(40);
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    if(!(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production))throw new Error('unexpected stage');
    const mira=newIdentity(),forest=newIdentity();
    void mira;void forest;
    const result={title:'Grove',logline:'Mira crosses a grove.',storyArc:'She walks on.',script:[],
      characters:[{name:'Mira',description:'Green coat'}],environments:[{name:'Forest',description:'A cedar grove'}],props:[],
      artDirection:{fields:{'Art style':'Painted','Color palette':'Amber'}},
      scenes:seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:narrations[i],dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}))};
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
  // Direct request: the server refuses the approval while the first scene's speech overflows its 8 seconds.
  const refused=await call(`/projects/${id}/creative/approve-script`,{version:await version(),confirmSources:true});
  assert.equal(refused.status,409,JSON.stringify(refused.body).slice(0,200));
  assert.match(refused.body.error,/1 scene needs 9s more speech time/);
  assert.equal((await doc(id)).staging.scriptApproved,false,'nothing was approved');
  // Shorten the narration in the saved draft; the same approval then succeeds.
  const draft=structuredClone((await doc(id)).draft);
  draft.scenes[0].narration='Quietly she walks.';
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:await version(),draft})).status,200);
  const approved=await call(`/projects/${id}/creative/approve-script`,{version:await version(),confirmSources:true});
  assert.equal(approved.status,200,JSON.stringify(approved.body).slice(0,300));
  assert.equal((await doc(id)).staging.scriptApproved,true);
});
