// One project holding all the scenarios as shots, saved and approved through the real API.
import assert from 'node:assert/strict';
import {configDefault} from '../../app/server/creative/schema.mjs';
import {emptyVisual,newShot} from '../../app/shared/creative-v2.ts';
import {newSequence} from '../../app/shared/sequences.ts';
import {cast,scenarios} from './scenarios.mjs';

export function scenarioDraft(){
  const identity=(id,fields)=>({...emptyVisual(),id,fields,referenceUses:[]});
  const roster=Object.values(cast).map(x=>({name:x.name,description:x.name+', a recurring character.',identity:identity(x.id,x.fields)}));
  const shots=scenarios.map(s=>{
    const sequence={...newSequence(s.seconds),id:s.id+'-sequence',name:s.name,kind:'background',fullFrame:true,subjectId:'town',track:'full-frame',alpha:false,
      method:s.states.length>1?'frames':'static',description:s.states.length>1?s.name:s.states[0].state,poses:s.states.length>1?s.states.map(x=>x.at+'s - '+x.state):[],frameHint:s.states.length,
      stateDirections:s.states.map(x=>({state:s.states.length>1?x.state:'Static composition',change:x.change,preserve:'identity, clothing and location',
        visibleSubjectIds:[...s.characters,'town'],...(x.framing?{framing:x.framing}:{})}))};
    // A still carries its description on the shot.
    return {...newShot(s.seconds,s.name),id:s.id,characterIds:s.characters,fields:{Framing:s.framing},
      sequences:[sequence]};
  });
  const seconds=shots.reduce((n,x)=>n+x.seconds,0);
  return {schemaVersion:2,title:'Visual quality benchmark',logline:'Benchmark shots.',storyArc:'Benchmark shots.',script:{},continuity:'',characters:roster,
    environments:[{name:'Old town',description:'A quiet old town at dusk.',identity:identity('town',{})}],props:[],
    scenes:[{title:'Benchmarks',seconds,beat:'Benchmark shots.',narration:'',dialogue:[],characters:roster.map(x=>x.name),environment:'Old town',shot:'Varied',art:'Natural dusk light',motion:'As described per shot',transition:'Cut',audio:'Quiet town',sourceIds:[],
      production:{id:'scene-benchmarks',objective:'Benchmark.',emotion:'',style:{},shots}}]};
}

export async function scenarioProject(f,{renderingStyle='Illustrated',draft:adjust}={}){
  const made=await f.post('/projects',{title:'Visual quality benchmark',kind:'Folklore',format:'16:9',premise:'Benchmark shots.'});
  const base='/projects/'+made.body.id,draft=scenarioDraft();adjust?.(draft);
  const config={...configDefault,renderingStyle,duration:draft.scenes[0].seconds,generation:{frameContinuity:true,characterConsistency:true,environmentConsistency:false,referenceGeneration:'manual'},
    details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const saved=await f.post(base+'/creative/config',{config,version:0});assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,900));
  const stored=await f.post(base+'/creative/draft',{draft,version:saved.body.version});assert.equal(stored.status,200,JSON.stringify(stored.body).slice(0,900));
  const approved=await f.post(base+'/creative/approve',{continue:true,version:stored.body.version});assert.equal(approved.status,200,JSON.stringify(approved.body));
  return {id:made.body.id,base,scope:base+'/sequences',draft};
}
