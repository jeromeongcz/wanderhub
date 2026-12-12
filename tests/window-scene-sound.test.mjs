import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative,subtitleFile} from '../app/server/export/native.mjs';
import {defaultSound} from '../app/shared/sound.ts';

// Phase 8 step 3: a window of a raster shot plays its scene sound (voice) inside the window, at window time, and shows its
// voice captions only while they are inside the window. Local fixtures only; native render needs Chrome.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=(await import('node:fs')).existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

test('SRT captions of a window show only the cues inside it, at window time',()=>{
  const sound={spec:{...defaultSound,voiceOffset:0,captions:true},version:1,tracks:[{id:'v',slot:'voice',captions:[
    {start:0.5,end:1.5,text:'Before'},{start:2.5,end:3.5,text:'Inside'}]}]};
  const timeline=[{start:0,seconds:2,animationOffset:2,animationSeconds:4,sound}];
  const srt=subtitleFile(timeline);
  assert.match(srt,/00:00:00,500 --> 00:00:01,500\nInside/);
  assert.doesNotMatch(srt,/Before/);
});

test('a window plays the voice inside it at window time, and nothing outside it',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-window-sound-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','aevalsrc=0.5*sin(2*PI*1000*t)*between(t\\,0\\,1):s=48000:d=1','-c:a','pcm_s16le','-f','wav',join(media,'voice-asset')]);
  const sound=()=>({spec:{...defaultSound,voiceOffset:3,ducking:false,captions:false},version:1,
    tracks:[{id:'v',slot:'voice',asset_id:'voice-asset',asset:{id:'voice-asset',mime:'audio/wav'},duration:1,phones:[],captions:[],text:null}]});
  const options={resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const run=async(name,scenes)=>renderNative({format:'16:9',options,scenes},{dir:join(dir,name),media,signal:new AbortController().signal,progress:()=>{}});
  const onset=async result=>{
    const probe=execFileSync('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',result.destination]).toString().trim();
    if(!probe)return -1;
    const raw=execFileSync('ffmpeg',['-v','error','-i',result.destination,'-vn','-ac','1','-ar','48000','-f','s16le','-'],{maxBuffer:256*1024*1024});
    const samples=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
    const at=samples.findIndex(v=>Math.abs(v)>2000);
    return at<0?-1:at/48000;
  };
  const full=await run('full',[{id:'s',sceneId:'s',seconds:4,layers:[],motion:{seconds:4,camera:'Slow push',tracks:[]},sound:sound()}]);
  assert.ok(Math.abs((await onset(full))-3)<0.02,'the full shot plays the voice at 3 s');
  const inside=await run('inside',[{id:'s',sceneId:'s',seconds:2,layers:[],motion:{seconds:4,camera:'Slow push',tracks:[]},animationOffset:2,animationSeconds:4,sound:sound()}]);
  assert.ok(Math.abs((await onset(inside))-1)<0.02,'the window from 2 s plays the voice at 1 s of its own time');
  const before=await run('before',[{id:'s',sceneId:'s',seconds:2,layers:[],motion:{seconds:4,camera:'Slow push',tracks:[]},animationOffset:0,animationSeconds:4,sound:sound()}]);
  assert.equal(await onset(before),-1,'a window of the first two seconds does not play the voice at 3 s');
});
