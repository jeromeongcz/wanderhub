// Runs every scenario through the real server against a mock ComfyUI and writes captured.json: the compiled and
// dispatched prompts, chosen method and the submitted workflow. Local and deterministic: no model, no image.
//   node benchmarks/visual-quality-v3/capture.mjs
import {writeFile} from 'node:fs/promises';
import {app,mockComfy,until,job,generateReferences} from '../../tests/helpers/imagegen-fixtures.mjs';
import {scenarioProject} from './project.mjs';
import {scenarios} from './scenarios.mjs';

export async function capture({mock:given,only}={}){
  const cleanup=[],t={after:fn=>cleanup.unshift(fn)};
  try{
    const mock=given??await mockComfy({conditioning:true});if(!given)t.after(()=>mock.close());
    const f=await app(t,{mock}),project=await scenarioProject(f);
    const sent=()=>[...mock.state.jobs.values()].at(-1).workflow;
    const finished=async id=>until(async()=>(await job(f,id))?.state==='completed','generation did not finish',30000);
    // Identity references first, as the app makes them: their size and framing words decide where the face is.
    const references=(await f.get(project.scope)).body.references.filter(r=>r.kind==='character');
    let characterReference;
    for(const row of references){
      const started=await generateReferences(f,project.id,{scope:'selected',requirementIds:[row.id],confirm:true});
      await finished(started.body.id);
      const flow=sent();
      characterReference??={width:flow[4].inputs.width,height:flow[4].inputs.height,positive:flow[2].inputs.text,negative:flow[3].inputs.text};
      const result=(await f.state()).imagegen.results.find(r=>r.requirement_id===row.id);
      const approved=await f.post('/asset-list/'+row.id+'/approve',{resultId:result.id});
      if(approved.status!==200)throw new Error('Reference approval: '+approved.body.error);
    }
    const rows=[];
    for(const scenario of scenarios.filter(s=>!only||only.includes(s.id))){
      const frames=[];
      for(const [index,state] of scenario.states.entries()){
        const body={sequenceId:scenario.id+'-sequence',frame:index,bypassConsistency:true};
        const inspected=await f.post(project.scope+'/inspect-generation',body);
        const item=inspected.body.items?.[0];
        if(!item){frames.push({state:state.state,refused:inspected.body.error});continue;}
        const started=await f.post(project.scope,{...body,inspectionReceipt:item.inspectionReceipt,confirm:true});
        if(started.status!==202){frames.push({state:state.state,refused:started.body.error});continue;}
        await finished(started.body.id);
        const workflow=sent();
        // Later states wait for an approved opening frame, so approve this mock picture to reach them.
        if(index===0&&scenario.states.length>1){
          const prepared=await f.post(project.scope+'/prepare',{fingerprint:item.sequenceKey});await finished(prepared.body.id);
          await f.post(project.scope+'/approve-frames',{fingerprint:item.sequenceKey});
        }
        frames.push({state:state.state,change:state.change,method:item.method,denoise:item.denoise,checkpoint:item.checkpoint,
          positive:workflow[2].inputs.text,negative:workflow[3].inputs.text,width:workflow[4].inputs.width,height:workflow[4].inputs.height,
          warnings:given?item.warnings:undefined,omitted:item.compiler?.omissions?.map(o=>o.field)??[],selection:item.referenceSelection?.references.map(r=>({name:r.name,selected:r.selected}))??[],
          nodes:Object.values(workflow).map(n=>n.class_type),
          adapter:Object.values(workflow).filter(n=>n.class_type==='IPAdapterAdvanced').map(n=>({weight:n.inputs.weight,start:n.inputs.start_at,end:n.inputs.end_at}))});
      }
      rows.push({id:scenario.id,evaluate:scenario.evaluate,frames});
    }
    return {note:'Mock ComfyUI. Nothing here says how a picture looks.',scenarios:rows,characterReference};
  }finally{for(const fn of cleanup)await fn();}
}
if(process.argv[1]?.endsWith('capture.mjs'))await writeFile(new URL('captured.json',import.meta.url),JSON.stringify(await capture(),null,1)+'\n');
