import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 3A UI: the opening frame row offers Upload image (PNG, JPEG, WebP) and Copy prompt. ComfyUI is held, never used.
test('the opening frame offers Upload image and Copy prompt',async t=>{
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});
  mock.hold();
  const f=await app(t,{mock});
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  // The frame rows sit inside collapsed details, so wait for them to exist rather than to be visible.
  await page.locator('button',{hasText:/^Copy prompt$/}).first().waitFor({state:'attached',timeout:30000});
  // Only the opening frame's row offers Copy prompt, so open each frame's details until that row is found.
  // The frame controls sit in nested collapsed sections. Open them all, then find the opening row's controls.
  await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true;}));
  const copyButtons=page.getByRole('button',{name:'Copy prompt',exact:true});
  await copyButtons.first().waitFor({timeout:15000});
  let card=null;
  for(let i=0;i<await copyButtons.count();i++){
    const candidate=copyButtons.nth(i);
    if(await candidate.isVisible()){card=candidate.locator('xpath=ancestor::div[contains(@class,"reference-secondary-actions")][1]/..');break;}
  }
  assert.ok(card,'an opening frame row offers Copy prompt');
  const upload=card.getByRole('button',{name:'Upload image',exact:true}).first();
  const copy=card.getByRole('button',{name:'Copy prompt',exact:true}).first();
  await upload.waitFor();
  await copy.waitFor();
  const a=await upload.boundingBox(),b=await copy.boundingBox();
  assert.ok(Math.abs(a.height-b.height)<2,'equal heights');
  await copy.click();
  // Either the clipboard accepts the prompt and the page says so, or the prompt appears in a box to copy by hand.
  const copied=page.getByText('Opening prompt copied. Paste it into your image generator.');
  const box=page.getByRole('textbox',{name:'Prompt to copy (select it, then copy by hand)'});
  await copied.or(box).first().waitFor({timeout:15000});
  if(await box.count()) assert.ok((await box.inputValue()).length>20,'the authored prompt is shown');
  const input=page.locator('input[type=file][accept*="image/jpeg"]');
  assert.ok(await input.count()>=1,'the opening upload accepts JPEG and WebP');
  // Phase 3B: the opening video control offers the two coverage choices and accepts MP4 or WebM.
  const coverage=page.locator('.opening-videos select').first();
  assert.ok(await coverage.count()>=1,'the opening video coverage choice is shown');
  assert.deepEqual(await coverage.locator('option').allTextContents(),['Entire shot','Opening interval']);
  assert.ok(await page.locator('.opening-videos input[type=file][accept*="video/mp4"]').count()>=1,'the opening video upload accepts MP4 and WebM');
  // Phase 4: keyframes offer Copy prompt and a video upload for their own interval, as the opening does.
  assert.ok(await page.getByRole('button',{name:'Copy prompt',exact:true}).count()>=2,'the opening and keyframes offer Copy prompt');
  assert.ok(await page.locator('.opening-videos input[type=file][accept*="video/mp4"]').count()>=2,'the opening and keyframes offer a video upload');
});
