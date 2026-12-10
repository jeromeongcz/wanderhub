import assert from 'node:assert/strict';
import test from 'node:test';
import {app,mockComfy,generateReferences,until,job} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('strict Scene Production requests refuse missing and draft scene references without starting any artwork',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:true});
  const initial=await f.get(setup.scope);
  assert.equal(initial.status,200,JSON.stringify(initial.body));
  const needs=initial.body.referenceReadiness.filter(r=>r.stage!=='approved');
  assert.ok(needs.length>0&&needs.every(r=>r.id),'required reference fixture');
  const selection={sceneId:setup.sceneId,shotId:setup.shot.id,requireSceneReferences:true,confirm:true};
  for(const route of ['/production-assets','']){
    const refused=await f.post(setup.scope+route,selection);
    assert.equal(refused.status,409,JSON.stringify(refused.body));
    assert.match(refused.body.error,/Approve all required references in Reference Artwork/);
  }
  assert.equal(mock.state.submissions,0);
  for(const r of needs){
    const started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[r.id],count:1,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));
    await until(async()=>(await job(f,started.body.id))?.state==='completed','reference did not finish',20000);
  }
  const drafts=await f.post(setup.scope+'/production-assets',selection);
  assert.equal(drafts.status,409);
  assert.equal(mock.state.submissions,needs.length,'refusal must not silently start artwork or additional references');
  for(const r of needs){
    const candidate=(await f.state()).imagegen.results.find(c=>c.requirement_id===r.id);
    assert.ok(candidate);
    assert.equal((await f.post('/asset-list/'+r.id+'/approve',{resultId:candidate.id})).status,200);
  }
  const final=await f.get(setup.scope);
  assert.ok(final.body.referenceReadiness.every(r=>r.stage==='approved'));
  // The gate is satisfied. An inspection must not submit a new image.
  assert.equal(mock.state.submissions,needs.length);
});
