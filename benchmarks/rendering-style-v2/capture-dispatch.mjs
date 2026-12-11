// Writes dispatched.json: the text and checkpoint each ComfyUI workflow actually received, for all 18 styles.
// Uses the test suite's mock ComfyUI and a temporary workspace, so nothing is generated. Run: node benchmarks/rendering-style-v2/capture-dispatch.mjs
import {writeFile} from 'node:fs/promises';
import {app,mockComfy,job,until,generateReferences,productionAssets} from '../../tests/helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from '../../tests/helpers/sequence-control-fixture.mjs';
import {styles} from './compile.mjs';

const cleanup=[],t={after:fn=>cleanup.unshift(fn)};
const sent=mock=>[...mock.state.jobs.values()].map(j=>({checkpoint:j.workflow[1].inputs.ckpt_name,positive:j.workflow[2].inputs.text,negative:j.workflow[3].inputs.text}));
const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',20000);
const rows=[];
for(const style of styles){
  const row={style};
  for(const kind of ['reference','shot','fullFrameShot']){
    const mock=await mockComfy();t.after(()=>mock.close());
    const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:kind==='reference',fullFrame:kind==='fullFrameShot',renderingStyle:style});
    let started;
    if(kind==='reference'){
      const reference=(await f.get(setup.scope)).body.references.find(r=>r.kind==='background');
      started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],count:1,confirm:true});
    }else started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
    if(started.status!==202)throw new Error(style+' '+kind+': '+JSON.stringify(started.body));
    await settled(f,started.body.id);
    row[kind]=sent(mock);
    for(const done of cleanup.splice(0))await done();
  }
  rows.push(row);
}
await writeFile(new URL('./dispatched.json',import.meta.url),JSON.stringify(rows,null,1)+'\n');
console.log(rows.length+' styles captured');
