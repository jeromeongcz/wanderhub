import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';

// Phase 8 step 1: a scene can play a window of its shot's animation. The window's frames are the same moments of the full shot.
// Local fixtures only; native HyperFrames needs Chrome, so the test skips with a reason when it is not installed.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=(await import('node:fs')).existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

const gray=path=>execFileSync('ffmpeg',['-v','error','-i',path,'-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:512*1024*1024});
// Mean grey difference between frame i of one render and frame j of another, sampled every seventh pixel.
const diff=(x,i,y,j,size)=>{let sum=0,n=0;for(let p=0;p<size;p+=7){sum+=Math.abs(x[i*size+p]-y[j*size+p]);n++;}return sum/n;};

test('a window of a shot’s animation shows the same moments as the full shot',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-window-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=1280x720:r=1','-frames:v','1','-f','image2','-c:v','png',join(media,'bg')]);
  const scene=extra=>({id:'w',sceneId:'w',seconds:4,asset:{id:'bg',mime:'image/png'},layers:[],motion:{seconds:4,camera:'Slow push',tracks:[]},sound:null,...extra});
  const options={resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const run=async(name,scenes)=>renderNative({format:'16:9',options,scenes},{dir:join(dir,name),media,signal:new AbortController().signal,progress:()=>{}});
  const full=await run('full',[scene({})]);
  const window=await run('window',[scene({seconds:2,animationOffset:2,animationSeconds:4})]);
  assert.equal(full.frames,96);
  assert.equal(window.frames,48);
  const size=1280*720;
  const a=gray(full.destination),b=gray(window.destination);
  assert.equal(a.length,96*size);
  assert.equal(b.length,48*size);
  for(const k of [0,12,30,47]){
    assert.ok(diff(b,k,a,k+48,size)<1,`window frame ${k} matches the full shot’s frame ${k+48}`);
  }
  // Negative control: the window is not the start of the shot, so its first frame differs from the full shot’s first frame.
  assert.ok(diff(b,0,a,0,size)>1,'the window does not show the start of the shot');
});
