// V3 baseline and Phase 1. The passing tests record what the app does today; the `todo` tests state the behaviour a later phase
// must deliver and currently fail. Mock ComfyUI and pure functions only: nothing here says how a picture looks.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {capture} from '../benchmarks/visual-quality-v3/capture.mjs';
import {scenarios} from '../benchmarks/visual-quality-v3/scenarios.mjs';
import {scenarioDraft,scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {formatCheckpointPrompt} from '../app/server/sequence/visual-spec.mjs';
import {selectShotReference} from '../app/shared/image-generation-v2.ts';
import {visualReviewCriteria} from '../app/shared/visual-review.ts';
import {dimensions,buildWorkflow} from '../app/server/imagegen/workflow.mjs';
import {inspectArtwork} from '../app/server/imagegen/inspection.mjs';
import {encodePng} from '../app/server/imagegen/matte.mjs';

// Which identity conditions a tie is decided by random library ids today, so it is not part of the stored baseline.
const stable=value=>JSON.parse(JSON.stringify(value,(key,v)=>key==='selection'?undefined:v));

test('every benchmark scenario still compiles and dispatches what was recorded',async()=>{
  const saved=JSON.parse(await readFile(new URL('../benchmarks/visual-quality-v3/captured.json',import.meta.url),'utf8'));
  assert.equal(saved.scenarios.length,11);
  assert.deepEqual(saved.scenarios.map(s=>s.frames.length),scenarios.map(s=>s.states.length));
  assert.deepEqual(stable(await capture()),stable(saved));
});

test('a character reference is a tall full-body picture, sent to an adapter that reads only its centre square',()=>{
  const [width,height]=dimensions('standard','16:9','character');
  assert.deepEqual([width,height],[648,1152]);
  // ComfyUI's clip_preprocess scales the short side to 224 and keeps the middle: this share of the height survives.
  const scaled=Math.round(height*224/width),top=Math.floor((scaled-224)/2)/scaled;
  assert.ok(top>0.21&&top<0.23,'the top '+Math.round(top*100)+'% is discarded, where a head-to-toe figure has its head');
});

const reference={filename:'wanderer-ref-00000000-0000-4000-8000-000000000000.png [temp]',adapter:'ip-adapter-plus_sdxl_vit-h.safetensors',clip:'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',weight:.3};

test('a character reference is cropped from the top, so the head reaches the adapter',()=>{
  const base={checkpoint:'sd_xl_base_1.0.safetensors',positive:'a person',negative:'',width:1152,height:648,seed:1,steps:20,cfg:6,sampler:'dpmpp_2m',scheduler:'karras'};
  const flow=buildWorkflow({...base,reference:{...reference,crop:'top'}});
  const prep=Object.entries(flow).find(([,n])=>n.class_type==='PrepImageForClipVision');
  assert.deepEqual([prep[1].inputs.crop_position,prep[1].inputs.image,flow[11].inputs.image],['top',['8',0],[prep[0],0]]);
  // Every other combination of references, pose and source still builds a valid graph around the extra node.
  const style={filename:'wanderer-style-00000000-0000-4000-8000-000000000000.png [temp]',weight:.35};
  const source={filename:'wanderer-source-00000000-0000-4000-8000-000000000000.png [temp]'};
  const pose={filename:'wanderer-pose-00000000-0000-4000-8000-000000000000.png [temp]',model:'sdxl-openpose.safetensors',strength:.7,detect:true};
  for(const crop of ['top',null])for(const styleReference of [style,null])for(const p of [pose,null])for(const src of [source,null,{...source,mask:'wanderer-mask-00000000-0000-4000-8000-000000000000.png [temp]'}])
    assert.ok(buildWorkflow({...base,reference:{...reference,crop,styleReference},pose:p,source:src,denoise:src?.5:1}));
  assert.throws(()=>buildWorkflow({...base,reference:{...reference,crop:'top',styleOnly:true}}),/identity reference/);
});

test('without the crop node the picture is still made, and says what is lost',async t=>{
  const mock=await mockComfy({conditioning:true,cropNode:false});t.after(()=>mock.close());
  const result=await capture({mock,only:['portrait']});
  const frame=result.scenarios[0].frames[0];
  assert.ok(!frame.nodes.includes('PrepImageForClipVision'));
  assert.match(frame.warnings.join(' '),/head may be cut off/);
});

test('between equal characters the conditioning identity follows who acts, not an id',{todo:'Phase 5'},()=>{
  const choose=(mateo,mara)=>selectShotReference([{id:mateo,name:'Mateo',kind:'character',enabled:true,available:true},{id:mara,name:'Mara',kind:'character',enabled:true,available:true}],'Medium two-shot').references.find(r=>r.selected).name;
  assert.equal(choose('1','2'),choose('2','1'));
});

test('two identical states in a row are refused or flagged',{todo:'Phase 2'},async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const draft=scenarioDraft(),sequence=draft.scenes[0].production.shots.find(s=>s.id==='walking').sequences[0];
  sequence.poses[1]='2s - '+sequence.stateDirections[0].state;sequence.stateDirections[1].state=sequence.stateDirections[0].state;
  // With persistent state ids, as AI-written plans have, the repeat is not ambiguous.
  sequence.visualStateIds=['a','b','c'];sequence.stateDirections.forEach((d,i)=>{d.stateId=sequence.visualStateIds[i];});
  const plan=(await f.state()).creative[project.id];
  await f.post(project.base+'/creative/unlock',{version:plan.version});
  const saved=await f.post(project.base+'/creative/draft',{draft,version:(await f.state()).creative[project.id].version});
  assert.ok(saved.status>=400||saved.body.warnings?.length,'saved without a word: '+saved.status);
});

test('a facial expression asked of a distant wide shot is flagged',{todo:'Phase 2'},async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const draft=scenarioDraft(),shot=draft.scenes[0].production.shots.find(s=>s.id==='portrait');
  shot.fields.Framing='Extreme wide establishing shot';shot.sequences[0].stateDirections[0].framing='Extreme wide establishing shot';
  shot.sequences[0].stateDirections[0].expression='one eyebrow slightly raised';
  const plan=(await f.state()).creative[project.id];
  await f.post(project.base+'/creative/unlock',{version:plan.version});
  await f.post(project.base+'/creative/draft',{draft,version:(await f.state()).creative[project.id].version});
  await f.post(project.base+'/creative/approve',{version:(await f.state()).creative[project.id].version,continue:true});
  const inspected=await f.post(project.scope+'/inspect-generation',{sequenceId:'portrait-sequence',frame:0,bypassConsistency:true});
  assert.match(JSON.stringify(inspected.body.items?.[0]?.warnings??[]),/face|expression|framing/i);
});

test('who is in the picture is stated once',async()=>{
  const saved=JSON.parse(await readFile(new URL('../benchmarks/visual-quality-v3/captured.json',import.meta.url),'utf8'));
  const prompt=saved.scenarios.find(s=>s.id==='three-interacting').frames[1].positive;
  assert.equal(prompt.match(/Visible subjects:/g).length,1);
});

test('review can record why a face, a body, a count or an action is wrong',{todo:'Phase 6'},()=>{
  const ids=visualReviewCriteria.map(c=>c.id);
  for(const id of ['face','anatomy','count','action'])assert.ok(ids.includes(id),'no criterion: '+id);
});

const picture=(armUp)=>{
  const size=640,rgba=Buffer.alloc(size*size*4,255);
  // A dark "arm" 18 pixels wide that moves from hanging to raised, between the sampled points.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const on=armUp?x>=240&&x<378&&y>=262&&y<280:x>=262&&x<280&&y>=262&&y<400;if(on)rgba.set([20,20,20,255],(y*size+x)*4);}
  return encodePng({width:size,height:size,rgba});
};
test('a moved arm is not reported as a near-identical picture',{todo:'Phase 4'},()=>{
  const before=inspectArtwork(picture(false)),after=inspectArtwork(picture(true),{previous:before});
  assert.notEqual(after.digest,before.digest);
  assert.ok(!after.warnings.some(w=>/identical/i.test(w)),after.warnings.join(' '));
});

test('a reference prompt states the face before the clothing, even when both are long',()=>{
  const long=prefix=>Array.from({length:30},(_,i)=>prefix+' detail number '+i).join('; ');
  const built=compileReferencePrompt({kind:'character',name:'Mateo',fields:{'Facial characteristics':'square jaw, deep-set brown eyes',Clothing:long('shirt'),Hair:long('hair')}});
  assert.match(built.positive,/square jaw, deep-set brown eyes, .*shirt detail number 0/);
});

test('a list of subjects that says more than the registered names is kept',()=>{
  const fragments=[{label:'Visible subjects',value:'Mateo'},{label:'Visible subjects',value:'Mateo, five shoppers'}];
  const positive='Visible subjects: Mateo, Visible subjects: Mateo, five shoppers';
  assert.equal(formatCheckpointPrompt(positive,{model:'sdxl',fragments,identities:[{name:'Mateo'}]}).positive,positive);
});
