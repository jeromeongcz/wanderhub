// V2.1 Phase 1: one resolver, complete style protection and an authoritative recipe. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,job,until,generateReferences,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {protectStyle} from '../app/shared/protected-style.ts';

const has=(text,phrase)=>text.toLowerCase().includes(phrase.toLowerCase());
const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',20000);
const sent=mock=>[...mock.state.jobs.values()].map(j=>({positive:j.workflow[2].inputs.text,negative:j.workflow[3].inputs.text}));
function assertComplete(workflow,style,people){
  const resolved=resolveRenderingStyle(style,{people});
  for(const phrase of resolved.positivePhrases)assert.ok(has(workflow.positive,phrase),style+' positive lacks "'+phrase+'": '+workflow.positive);
  for(const phrase of resolved.negativePhrases)assert.ok(has(workflow.negative,phrase),style+' negative lacks "'+phrase+'": '+workflow.negative);
}

test('the resolver covers all 18 styles and leaves anatomy wording out of pictures without people',()=>{
  assert.equal(renderingStyles.length,18);
  for(const style of renderingStyles){
    const all=resolveRenderingStyle(style),place=resolveRenderingStyle(style,{people:false});
    assert.ok(all.positivePhrases.length&&place.positivePhrases.length&&all.negativePhrases.length,style);
    assert.ok(place.positivePhrases.every(x=>all.positivePhrases.includes(x)),style);
    assert.ok(!/anatomy|face|character/i.test(place.positive),style+': '+place.positive);
  }
  assert.equal(resolveRenderingStyle('Unknown'),undefined);
});

test('a partly stated style is completed, once',()=>{
  for(const style of renderingStyles){
    const phrases=resolveRenderingStyle(style).positivePhrases;
    const once=protectStyle('a road at dusk, '+phrases[0],'blurry',style,{edited:true});
    assertComplete(once,style,true);
    const twice=protectStyle(once.positive,once.negative,style,{edited:true});
    assert.deepEqual([twice.positive,twice.negative,twice.notes],[once.positive,once.negative,[]],style);
  }
});

for(const style of renderingStyles)test(style+': complete guidance reaches reference and shot conditioning, with a recipe',async t=>{
  for(const kind of ['reference','shot']){
    const mock=await mockComfy();t.after(()=>mock.close());
    const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,reference:kind==='reference',fullFrame:kind==='shot',renderingStyle:style});
    let started;
    if(kind==='reference'){
      const reference=(await f.get(setup.scope)).body.references.find(r=>r.kind==='background');
      started=await generateReferences(f,setup.id,{scope:'selected',requirementIds:[reference.id],overrides:{[reference.id]:{positive:'a quiet place'}},confirm:true});
    }else started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));await settled(f,started.body.id);
    assertComplete(sent(mock)[0],style,kind==='shot');
  }
});

test('the saved recipe separates protected requirements from editable settings and records what was sent',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Anime'});
  const started=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});await settled(f,started.body.id);
  const row=(await f.get(setup.scope)).body.assets.find(a=>a.candidates.length),recipe=row.candidates[0].meta.generationRecipe;
  assert.equal(recipe.version,1);
  assert.equal(recipe.protected.style.name,'Anime');assert.equal(recipe.protected.style.registryVersion,1);
  assert.ok(recipe.protected.visualState,'the current visual state is protected');
  assert.ok(recipe.protected.visibleSubjects.length);assert.ok(recipe.protected.continuity.length);
  assert.equal(recipe.editable.seed,row.candidates[0].meta.seed);
  assert.deepEqual(recipe.dispatched,sent(mock)[0]&&{positive:sent(mock)[0].positive,negative:sent(mock)[0].negative});
  assert.equal((await f.state()).imagegen.results[0].meta.generationRecipe,undefined,'the app state stays small');
});
