// V2.1 Phase 6: receipts carry the dispatched text, and each version records why it was made. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,mockComfy,job,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',30000);
async function setup(t){
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),made=await sequenceControlFixture(f,{prepare:false,reference:true,renderingStyle:'Anime'});
  const [row]=(await f.get(made.scope)).body.references,base='/projects/'+made.id;
  const plan=overrides=>f.post(base+'/imagegen/plan',{scope:'selected',requirementIds:[row.id],overrides});
  const generate=async overrides=>{const inspected=await plan(overrides);const started=await f.post(base+'/imagegen/batch',{inspectionId:inspected.body.inspectionId,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));await settled(f,started.body.id);
    return (await f.state()).imagegen.results.filter(r=>r.requirement_id===row.id).sort((a,b)=>b.created-a.created)[0];};
  return {mock,f,made,row,base,plan,generate};
}

test('each version records why it was made, what it follows, and exactly what was sent',async t=>{
  const s=await setup(t);
  const first=await s.generate();
  assert.deepEqual([first.meta.reason,first.meta.parentId,first.meta.dispatchEvidence],['First picture',null,'confirmed']);
  assert.match(first.meta.recipeHash,/^[0-9a-f]{32}$/);
  const edited=await s.generate({[s.row.id]:{positive:'a quiet place'}});
  assert.deepEqual([edited.meta.reason,edited.meta.parentId,edited.meta.positive],['Edited prompt',first.id,'a quiet place']);
  const sent=[...s.mock.state.jobs.values()].at(-1).workflow[2].inputs.text;
  assert.equal(edited.meta.dispatchedPositive,sent);assert.notEqual(sent,edited.meta.positive);
  const again=await s.generate();
  assert.equal(again.meta.reason,'Another version');assert.notEqual(again.meta.recipeHash,first.meta.recipeHash);
});

test('an inspection receipt cannot be used once the text it would send has changed',async t=>{
  const s=await setup(t);
  const inspected=await s.plan();
  assert.ok(inspected.body.items[0].recipe.dispatched.positive);
  const db=new DatabaseSync(join(s.f.dir,'wanderer.sqlite'));
  const items=JSON.parse(db.prepare('SELECT items FROM imagegen_inspections WHERE id=?').get(inspected.body.inspectionId).items);
  assert.ok(items[0].dispatchPositive,'the saved inspection holds the dispatched text');
  for(const item of items)item.dispatchPositive='text that was never inspected';
  db.prepare('UPDATE imagegen_inspections SET items=? WHERE id=?').run(JSON.stringify(items),inspected.body.inspectionId);db.close();
  const refused=await s.f.post(s.base+'/imagegen/batch',{inspectionId:inspected.body.inspectionId,confirm:true});
  assert.equal(refused.status,409,JSON.stringify(refused.body));assert.equal(s.mock.state.submissions,0);
});
