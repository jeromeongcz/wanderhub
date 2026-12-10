import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

test('V2 execution workspace layout, real missing frames and sticky primary action at six widths',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const sticky=page.getByRole('region',{name:'Scene Production actions'}).locator('.v2-primary-action');
  const stage=name=>panel.locator('.seq-views.is-steps').getByRole('button',{name,exact:true});
  await panel.getByLabel('Scene',{exact:true}).selectOption(setup.sceneId);
  await panel.getByLabel('Shot',{exact:true}).selectOption(setup.shot.id);
  for(const width of [375,390,430,768,1280,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.locator('.scene-navigator').isVisible(),width>870);
    await stage('Reference Artwork').click();
    await panel.getByRole('group',{name:'Reference tools'}).waitFor();
    assert.equal(await sticky.isVisible(),true);
    await stage('Artwork & Keyframes').click();
    await panel.locator('.v2-missing-frame').first().waitFor();
    assert.match(await sticky.innerText(),/Generate Missing/);
    await stage('Motion & Animation').click();
    await panel.getByRole('button',{name:'Generate motion preview',exact:true}).waitFor();
    await panel.getByLabel('Planned keyframes',{exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Planned audio timeline',{exact:true}).count(),0);
    await stage('Audio & Effects').click();
    await panel.getByLabel('Planned audio timeline',{exact:true}).waitFor();
    assert.equal(await panel.getByLabel('Planned keyframes',{exact:true}).count(),0);
    await stage('Scene Preview & Approval').click();
    await panel.getByLabel('Scene readiness',{exact:true}).waitFor();
    assert.equal(await panel.getByRole('button',{name:'Approve selected shot',exact:true}).isDisabled(),true);
    assert.equal(await panel.getByLabel('Scene',{exact:true}).inputValue(),setup.sceneId);
    assert.equal(await panel.getByLabel('Shot',{exact:true}).inputValue(),setup.shot.id);
    const viewportFits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);
    assert.ok(viewportFits,'page overflows at '+width+'px');
  }
  assert.deepEqual(errors,[]);
});

test('motion clip selection, camera controls, actual playhead and waveform cue editing',async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{ambience:true});
  for(const a of (await f.get(setup.scope)).body.audio){
    const prepared=await f.post(setup.scope+'/audio',{sequenceId:a.id});
    assert.equal(prepared.status,202,JSON.stringify(prepared.body));
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','ambience did not finish',60000);
    assert.equal((await job(f,prepared.body.id)).state,'completed');
  }
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await panel.getByLabel('Scene',{exact:true}).selectOption(setup.sceneId);
  await panel.getByLabel('Shot',{exact:true}).selectOption(setup.shot.id);
  await panel.getByRole('button',{name:'Motion & Animation',exact:true}).click();
  await panel.getByRole('button',{name:'Generate motion preview',exact:true}).click();
  const player=panel.getByRole('region',{name:'Sequence preview'});
  await player.waitFor();
  const timeline=panel.getByRole('region',{name:'Motion timeline'});
  await timeline.getByRole('button',{name:'track camera',exact:true}).click();
  await timeline.getByLabel(/Timeline playhead/).fill('1.25');
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[aria-label="Preview position"]')?.value)-1.25)<.02);
  await panel.getByRole('checkbox',{name:/Override automatic camera movement/}).check();
  await panel.getByLabel('Pan (% width)',{exact:true}).fill('-8');
  await panel.getByLabel('Camera easing',{exact:true}).selectOption('linear');
  await panel.getByRole('button',{name:'Save motion adjustment',exact:true}).click();
  await until(async()=>(await f.get(setup.scope)).body.adjustments[setup.camera]?.camera?.pan===-.08);
  await panel.getByRole('button',{name:'Audio & Effects',exact:true}).click();
  const cue=panel.locator('.v2-cue-card').first();
  await cue.locator('summary').filter({hasText:'Waveform, volume'}).click();
  await cue.getByRole('button',{name:'Load recording waveform',exact:true}).click();
  await cue.getByRole('img',{name:/sampled audio waveform/}).waitFor();
  await cue.getByLabel('Fade in (s)',{exact:true}).fill('0.2');
  await cue.getByLabel('Fade out (s)',{exact:true}).fill('0.3');
  await cue.getByRole('button',{name:'Save cue mix',exact:true}).click();
  await until(async()=>(await f.get(setup.scope)).body.audio.some(a=>a.shotId===setup.shot.id&&a.mix.fadeIn===.2&&a.mix.fadeOut===.3));
  assert.deepEqual(errors,[]);
});
