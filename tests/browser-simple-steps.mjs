import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 10: Scene Production is a six-step sequence. Each step opens its workspace; planning returns to Creative Studio.
test('scene production shows six sequential steps and each step opens its workspace',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{fullFrame:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const steps=panel.locator('.seq-views.is-steps button');
  await steps.first().waitFor();
  assert.deepEqual(await steps.evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),
    ['Scene & Shot Planning','Reference Artwork','Artwork & Keyframes','Motion & Animation','Audio & Effects','Preview & Approval']);
  const pressed=name=>panel.getByRole('button',{name,exact:true}).getAttribute('aria-pressed');
  await panel.getByRole('button',{name:'Reference Artwork',exact:true}).click();
  assert.equal(await pressed('Reference Artwork'),'true');
  await panel.getByRole('button',{name:'Artwork & Keyframes',exact:true}).click();
  assert.equal(await pressed('Artwork & Keyframes'),'true');
  // Thumbnails carry their time in the shot; the AI review opens only on request.
  const labels=await page.locator('.scene-assets-grid .frame-n').allInnerTexts();
  assert.ok(labels.length>0,'the gallery lists frames');
  assert.ok(labels.every(text=>/^Frame \d+ · [\d.]+ s$/.test(text.trim())),JSON.stringify(labels));
  assert.equal(await page.locator('.scene-assets-grid details.frame-review').first().evaluate(el=>el.open),false);
  // Identity, conditioning and prompts sit in the Advanced frame tools disclosure, closed in the gallery.
  assert.equal(await page.locator('details.seq-frames').evaluate(el=>el.open),false);
  assert.equal(await pressed('Reference Artwork'),'false');
  await panel.getByRole('button',{name:'Motion & Animation',exact:true}).click();
  assert.equal(await pressed('Motion & Animation'),'true');
  await panel.getByRole('button',{name:'Audio & Effects',exact:true}).click();
  assert.equal(await pressed('Audio & Effects'),'true');
  assert.equal(await pressed('Motion & Animation'),'false');
  await panel.getByRole('button',{name:'Preview & Approval',exact:true}).click();
  assert.equal(await pressed('Preview & Approval'),'true');
  // Jobs and progress sit behind a disclosure that stays closed while nothing is running.
  const jobs=page.locator('details.production-jobs');
  await jobs.waitFor({state:'attached'});
  assert.equal(await jobs.evaluate(el=>el.open),false);
  // Planning is not duplicated here: the step opens Creative Studio, where the shots are planned.
  // Planning opens the scene approval panel in place; approval and revocation are per scene (CR-004).
  await panel.getByRole('button',{name:'Scene & Shot Planning',exact:true}).click();
  const planning=panel.getByRole('region',{name:'Scene shot planning'});
  // CR-004: the scene and shot plan is embedded here, so the step no longer returns to Creative Studio.
  await planning.locator('.seq-planning-editor').waitFor();
  assert.equal(await planning.getByRole('button',{name:/Shots in Creative Studio|shots in Creative Studio/}).count(),0);
  // A draft without staging has no per-scene approval: the controls stay hidden (the approval path is tested server-side).
  assert.equal(await planning.getByRole('button',{name:'Approve shots',exact:true}).count(),0);
  assert.deepEqual(errors,[]);
});
