// V3 Phase 3: face references and framing-aware selection. Mock ComfyUI only; nothing here says how a face looks.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,until,job,generateReferences} from './helpers/imagegen-fixtures.mjs';
import {scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';
import {wantsFace} from '../app/shared/image-generation-v2.ts';

async function setup(t){
  const mock=await mockComfy({conditioning:true});t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const references=async()=>(await f.get(project.scope)).body.references;
  const generate=async id=>{
    const before=new Set((await f.state()).imagegen.results.map(r=>r.id));
    const started=await generateReferences(f,project.id,{scope:'selected',requirementIds:[id],confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));
    await until(async()=>(await job(f,started.body.id))?.state==='completed','generation did not finish',30000);
    return (await f.state()).imagegen.results.find(r=>r.requirement_id===id&&!before.has(r.id));
  };
  const approve=async(id,result)=>{const done=await f.post('/asset-list/'+id+'/approve',{resultId:result.id});assert.equal(done.status,200,JSON.stringify(done.body));};
  const inspect=async shot=>(await f.post(project.scope+'/inspect-generation',{sequenceId:shot+'-sequence',frame:0,bypassConsistency:true})).body.items[0];
  const mateo=(await references()).find(r=>r.name==='Mateo');
  return {mock,f,project,references,generate,approve,inspect,mateo};
}

test('a face reference is made from the approved character and used only for close framings',async t=>{
  const {mock,f,references,generate,approve,inspect,mateo}=await setup(t);
  const early=await f.post('/asset-list/'+mateo.id+'/face',{});
  assert.equal(early.status,409);assert.match(early.body.error,/Approve the character reference first/);
  await approve(mateo.id,await generate(mateo.id));
  const approved=(await references()).find(r=>r.id===mateo.id);

  const made=await f.post('/asset-list/'+mateo.id+'/face',{});
  assert.equal(made.status,200,JSON.stringify(made.body));
  assert.equal(made.body.required,false);assert.equal(made.body.face_of,mateo.id);
  assert.equal((await f.post('/asset-list/'+mateo.id+'/face',{})).status,409,'one face entry per character');
  // Until it is approved, close shots keep using the character picture.
  assert.equal((await inspect('portrait')).reference.libraryId,approved.library_id);

  const candidate=await generate(made.body.id),flow=[...mock.state.jobs.values()].at(-1).workflow;
  assert.match(flow[2].inputs.text,/head and shoulders portrait/);assert.doesNotMatch(flow[2].inputs.text,/full body|canvas jacket/i);
  assert.equal(flow[4].inputs.width,flow[4].inputs.height,'a square face picture');
  const nodes=Object.values(flow).map(n=>n.class_type);
  assert.ok(nodes.includes('IPAdapterAdvanced')&&nodes.includes('PrepImageForClipVision'),'conditioned on the character’s head: '+nodes);
  await approve(made.body.id,candidate);

  const face=(await references()).find(r=>r.id===made.body.id);
  assert.equal(face.referenceStatus,'approved');
  assert.equal((await references()).find(r=>r.id===mateo.id).library_id,approved.library_id,'the character approval is untouched');
  assert.equal((await inspect('portrait')).reference.libraryId,face.library_id);
  assert.equal((await inspect('full-body')).reference.libraryId,approved.library_id);

  // A newly approved character picture leaves the old face outdated rather than silently in use.
  await approve(mateo.id,await generate(mateo.id));
  assert.equal((await references()).find(r=>r.id===made.body.id).referenceStatus,'outdated');
  assert.equal((await inspect('portrait')).reference.libraryId,(await references()).find(r=>r.id===mateo.id).library_id);
});

test('framing decides when a face is wanted',()=>{
  for(const framing of ['Close-up portrait','Medium close-up','Headshot'])assert.equal(wantsFace({framing}),true,framing);
  for(const framing of ['Full-body shot','Wide shot','Medium shot','Close-up of her hands','Close-up insert of the key'])assert.equal(wantsFace({framing}),false,framing);
  assert.equal(wantsFace({framing:'Medium shot',faceImportance:'required'}),true);
  assert.equal(wantsFace({framing:'Wide shot',faceImportance:'required'}),false);
  assert.equal(wantsFace({framing:'Close-up',faceImportance:'none'}),false);
});
