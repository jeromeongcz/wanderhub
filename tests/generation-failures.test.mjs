import assert from 'node:assert/strict';
import test from 'node:test';
import {app,mockComfy,job,until} from './helpers/imagegen-fixtures.mjs';
import {forestPlan} from '../benchmarks/sequence-v3/plan.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';

// CR-015: a batch with successful and failed candidates saves what succeeds, names what failed, retries only the failure,
// and never replaces approved artwork. ComfyUI is a local mock; nothing is generated live.
async function project(f){
  const {body:{id}}=await f.post('/projects',{title:'Forest',kind:'Folklore',format:'16:9',premise:'A lantern in the forest.'});
  const base='/projects/'+id;
  const config={...configDefault,duration:8,quality:'Draft',renderingStyle:'Anime',generation:{characterConsistency:false,environmentConsistency:false},details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  await f.post(base+'/creative/config',{version:0,config});
  const draft=forestPlan();
  for(const q of draft.scenes[0].production.shots)q.sequences=q.sequences.filter(s=>['background','character','camera','narration','environment'].includes(s.kind));
  const saved=await f.post(base+'/creative/draft',{version:1,draft});
  assert.equal((await f.post(base+'/creative/approve',{version:saved.body.version})).status,200);
  return {id,base,shot:draft.scenes[0].production.shots[1]};
}
const sheet=async(f,base)=>(await f.get(base+'/sequences')).body;
const finish=async(f,jobId)=>until(async()=>(await job(f,jobId))?.state!=='running','generation did not finish',30000);

test('a batch with one failed frame saves the others, names the failure, and retries only that frame',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),p=await project(f);
  mock.state.failNumbers.add(2);
  const started=await f.post(p.base+'/sequences/production-assets',{shotId:p.shot.id,confirm:true,fps:30});
  assert.equal(started.status,202,JSON.stringify(started.body));
  await finish(f,started.body.id);
  const failed=await job(f,started.body.id);
  assert.match(failed.stage,/Saved 4 of 5 images · 1 failed/);
  assert.match(failed.detail,/could not generate the image/);
  let assets=(await sheet(f,p.base)).assets;
  const saved=assets.filter(a=>a.candidates.length);
  assert.equal(saved.length,4,'the successful frames are kept');
  const keptIds=saved.map(a=>a.candidates[0].id).sort();
  // Retry the failed frame only: the others keep their candidates unchanged.
  mock.state.failNumbers.clear();
  const submissionsBefore=mock.state.submissions;
  const retry=await f.post('/jobs/'+started.body.id+'/image-retry',{});
  assert.equal(retry.status,202,JSON.stringify(retry.body).slice(0,300));
  await finish(f,retry.body.id);
  assert.equal(mock.state.submissions-submissionsBefore,1,'the retry generates one image');
  assets=(await sheet(f,p.base)).assets;
  assert.equal(assets.filter(a=>a.candidates.length).length,5);
  assert.deepEqual(assets.filter(a=>a.candidates.length).map(a=>a.candidates[0].id).filter(id=>keptIds.includes(id)).sort(),keptIds);
});

test('a later failure does not replace approved artwork',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),p=await project(f);
  await finish(f,(await f.post(p.base+'/sequences/production-assets',{shotId:p.shot.id,confirm:true,fps:30})).body.id);
  const prep=await f.post(p.base+'/sequences/prepare',{});
  assert.equal(prep.status,202,JSON.stringify(prep.body).slice(0,200));
  await finish(f,prep.body.id);
  const assets=(await sheet(f,p.base)).assets;
  const target=assets.find(a=>a.candidates.length);
  const approved=target.candidates[0];
  const approval=await f.post(p.base+'/sequences/approve-frames',{fingerprint:target.fingerprint,candidateId:approved.id});
  assert.equal(approval.status,200,JSON.stringify(approval.body).slice(0,300));
  // Generate Another for the approved frame, and make that job fail.
  mock.state.failNumbers.add(mock.state.submissions+1);
  const use=target.uses[0];
  const another=await f.post(p.base+'/sequences',{shotId:use.shotId,sequenceId:use.sequenceId,frame:use.frame,replace:true,confirm:true});
  assert.equal(another.status,202,JSON.stringify(another.body).slice(0,300));
  await finish(f,another.body.id);
  const laterJob=await job(f,another.body.id);
  assert.equal(laterJob.stage,'Image not generated','the later generation failed');
  assert.match(laterJob.detail,/could not generate the image/);
  const after=(await sheet(f,p.base)).assets.find(a=>a.fingerprint===target.fingerprint);
  const kept=after.candidates.find(c=>c.id===approved.id);
  assert.ok(kept,'the approved candidate is still listed');
  assert.equal(after.lifecycle.status,'approved');
  assert.equal(after.lifecycle.approved,true);
});
