// Renders one fixture export through the existing native HyperFrames path (renderNative).
// Usage: node run-export.mjs <config.json> <fixtures-dir> <out-dir>
import {renderNative} from '../../app/server/export/native.mjs';
import {defaultSound} from '../../app/shared/sound.ts';
import {mkdir,copyFile,readFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const [configPath,fixtures,outRoot]=process.argv.slice(2).map(p=>resolve(p));
const cfg=JSON.parse(await readFile(configPath,'utf8'));
const dir=join(outRoot,cfg.name);
await rm(dir,{recursive:true,force:true});
const media=join(dir,'media-src');
await mkdir(media,{recursive:true});
const mimes={'.mp4':'video/mp4','.png':'image/png'};
const scenes=[];
for(const [i,s] of cfg.scenes.entries()){
  const id=`asset${i}`;
  await copyFile(join(fixtures,s.file),join(media,id));
  const tracks=[];
  if(s.voice){
    await copyFile(join(fixtures,s.voice),join(media,`voice${i}`));
    tracks.push({slot:'voice',asset:{id:`voice${i}`,mime:'audio/wav'},duration:null,voiceDuration:null});
  }
  scenes.push({id:'scene'+i,seconds:s.seconds,fixedLength:true,mediaStart:s.mediaStart??0,
    asset:{id,mime:mimes[s.file.slice(s.file.lastIndexOf('.'))]},layers:[],
    motion:{seconds:s.seconds,camera:'Locked',tracks:[]},sound:{spec:defaultSound,tracks}});
}
const snapshot={format:'16:9',options:{resolution:'720p',fps:cfg.fps,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes};
const started=performance.now();
const result=await renderNative(snapshot,{dir,media,signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({name:cfg.name,seconds:Number(((performance.now()-started)/1000).toFixed(1)),destination:result.destination,frames:result.frames,audio:result.audio}));
