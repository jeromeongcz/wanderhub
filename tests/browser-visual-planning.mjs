// V3 Phase 2: weak states are visible while planning, and the new fields can be set. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,until,job,generateReferences} from './helpers/imagegen-fixtures.mjs';
import {scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';

for(const width of [1280,390])test('Scene & Shot Planning shows plan checks and the new state fields at '+width+'px',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(f.url()+'/#project='+project.id,{waitUntil:'domcontentloaded'});
  // An approved plan opens in Scene Production, so go back to Creative Studio.
  await page.getByRole('button',{name:/Creative Studio/}).first().click();
  await page.getByRole('tab',{name:/Scene & Shot Planning/}).click();
  // The first shot is the close-up portrait; an action for the legs cannot be seen in it.
  const state=page.getByRole('region',{name:'Shot production plan'}).first();
  await state.getByRole('heading',{name:/Visual state progression/}).waitFor();
  await page.getByText('Advanced production tracks and structured actions').first().click();
  await state.getByText('State-specific appearance and continuity').first().click();
  await state.getByLabel('Face detail').first().selectOption('required');
  await state.getByLabel('State framing / camera').first().fill('Extreme wide shot');
  await state.getByRole('list',{name:'Plan checks'}).getByText(/faces are too small/).waitFor();
  await state.getByText('Individual subject appearance and pose').first().click();
  await state.getByLabel('Importance').first().selectOption('primary');
  assert.equal(await state.getByLabel('Importance').first().inputValue(),'primary');
  await state.getByText('Override action').first().click();
  await state.getByLabel('Mateo action').first().fill('blinks once');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'the page scrolls sideways');
});

test('a face reference can be added from an approved character, and pictures can be zoomed',async t=>{
  const mock=await mockComfy({conditioning:true});t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  const row=(await f.get(project.scope)).body.references.find(r=>r.name==='Mateo');
  const started=await generateReferences(f,project.id,{scope:'selected',requirementIds:[row.id],confirm:true});
  await until(async()=>(await job(f,started.body.id))?.state==='completed','generation did not finish',30000);
  const result=(await f.state()).imagegen.results.find(r=>r.requirement_id===row.id);
  assert.equal((await f.post('/asset-list/'+row.id+'/approve',{resultId:result.id})).status,200);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(f.url()+'/#project='+project.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Reference Artwork'}).first().click();
  const card=page.locator('.reference-review-card').filter({has:page.getByRole('heading',{name:'Mateo',exact:true})});
  await card.getByRole('button',{name:'View Mateo · Approved full size'}).click();
  const viewer=page.getByRole('dialog',{name:'Full size frame'});
  await viewer.getByRole('button',{name:'4×'}).click();
  assert.ok(await viewer.locator('.big-frame').evaluate(el=>el.scrollWidth>el.clientWidth*2),'the picture is enlarged inside the viewer');
  await viewer.getByRole('button',{name:'Close'}).click();
  await card.getByRole('button',{name:'Add face reference'}).click();
  await page.getByRole('heading',{name:'Mateo · face'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390,'the page scrolls sideways');
});

test('generated states record their areas for the motion check',async t=>{
  const mock=await mockComfy({conditioning:true});t.after(()=>mock.close());
  const f=await app(t,{mock}),project=await scenarioProject(f);
  for(const row of (await f.get(project.scope)).body.references.filter(r=>r.kind==='character')){
    const started=await generateReferences(f,project.id,{scope:'selected',requirementIds:[row.id],confirm:true});
    await until(async()=>(await job(f,started.body.id))?.state==='completed','generation did not finish',30000);
    const result=(await f.state()).imagegen.results.find(r=>r.requirement_id===row.id);
    await f.post('/asset-list/'+row.id+'/approve',{resultId:result.id});
  }
  for(const frame of [0,1]){
    const body={sequenceId:'walking-sequence',frame,bypassConsistency:true};
    const item=(await f.post(project.scope+'/inspect-generation',body)).body.items[0];
    const started=await f.post(project.scope,{...body,inspectionReceipt:item.inspectionReceipt,confirm:true});
    assert.equal(started.status,202,JSON.stringify(started.body));
    await until(async()=>(await job(f,started.body.id))?.state==='completed','generation did not finish',30000);
    if(!frame){
      const prepared=await f.post(project.scope+'/prepare',{fingerprint:item.sequenceKey});
      await until(async()=>(await job(f,prepared.body.id))?.state==='completed','preparation did not finish',30000);
      await f.post(project.scope+'/approve-frames',{fingerprint:item.sequenceKey});
    }
  }
  const stored=(await f.state()).imagegen.results.filter(r=>r.meta.sequenceKey);
  assert.ok(stored.every(r=>r.meta.inspection.cells.length===1024),'new pictures record their areas');
});
