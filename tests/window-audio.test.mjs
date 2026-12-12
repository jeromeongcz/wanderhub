import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';
import {windowTrack,windowCue} from '../app/shared/shot-window.ts';

// Phase 8 step 2: a window of a shot plays only its sound that falls inside the window, at window time.
// Local fixtures only; native HyperFrames needs Chrome, so the render test skips with a reason when it is not installed.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=(await import('node:fs')).existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

test('a track is trimmed to the window and moved to window time; cues the same way',()=>{
  // A beep from 3 s to 4 s of the shot, in a window from 2 s for 2 s: it sits at 1 s of the window.
  assert.deepEqual(windowTrack({start:3,offset:0,duration:1},2,2),{start:1,offset:0,duration:1});
  // A window that starts inside the beep keeps the rest of it, from the media position that matches.
  assert.deepEqual(windowTrack({start:3,offset:0,duration:1},3.5,2),{start:0,offset:0.5,duration:0.5});
  assert.equal(windowTrack({start:3,offset:0,duration:1},0,2),null,'outside the window');
  assert.deepEqual(windowCue({start:1,end:3},2,2),{start:0,end:1});
  assert.equal(windowCue({start:0,end:1},2,2),null);
});

test('a window plays the sound inside it at window time, and nothing outside it',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-window-audio-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  // A one-second beep, and its own file for the sequence track.
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','aevalsrc=0.5*sin(2*PI*1000*t)*between(t\\,0\\,1):s=48000:d=1','-c:a','pcm_s16le','-f','wav',join(media,'beep-asset')]);
  const sequence=(seconds,extra={})=>({id:'seq',seconds,start:0,end:seconds,layers:[],effects:[],cues:[],
    camera:{pan:0,tilt:0,zoom:1,shake:0,start:0,end:seconds,easing:'linear'},
    audio:[{id:'beep',asset:{id:'beep-asset',mime:'audio/wav'},start:3,offset:0,duration:1,gain:1}],...extra});
  const options={resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const run=async(name,scenes)=>renderNative({format:'16:9',options,scenes},{dir:join(dir,name),media,signal:new AbortController().signal,progress:()=>{}});
  // The beep's first sample above a threshold, in seconds from the start of the output, or -1 when there is none.
  const onset=async result=>{
    // A window with no sound in it has no audio stream at all: that is silence, not a failure.
    const probe=execFileSync('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',result.destination]).toString().trim();
    if(!probe)return -1;
    const raw=execFileSync('ffmpeg',['-v','error','-i',result.destination,'-vn','-ac','1','-ar','48000','-f','s16le','-'],{maxBuffer:256*1024*1024});
    const samples=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
    const at=samples.findIndex(v=>Math.abs(v)>2000);
    return at<0?-1:at/48000;
  };
  const full=await run('full',[{id:'s',sceneId:'s',seconds:4,sequence:sequence(4),sound:null}]);
  assert.ok(Math.abs((await onset(full))-3)<0.02,'the full shot plays the beep at 3 s');
  const inside=await run('inside',[{id:'s',sceneId:'s',seconds:2,animationOffset:2,animationSeconds:4,sequence:sequence(4),sound:null}]);
  assert.ok(Math.abs((await onset(inside))-1)<0.02,'the window from 2 s plays the beep at 1 s of its own time');
  const before=await run('before',[{id:'s',sceneId:'s',seconds:2,animationOffset:0,animationSeconds:4,sequence:sequence(4),sound:null}]);
  assert.equal(await onset(before),-1,'a window of the first two seconds does not play the beep at 3 s');
});
