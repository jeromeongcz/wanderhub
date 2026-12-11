// V2.1 Phase 4: every submission and retry is checked against the current project. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,mockComfy,job,until,generateReferences,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

const settled=(f,id)=>until(async()=>['completed','failed','cancelled','interrupted'].includes((await job(f,id))?.state),'job did not finish',30000);
async function batch(t,{checkpoints}={}){
  const mock=await mockComfy(checkpoints?{checkpoints}:{});t.after(()=>{mock.release();return mock.close();});
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true,objects:true,renderingStyle:'Anime'});
  const ids=(await f.get(setup.scope)).body.references.map(r=>r.id);
  mock.hold();
  const started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:ids,confirm:true});
  assert.equal(started.status,202,JSON.stringify(started.body));
  await until(()=>mock.state.submissions===1,'first image was not submitted',15000);
  const finish=async()=>{mock.release();await settled(f,started.body.id);return job(f,started.body.id);};
  return {mock,f,setup,ids,finish};
}
const edit=(f,run)=>{const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{run(db);}finally{db.close();}};

test('a style that changes mid-batch stops the remaining images and says why',async t=>{
  const b=await batch(t);
  edit(b.f,db=>{const row=db.prepare('SELECT config FROM creative_plans WHERE project_id=?').get(b.setup.id);
    db.prepare('UPDATE creative_plans SET config=? WHERE project_id=?').run(JSON.stringify({...JSON.parse(row.config),renderingStyle:'Watercolor'}),b.setup.id);});
  const done=await b.finish();
  assert.equal(b.mock.state.submissions,1);
  assert.match(done.detail,/changed after it was queued|project style changed from Anime to Watercolor/);
  assert.equal((await b.f.state()).imagegen.results.length,1,'the finished picture is kept, with its own style');
  assert.equal((await b.f.state()).imagegen.results[0].meta.renderingStyle,'Anime');
});

test('a checkpoint that disappears mid-batch is not submitted to',async t=>{
  const checkpoints=['sd_xl_base_1.0.safetensors','animagine-xl-3.1.safetensors'];
  const b=await batch(t,{checkpoints});
  checkpoints.splice(1,1);
  const done=await b.finish();
  assert.equal(b.mock.state.submissions,1);
  assert.match(done.detail,/no longer available/);
});

test('an unrelated edit does not stop a running reference batch',async t=>{
  const b=await batch(t);
  assert.equal((await b.f.post('/projects/'+b.setup.id,{title:'Renamed while generating'})).status,200);
  const done=await b.finish();
  assert.equal(done.state,'completed',done.detail);
  assert.equal(b.mock.state.submissions,b.ids.length);
});

for(const kind of ['reference','shot'])test('a failed '+kind+' job is not retried with text the project would no longer send',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());for(let n=1;n<=4;n++)mock.state.failNumbers.add(n);
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:kind==='reference',fullFrame:kind==='shot',renderingStyle:'Anime'});
  let first;
  if(kind==='reference'){const [row]=(await f.get(setup.scope)).body.references;first=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[row.id],confirm:true});}
  else first=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
  await settled(f,first.body.id);assert.equal((await job(f,first.body.id)).state,'failed');
  edit(f,db=>{const saved=JSON.parse(db.prepare('SELECT request FROM imagegen_jobs WHERE job_id=?').get(first.body.id).request);
    for(const item of saved.items)item.dispatchNegative='an older exclusion list';
    db.prepare('UPDATE imagegen_jobs SET request=? WHERE job_id=?').run(JSON.stringify(saved),first.body.id);});
  mock.state.failNumbers.clear();const sent=mock.state.submissions;
  const retry=await f.post('/jobs/'+first.body.id+(kind==='shot'&&(await job(f,first.body.id)).sequenceRetry?'/sequence-retry':'/image-retry'),{});
  assert.equal(retry.status,409,JSON.stringify(retry.body));
  assert.equal(mock.state.submissions,sent,'nothing was dispatched');
});
