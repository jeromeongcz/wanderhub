// V2.1 Phase 0: reproductions of regeneration gaps, with compilers and a mock ComfyUI. No image or AI request is made.
// Each `todo` test states the required behaviour and fails today; the phase that fixes it removes the mark.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,mockComfy,job,until,generateReferences,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {protectStyle} from '../app/shared/protected-style.ts';
import {renderingStyleByName} from '../app/shared/rendering-styles.ts';

const sent=mock=>[...mock.state.jobs.values()].map(j=>({positive:j.workflow[2].inputs.text,negative:j.workflow[3].inputs.text}));
const settled=(f,id)=>until(async()=>['completed','failed','cancelled','interrupted'].includes((await job(f,id))?.state),'job did not finish',30000);
const gap=(phase,reason)=>({todo:'Phase '+phase+': '+reason});

async function project(t,options={}){
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,...options});
  const references=async()=>(await f.get(setup.scope)).body.references;
  return {mock,f,setup,references};
}
async function changeStyle(f,setup,style){
  const base='/projects/'+setup.id,plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post(base+'/creative/unlock',{version:(await plan()).version})).status,200);
  const current=await plan();
  const saved=await f.post(base+'/creative/config',{version:current.version,config:{...current.config,renderingStyle:style}});
  assert.equal(saved.status,200,JSON.stringify(saved.body));
}

test('1. a motion correction keeps the current visual state and identity',gap(2,'the screen sends a whole prompt it cut at 3300 characters, and the server dispatches it as given'),async t=>{
  const {mock,f,setup}=await project(t,{fullFrame:true});
  const first=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});await settled(f,first.body.id);
  const row=(await f.get(setup.scope)).body.assets[0];
  // What a long prompt becomes once cut: the required state is no longer in the text that is sent.
  const answer=await f.post(setup.scope,{replace:true,confirm:true,corrections:{[row.fingerprint]:{positive:'Motion correction: lift the left hand',negative:row.negative}}});
  assert.equal(answer.status,202,JSON.stringify(answer.body));await settled(f,answer.body.id);
  assert.match(sent(mock).at(-1).positive,/Current visual state/);
});

test('2. one phrase of a style is not complete protection',gap(1,'protection only looks for the first phrase of the style'),()=>{
  const style=renderingStyleByName('Anime'),phrases=style.positive.split(', ');
  const guarded=protectStyle('a road at dusk, '+phrases[0],'blurry','Anime',{edited:true});
  for(const phrase of phrases)assert.ok(guarded.positive.includes(phrase),'missing "'+phrase+'": '+guarded.positive);
});

test('3. a negative prompt cannot silently exclude the project style',gap(2,'exclusions that contradict the style are dispatched unchanged'),()=>{
  const guarded=protectStyle('a road at dusk','anime artwork, clean linework','Anime',{edited:true});
  assert.ok(!/anime artwork|clean linework/.test(guarded.negative)||guarded.notes.some(note=>/exclu|contradict/i.test(note)),guarded.negative);
});

test('4. incompatible previous settings offer a choice instead of only refusing',gap(3,'reusing a checkpoint that cannot do the new style is refused with no compatible alternative'),async t=>{
  const {f,setup,references}=await project(t,{reference:true,renderingStyle:'Anime'});
  const reference=(await references())[0];
  const first=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],confirm:true});await settled(f,first.body.id);
  const candidate=(await f.state()).imagegen.results.find(r=>r.requirement_id===reference.id);
  await changeStyle(f,setup,'Watercolor');
  const {positive,negative,seed,model}=candidate.meta;
  const answer=await f.post('/projects/'+setup.id+'/imagegen/plan',{scope:'selected',requirementIds:[reference.id],overrides:{[reference.id]:{positive,negative,seed,model}}});
  assert.ok(answer.status===200||answer.body.choices?.length,'refused without a choice: '+JSON.stringify(answer.body));
});

// Expected to be a gap, but already safe: a queued reference is rechecked before it is submitted.
for(const manual of [false,true])test('5. a style change stops the rest of a running reference batch'+(manual?' with an edited prompt':''),async t=>{
  const {mock,f,setup,references}=await project(t,{reference:true,objects:true,renderingStyle:'Anime'});
  const ids=(await references()).map(r=>r.id);
  assert.ok(ids.length>=2,'the fixture needs two references');
  mock.hold();
  const overrides=manual?Object.fromEntries(ids.map(id=>[id,{positive:'a quiet place'}])):undefined;
  const started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:ids,overrides,confirm:true});
  assert.equal(started.status,202,JSON.stringify(started.body));
  await until(()=>mock.state.submissions===1,'first image was not submitted',15000);
  await changeStyle(f,setup,'Watercolor');
  mock.release();await settled(f,started.body.id);
  assert.equal(mock.state.submissions,1,'an outdated recipe was submitted');
  assert.match((await job(f,started.body.id)).detail,/changed after it was queued/);
});

test('6. the server and the screen agree on which references still need generating',gap(5,'a candidate that failed inspection counts as missing on screen but not to the server'),async t=>{
  const {f,setup,references}=await project(t,{reference:true});
  const reference=(await references())[0];
  const first=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],confirm:true});await settled(f,first.body.id);
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const row=db.prepare('SELECT id,meta FROM imagegen_results WHERE requirement_id=?').get(reference.id);
  db.prepare('UPDATE imagegen_results SET meta=? WHERE id=?').run(JSON.stringify({...JSON.parse(row.meta),inspection:{blocking:['Blank image']}}),row.id);db.close();
  assert.equal((await f.state()).imagegen.requirements.find(r=>r.id===reference.id).referenceStatus,'failed');
  const plan=await f.post('/projects/'+setup.id+'/imagegen/plan',{scope:'missing',includeOptional:true});
  assert.ok(plan.body.items?.some(i=>i.requirementId===reference.id),'not eligible on the server: '+JSON.stringify(plan.body.error));
});

test('7. a retry is refused when the saved dispatched text no longer matches the current recipe',gap(4,'retry compares editable text and settings, never the dispatched conditioning'),async t=>{
  const {mock,f,setup,references}=await project(t,{reference:true,renderingStyle:'Anime'});
  for(let n=1;n<=4;n++)mock.state.failNumbers.add(n);
  const reference=(await references())[0];
  const first=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],confirm:true});await settled(f,first.body.id);
  assert.equal((await job(f,first.body.id)).state,'failed');
  // Stands in for a recipe saved by a release whose protected guidance differed.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const saved=JSON.parse(db.prepare('SELECT request FROM imagegen_jobs WHERE job_id=?').get(first.body.id).request);
  for(const item of saved.items)item.dispatchPositive='guidance from an older release';
  db.prepare('UPDATE imagegen_jobs SET request=? WHERE job_id=?').run(JSON.stringify(saved),first.body.id);db.close();
  mock.state.failNumbers.clear();
  const retry=await f.post('/jobs/'+first.body.id+'/image-retry',{});
  assert.equal(retry.status,409,'retried with outdated dispatched text: '+JSON.stringify(retry.body));
});

// ---- already safe, locked so later phases keep it ----
test('a failed job whose recipe is unchanged can still be retried',async t=>{
  const {mock,f,setup,references}=await project(t,{reference:true,renderingStyle:'Anime'});
  for(let n=1;n<=4;n++)mock.state.failNumbers.add(n);
  const reference=(await references())[0];
  const first=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],confirm:true});await settled(f,first.body.id);
  mock.state.failNumbers.clear();
  const retry=await f.post('/jobs/'+first.body.id+'/image-retry',{});
  assert.equal(retry.status,202,JSON.stringify(retry.body));await settled(f,retry.body.id);
  assert.equal((await job(f,retry.body.id)).state,'completed');
});
