import {randomUUID} from 'node:crypto';
import {open,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {probe} from './export/native.mjs';

// Project-level background music (Phase 1): one track per project for now. The table allows more later.
// Files live in the same media folder as other uploads, under random names, and are removed with the track.
export const MUSIC_MAX_BYTES=128*1024*1024;
export const MUSIC_MIMES=['audio/wav','audio/mpeg'];
export const MUSIC_DEFAULTS={gain:0.25,loop:true,duck:true,fadeIn:1,fadeOut:2};
// Decision D4: speech lowers the music to this share of its configured volume. Used by the schedule in Phase 2.
export const DUCK_LEVEL=0.36;
const SETTING_KEYS=['gain','loop','duck','fadeIn','fadeOut','trimStart','trimEnd'];

export class MusicError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const fail=(status,message)=>{throw new MusicError(status,message);};

/** Identify the container from its first bytes. Returns the MIME type or null. */
export function sniffMusic(head){
  if(head.length>=12&&head.toString('ascii',0,4)==='RIFF'&&head.toString('ascii',8,12)==='WAVE')return 'audio/wav';
  if(head.length>=3&&head.toString('ascii',0,3)==='ID3')return 'audio/mpeg';
  if(head.length>=2&&head[0]===0xff&&(head[1]&0xe0)===0xe0)return 'audio/mpeg';
  return null;
}

export function settingsFrom(row){
  return {gain:row.gain,loop:!!row.loop,duck:!!row.duck,fadeIn:row.fade_in,fadeOut:row.fade_out,trimStart:row.trim_start??0,trimEnd:row.trim_end??null};
}

/** Validate a partial settings change. Unknown keys and out-of-range values are refused. */
export function validateSettings(body){
  if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'Send the music settings as an object.');
  for(const key of Object.keys(body))if(!SETTING_KEYS.includes(key))fail(400,`Unknown music setting: ${key}.`);
  const out={};
  if(body.gain!==undefined){
    if(typeof body.gain!=='number'||!Number.isFinite(body.gain)||body.gain<0||body.gain>1)fail(400,'Volume must be from 0% to 100%.');
    out.gain=body.gain;
  }
  for(const key of ['loop','duck'])if(body[key]!==undefined){
    if(typeof body[key]!=='boolean')fail(400,'Choose on or off.');
    out[key]=body[key];
  }
  for(const key of ['fadeIn','fadeOut'])if(body[key]!==undefined){
    if(typeof body[key]!=='number'||!Number.isFinite(body[key])||body[key]<0||body[key]>10)fail(400,'Fades must be from 0 to 10 seconds.');
    out[key]=body[key];
  }
  if(body.trimStart!==undefined){
    if(typeof body.trimStart!=='number'||!Number.isFinite(body.trimStart)||body.trimStart<0||body.trimStart>600)fail(400,'Start must be from 0 to 600 seconds.');
    out.trimStart=body.trimStart;
  }
  if(body.trimEnd!==undefined){
    if(body.trimEnd!==null&&(typeof body.trimEnd!=='number'||!Number.isFinite(body.trimEnd)||body.trimEnd<=0||body.trimEnd>600))fail(400,'End must be from 0 to 600 seconds, or blank for the end of the file.');
    out.trimEnd=body.trimEnd;
  }
  return out;
}

export function createMusic({store,media,probeFile=probe,now=()=>Date.now()}){
  const {get,all,run,tx}=store;
  const uploading=new Set();
  const requireProject=id=>{if(!get('SELECT id FROM projects WHERE id=?',id))fail(404,'Project not found.');};
  const rowFor=id=>get('SELECT * FROM project_music WHERE project_id=? ORDER BY created LIMIT 1',id);
  const view=row=>row?{id:row.id,name:row.name,mime:row.mime,bytes:row.bytes,duration:row.duration,settings:settingsFrom(row),updated:row.updated}:null;
  const removeFile=async id=>{if(id)await rm(join(media,id),{force:true});};
  return {
    get(projectId){requireProject(projectId);return view(rowFor(projectId));},
    file(projectId){
      requireProject(projectId);
      const row=rowFor(projectId);
      return row?{path:join(media,row.id),mime:row.mime,name:row.name}:null;
    },
    patch(projectId,body){
      requireProject(projectId);
      const changes=validateSettings(body);
      const row=rowFor(projectId);
      if(!row)fail(404,'Add background music before changing its settings.');
      const next={...settingsFrom(row),...changes};
      // The trimmed span must lie inside the file and have a positive length.
      const end=next.trimEnd??row.duration;
      if(end>row.duration+1e-6||end-next.trimStart<=0)fail(400,'The end must come after the start and stay inside the file.');
      run('UPDATE project_music SET gain=?,loop=?,duck=?,fade_in=?,fade_out=?,trim_start=?,trim_end=?,updated=? WHERE id=?',
        next.gain,next.loop?1:0,next.duck?1:0,next.fadeIn,next.fadeOut,next.trimStart,next.trimEnd,now(),row.id);
      return view(rowFor(projectId));
    },
    /** Stream the body to a temporary file, check it, then swap it in. Replacing keeps the saved settings. */
    async upload(projectId,{name,size,stream,contentType}){
      requireProject(projectId);
      if(!MUSIC_MIMES.includes(contentType))fail(415,'Use a WAV or MP3 file.');
      if(uploading.has(projectId))fail(409,'A music upload is already in progress for this project.');
      if(!Number.isSafeInteger(size)||size<16||size>MUSIC_MAX_BYTES)fail(413,'Choose a music file from 16 bytes to 128 MB.');
      if(typeof name!=='string'||!name.trim()||name.length>200)fail(400,'Use a file name of 1 to 200 characters.');
      uploading.add(projectId);
      const id=randomUUID(), saved=join(media,id), temp=saved+'.part';
      let handle=null, count=0, head=Buffer.alloc(0), committed=false;
      try{
        handle=await open(temp,'wx',0o600);
        for await(const chunk of stream){
          count+=chunk.length;
          if(count>size)fail(400,'The upload is larger than announced.');
          if(head.length<16)head=Buffer.concat([head,chunk.subarray(0,16-head.length)]);
          await handle.write(chunk);
        }
        await handle.close();
        handle=null;
        if(count!==size)fail(400,'The upload was incomplete.');
        const mime=sniffMusic(head);
        if(!mime||!MUSIC_MIMES.includes(mime))fail(415,'Use a WAV or MP3 file.');
        const info=await probeFile(temp);
        const audio=info.streams?.find(stream=>stream.codec_type==='audio');
        const duration=Number(info.format?.duration??audio?.duration);
        if(!audio||!Number.isFinite(duration)||duration<=0)fail(422,'The file has no readable audio.');
        await rename(temp,saved);
        const previous=rowFor(projectId);
        tx(()=>{
          if(previous)run('UPDATE project_music SET id=?,name=?,mime=?,bytes=?,duration=?,updated=? WHERE id=?',id,name.trim(),mime,count,duration,now(),previous.id);
          else run('INSERT INTO project_music (id,project_id,name,mime,bytes,duration,gain,loop,duck,fade_in,fade_out,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
            id,projectId,name.trim(),mime,count,duration,MUSIC_DEFAULTS.gain,MUSIC_DEFAULTS.loop?1:0,MUSIC_DEFAULTS.duck?1:0,MUSIC_DEFAULTS.fadeIn,MUSIC_DEFAULTS.fadeOut,now(),now());
        });
        committed=true;
        if(previous)await removeFile(previous.id);
        return view(rowFor(projectId));
      }finally{
        if(handle)await handle.close().catch(()=>{});
        if(!committed){await rm(temp,{force:true});await rm(saved,{force:true});}
        uploading.delete(projectId);
      }
    },
    async remove(projectId){
      requireProject(projectId);
      const row=rowFor(projectId);
      if(!row)return {removed:false};
      run('DELETE FROM project_music WHERE id=?',row.id);
      await removeFile(row.id);
      return {removed:true};
    },
    /** Ids of the files a project owns, read before the project is deleted so the files can be removed afterwards. */
    fileIdsFor(projectId){return all('SELECT id FROM project_music WHERE project_id=?',projectId).map(row=>row.id);},
    async removeFiles(ids){for(const id of ids)await removeFile(id);},
  };
}
