import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/imagegen-fixtures.mjs';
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
