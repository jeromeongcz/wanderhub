import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Artwork actions name their scope: keyframes for a shot, artwork for a scene or the project.
// The confirmation keeps existing drafts and approved artwork. Nothing is generated here: the dialog is cancelled.
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  test('artwork actions use keyframe or artwork names by scope at '+viewport.width+'px',async t=>{
    const mock=await mockComfy();t.after(()=>mock.close());
    mock.hold();
    const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport});
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    const card=panel.getByRole('region',{name:'Generate artwork for selection'});
    await card.getByRole('button',{name:'Generate missing artwork',exact:true}).waitFor();
    // Scene Production opens on the first unfinished shot (CR-011): the label names keyframes until All shots is chosen.
    assert.match(await card.getByRole('button',{name:'Generate missing artwork',exact:true}).innerText(),/Generate Missing Keyframes \(\d+\)/);
    await panel.getByLabel('Shot',{exact:true}).selectOption('');
    assert.match(await card.getByRole('button',{name:'Generate missing artwork',exact:true}).innerText(),/Generate All Missing Artwork \(\d+\)/);
    assert.match(await panel.getByRole('button',{name:/^Generate All Artwork \(\d+\)$/}).innerText(),/Generate All Artwork \(\d+\)/);
    await panel.getByLabel('Shot',{exact:true}).selectOption(setup.shot.id);
    assert.match(await card.getByRole('button',{name:'Generate missing artwork',exact:true}).innerText(),/Generate Missing Keyframes \(\d+\)/);
    await panel.getByRole('button',{name:/^Generate All Keyframes \(\d+\)$/}).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByText('Existing drafts and approved artwork are kept.',{exact:false}).waitFor();
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await dialog.count(),0);
  });
}
