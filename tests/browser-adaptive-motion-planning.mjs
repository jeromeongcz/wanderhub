import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {app} from './helpers/imagegen-fixtures.mjs';
import {p,config,fixture,compile} from './fixtures/adaptive-motion-scene.mjs';
for(const width of [1440,390])test(`action-aware shot planning shows honest coverage and scoped artwork counts at ${width}px`,async t=>{
 const f=await app(t),limitedBudget={...config,details:{...config.details,fields:{...config.details.fields,'Asset generation budget':'1'}}},created=await f.post('/projects',{...p,config:limitedBudget}),id=created.body.id,base='/projects/'+id;
 const draft=compile(fixture());draft.artDirection.approved=true;for(const c of [...draft.characters,...draft.environments])c.identity.approved=true;const saved=await f.post(base+'/creative/draft',{version:0,draft});assert.equal(saved.status,200,JSON.stringify(saved.body));
 const prepared=structuredClone(saved.body.draft);prepared.artDirection.approved=true;for(const c of [...prepared.characters,...prepared.environments])c.identity.approved=true;
 const approved=await f.post(base+'/creative/draft',{version:saved.body.version,draft:prepared});assert.equal(approved.status,200,JSON.stringify(approved.body));
 const before=(await f.state()).creative[id].draft;
 const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(id=>localStorage.setItem('wanderer.view.'+id+'.planTab','"scenes"'),id);
 await page.goto(f.url()+'/#project='+id,{waitUntil:'domcontentloaded'});
 await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
 await page.locator('.plan-tabs').getByRole('tab',{name:/Scene & Shot Planning/}).click();
 const report=page.locator('details[aria-label="Action-aware motion plan"]:visible');await report.locator('summary').click();
 assert.match(await report.innerText(),/Advisory range 8–10/);assert.match(await report.innerText(),/Planned coverage: needs additional states/);assert.match(await report.innerText(),/Technical status: technically valid/);
 await report.getByRole('button',{name:'Check saved shot artwork requirements'}).click();await report.getByText(/unique shot artwork requirements/).waitFor();
 assert.match(await report.innerText(),/2 unique shot artwork requirements/);assert.match(await report.innerText(),/Generation time is unknown/);assert.match(await report.innerText(),/only 1 project-budget slot remains/);assert.match(await report.innerText(),/Artistic verification from planning: needs visual verification/);
 assert.deepEqual((await f.state()).creative[id].draft,before);assert.equal((await f.state()).imagegen.results.length,0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no horizontal overflow');assert.deepEqual(errors,[]);
 if(process.env.WANDERER_MOTION_SCENE_SCREENSHOT){await report.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WANDERER_MOTION_SCENE_SCREENSHOT+'-'+width+'.png'});}
});
