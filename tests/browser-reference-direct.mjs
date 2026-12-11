import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,until} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const width of [1280,390]){
  test('missing references start on one click at '+width+'px',async t=>{
    const mock=await mockComfy();
    t.after(()=>mock.close());
    const f=await app(t,{mock});
    const setup=await sequenceControlFixture(f,{prepare:false,reference:true});
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.goto(f.url()+'/#project='+setup.id);
    const group=page.locator('.reference-generation-actions');
    const generate=group.getByRole('button',{name:/^Generate \d+ missing required reference/});
    const regenerate=group.getByRole('button',{name:/^Regenerate all required references/});
    assert.equal(await page.getByRole('button',{name:/^Generate all (\d+ )?missing references/}).count(),0,'the duplicate project-wide reference action is removed');
    await generate.waitFor();
    const left=await generate.boundingBox(),right=await regenerate.boundingBox();
    assert.equal(left.y,right.y);
    assert.ok(right.x>=left.x+left.width);
    await generate.click();
    await until(()=>mock.state.submissions>0,'generation did not start',15000);
    assert.equal(await page.getByRole('region',{name:'Confirm reference batch'}).count(),0);
    assert.equal(await page.getByRole('dialog',{name:'Check reference prompts'}).count(),0);
    const none=group.getByRole('button',{name:'Generate missing required references (none missing)'});
    await none.waitFor({timeout:20000});
    assert.equal(await none.isDisabled(),true);
  });
}
