// Rendering-style information on screen, with a mock ComfyUI: no image is generated and no look is judged.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,mockComfy,job,until,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

for(const width of [1440,390])test('pictures, jobs and a style change report the style at '+width+'px',async t=>{
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:'Anime'});
  const made=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});
  assert.equal(made.status,202,JSON.stringify(made.body));
  await until(async()=>(await job(f,made.body.id))?.state==='completed','generation did not finish',20000);
  for(const [path,body] of [['/prepare',{}],['/approve-frames',{}]]){
    const done=await f.post(setup.scope+path,body);assert.ok(done.status<300,path+': '+JSON.stringify(done.body));
    if(done.status===202)await until(async()=>(await job(f,done.body.id))?.state==='completed','preparing did not finish',30000);
  }
  assert.match((await job(f,made.body.id)).styleLine,/^Anime · .*style guidance sent · look not verified/);
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  const line=panel.locator('.style-line').filter({hasText:/Anime · matches project · .*style guidance sent · look not verified/}).first();
  await line.waitFor();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no sideways scroll');
  await fits();
  if(process.env.WANDERER_STYLE_SCREENSHOT){await line.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WANDERER_STYLE_SCREENSHOT+'-cards-'+width+'.png'});}

  // Creative Studio says what a change would leave outdated before it is saved.
  const plan=async()=>(await f.state()).creative[setup.id];
  assert.equal((await f.post('/projects/'+setup.id+'/creative/unlock',{version:(await plan()).version})).status,200);
  await page.addInitScript(id=>localStorage.setItem('wanderer.view.'+id+'.planTab','"research"'),setup.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Creative Studio/}).click();
  await page.getByRole('button',{name:'View all 18 rendering styles'}).click();
  await page.getByRole('group',{name:'Artistic and Specialized rendering styles'}).getByRole('button',{name:/^Watercolor/}).click();
  const notice=page.getByRole('status').filter({hasText:/Everything stays in history|could not be counted/});
  await notice.waitFor({timeout:10000});
  assert.match(await notice.innerText(),/Changing to Watercolor marks .*shot picture.* as outdated/);
  await notice.scrollIntoViewIfNeeded();
  if(process.env.WANDERER_STYLE_SCREENSHOT)await page.screenshot({path:process.env.WANDERER_STYLE_SCREENSHOT+'-change-'+width+'.png'});
  await fits();
  assert.deepEqual(errors,[]);
});
