import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app,mockComfy} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 8 intervals, preview: an approved clip that owns the opening interval of a shot shows its own frame inside that interval,
// at the time export uses; outside the interval the shot shows native animation. The clip carries its frame index in eight pixel
// blocks, so each canvas read gives the clip frame on screen. ComfyUI is held and never used.
test('the preview shows the interval clip’s frame inside its interval',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-interval-preview-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock=await mockComfy();t.after(()=>{mock.release();return mock.close();});mock.hold();
  const f=await app(t,{mock});
  // Native artwork is prepared and approved: the shot still has native parts outside its interval.
  const setup=await sequenceControlFixture(f,{distinct:true,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const target='opening:'+opening;
  const upload=async(file,bytes,coverage)=>(await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':file},body:bytes}));
  // The interval length is measured by a probe upload; the clip used is then exactly that long, so it fits.
  const probeFile=join(dir,'probe.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=9','-c:v','libx264','-pix_fmt','yuv420p','-an',probeFile]);
  const probe=await (await upload('probe.mp4',await readFile(probeFile),'opening')).json();
  const required=probe.coverage.requiredSeconds;
  assert.ok(required>1&&required<6,'the opening interval is a part of the shot');
  const path=join(dir,'coded.mp4');
  const frames=Math.round(required*24);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=640x360:r=24:d=${frames/24}`,'-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  const made=await (await upload('coded.mp4',await readFile(path),'opening')).json();
  assert.equal(made.coverage.fit,'fits');
  await fetch(f.url()+'/api'+base+'/media-candidates/'+made.id+'/approve',{method:'POST',headers:{'X-Wanderer':'1','Content-Type':'application/json'},body:'{}'});
  const act=await fetch(f.url()+'/api'+base+'/shots/'+shotId+'/source-intervals',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify({candidateId:made.id})});
  assert.equal(act.status,200,await act.clone().text());
  const interval=(await act.json()).intervals[0];
  assert.equal(interval.startSeconds,0,'the opening interval starts the shot');
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Scene Preview & Approval'}).first().click();
  await page.getByRole('button',{name:/^Preview (selected shot|all scenes)$|^Generate motion preview$/}).first().click();
  const player=page.locator('section[aria-label="Sequence preview"]').first();
  await player.locator('canvas.sequence-preview').waitFor({state:'attached'});
  await page.getByRole('button',{name:'Play',exact:true}).first().click();
  const readFrames=()=>page.evaluate(()=>{
    const c=document.querySelector('canvas.sequence-preview');const ctx=c.getContext('2d');
    const {width:w,height:h}=c;
    let code=0;
    for(let k=0;k<8;k++){
      const x=Math.round((k*48+24)*w/640),y=Math.round(24*h/360);
      const [r]=ctx.getImageData(x,y,1,1).data;if(r>127)code+=2**k;
    }
    const text=document.querySelector('.shot-viewer-controls small')?.textContent??'';
    return {code,time:Number(text.split('/')[0]),text};
  });
  const results=[];
  for(let i=0;i<12;i++){
    await page.waitForTimeout(250);
    const sample=await readFrames();
    results.push({...sample,expected:Math.floor(sample.time*24)});
  }
  // Inside the interval, each read shows the clip frame for the time the player shows (within two frames of playback lag).
  const inside=results.filter(r=>r.time>0.2&&r.time<interval.endSeconds-0.3);
  assert.ok(inside.length>=3,'the preview played through the interval clip');
  for(const r of inside)assert.ok(Math.abs(r.code-r.expected)<=2,`at ${r.time}s the preview shows clip frame ${r.code}, expected about ${r.expected}`);
  assert.deepEqual(errors,[],'the page reports no errors');
});
