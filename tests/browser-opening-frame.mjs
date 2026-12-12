import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 3A and Phase 7 UI: the opening frame row offers Upload Image (PNG, JPEG, WebP), Upload Video, and a Copy menu. ComfyUI is held, never used.
test('the opening frame offers Upload Image, Upload Video and a Copy menu',async t=>{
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
  await page.locator('summary',{hasText:/^Copy ▾$/}).first().waitFor({state:'attached',timeout:30000});
  // Only the opening frame's row offers Copy prompt, so open each frame's details until that row is found.
  // The frame controls sit in nested collapsed sections. Open them all, then find the opening row's controls.
  await page.evaluate(()=>document.querySelectorAll('details:not(.copy-menu)').forEach(d=>{d.open=true;}));
  const copyButtons=page.getByRole('group').locator('summary',{hasText:/^Copy ▾$/}).or(page.locator('summary',{hasText:/^Copy ▾$/}));
  await copyButtons.first().waitFor({timeout:15000});
  let card=null;
  for(let i=0;i<await copyButtons.count();i++){
    const candidate=copyButtons.nth(i);
    if(await candidate.isVisible()){card=candidate.locator('xpath=ancestor::div[contains(@class,"reference-secondary-actions")][1]/..');break;}
  }
  assert.ok(card,'an opening frame row offers the Copy menu');
  const upload=card.getByRole('button',{name:'Upload Image',exact:true}).first();
  const video=card.getByRole('button',{name:'Upload Video',exact:true}).first();
  const copy=card.locator('summary',{hasText:/^Copy ▾$/}).first();
  await upload.waitFor();
  await copy.waitFor();
  const a=await upload.boundingBox(),b=await video.boundingBox(),c=await copy.boundingBox();
  assert.ok(Math.abs(a.height-b.height)<2&&Math.abs(a.height-c.height)<2,'equal heights');
  await copy.click();
  // Phase 7: the menu offers image and video prompts, with a view of the complete prompt.
  const menu=card.locator('.copy-menu-items');
  assert.deepEqual((await menu.getByRole('menuitem').allTextContents()).map(x=>x.trim()),['Copy Image Prompt','Copy Video Prompt · Opening interval','Copy Video Prompt · Entire shot','View Prompt & Attachments']);
  await menu.getByRole('menuitem',{name:'Copy Image Prompt'}).click();
  // Either the clipboard accepts the prompt and the page says so, or the complete prompt opens in a dialog to copy by hand.
  const copied=page.getByText('Image prompt copied. Paste it into your image generator.');
  const box=page.getByRole('textbox',{name:'Complete prompt'});
  await copied.or(box).first().waitFor({timeout:15000});
  if(await box.count()) {assert.ok((await box.inputValue()).length>20,'the authored prompt is shown');await page.getByRole('button',{name:'Close',exact:true}).first().click();}
  // Phase 6.1: the shared Upload Image dialog accepts JPEG and WebP.
  await upload.click();
  const imageDialog=page.getByRole('dialog',{name:/^Upload Image/});
  await imageDialog.waitFor({timeout:10000});
  assert.match(await imageDialog.locator('input[type=file]').getAttribute('accept'),/image\/jpeg/);
  await imageDialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await imageDialog.waitFor({state:'detached',timeout:10000});
  // Phase 6.2: the shared Upload Video dialog offers the two coverage choices for an opening frame, and accepts MP4 or WebM.
  await video.click();
  const videoDialog=page.getByRole('dialog',{name:/^Upload Video/});
  await videoDialog.waitFor({timeout:10000});
  const coverage=videoDialog.locator('select').first();
  assert.ok(await coverage.count()>=1,'the opening video coverage choice is shown');
  assert.deepEqual(await coverage.locator('option').allTextContents(),['Entire shot','Opening interval']);
  assert.match(await videoDialog.locator('input[type=file]').getAttribute('accept'),/video\/mp4/);
  await videoDialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await videoDialog.waitFor({state:'detached',timeout:10000});
  // Phase 4: keyframes offer Copy prompt and a video upload for their own interval, as the opening does, with a fixed interval (no coverage choice).
  assert.ok(await page.locator('summary',{hasText:/^Copy ▾$/}).count()>=2,'the opening and keyframes offer the Copy menu');
  assert.ok(await page.getByRole('button',{name:'Upload Video',exact:true}).count()>=2,'the opening and keyframes offer a video upload');
  const keyframeUpload=page.getByRole('button',{name:'Upload Video',exact:true}).nth(1);
  await keyframeUpload.click();
  const keyframeDialog=page.getByRole('dialog',{name:/^Upload Video/});
  await keyframeDialog.waitFor({timeout:10000});
  assert.equal(await keyframeDialog.locator('select').count(),0,'a keyframe video has no coverage choice; its interval is fixed');
  await keyframeDialog.getByRole('button',{name:'Cancel',exact:true}).click();
});
