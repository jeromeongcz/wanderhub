import {useEffect,useState} from 'react';
import {request} from './api.ts';

// Background music (Phase 4, part 1): upload, replace, remove, preview and saved settings. The timeline strip and the
// export are connected in Phase 3, after the stabilization merges (decision D2).
type Settings={gain:number;loop:boolean;duck:boolean;fadeIn:number;fadeOut:number;trimStart:number;trimEnd:number|null};
type Track={id:string;name:string;mime:string;bytes:number;duration:number;settings:Settings;updated:number};
const accepted=['audio/wav','audio/mpeg'];
const MAX_BYTES=128*1024*1024;

export function MusicPanel({projectId,online}:{projectId:string;online:boolean}){
  const base='/projects/'+projectId+'/music';
  const [track,setTrack]=useState<Track|null|undefined>(undefined);
  const [progress,setProgress]=useState<number|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  useEffect(()=>{
    let live=true;
    request<Track|null>(base).then(value=>{if(live)setTrack(value);}).catch(e=>{if(live)setError((e as Error).message);});
    return()=>{live=false;};
  },[base]);

  function sendFile(file:File){
    if(!accepted.includes(file.type)){setError('Use a WAV or MP3 file.');return;}
    if(file.size<16||file.size>MAX_BYTES){setError('Choose a file from 16 bytes to 128 MB.');return;}
    setBusy(true);setError('');setMessage('');setProgress(0);
    const xhr=new XMLHttpRequest();
    xhr.open('POST','/api'+base);
    xhr.setRequestHeader('Content-Type',file.type);
    xhr.setRequestHeader('X-Wanderer','1');
    xhr.setRequestHeader('X-File-Name',encodeURIComponent(file.name));
    xhr.upload.addEventListener('progress',event=>{if(event.lengthComputable)setProgress(event.loaded/event.total);});
    xhr.addEventListener('load',()=>{
      setBusy(false);setProgress(null);
      if(xhr.status===201){setTrack(JSON.parse(xhr.responseText) as Track);setMessage('Background music saved.');}
      else{
        let text='The music could not be saved.';
        try{text=JSON.parse(xhr.responseText).error||text;}catch{/* not JSON */}
        setError(text);
      }
    });
    xhr.addEventListener('error',()=>{setBusy(false);setProgress(null);setError('The upload failed. Check the connection and try again.');});
    xhr.send(file);
  }

  async function save(patch:Partial<Settings>){
    setError('');
    try{setTrack(await request<Track>(base,patch,'PATCH'));}
    catch(e){setError((e as Error).message);}
  }

  async function remove(){
    setError('');
    try{await request(base,undefined,'DELETE');setTrack(null);setMessage('Background music removed.');}
    catch(e){setError((e as Error).message);}
  }

  const locked=!online||busy;
  return <section className="panel form music-panel" aria-label="Background music">
    <h4>Background music</h4>
    {track===undefined&&!error&&<p className="muted">Loading background music…</p>}
    {track?<>
      <p><strong>{track.name}</strong> · {track.duration.toFixed(2)} s</p>
      <audio controls preload="none" src={'/api'+base+'/file'} aria-label="Preview background music"/>
      <label>Volume ({Math.round(track.settings.gain*100)}%)
        <input type="range" min={0} max={100} step={1} aria-label="Background music volume" disabled={locked}
          value={Math.round(track.settings.gain*100)}
          onChange={e=>setTrack({...track,settings:{...track.settings,gain:+e.target.value/100}})}
          onPointerUp={()=>void save({gain:track.settings.gain})} onKeyUp={()=>void save({gain:track.settings.gain})}/>
      </label>
      <label><input type="checkbox" aria-label="Loop background music" checked={track.settings.loop} disabled={locked}
        onChange={e=>void save({loop:e.target.checked})}/> Loop when shorter than the video</label>
      <label><input type="checkbox" aria-label="Lower music under speech" checked={track.settings.duck} disabled={locked}
        onChange={e=>void save({duck:e.target.checked})}/> Lower under narration and dialogue (applies to the export once it is connected)</label>
      <div className="inline">
        <label>Start at (seconds)<input type="number" min={0} max={600} step={0.5} aria-label="Start at seconds" disabled={locked}
          value={track.settings.trimStart} onChange={e=>void save({trimStart:+e.target.value})}/></label>
        <label>End at (seconds, blank for the end of the file)<input type="number" min={0} max={600} step={0.5} aria-label="End at seconds" disabled={locked}
          value={track.settings.trimEnd??''} onChange={e=>void save({trimEnd:e.target.value===''?null:+e.target.value})}/></label>
        <label>Fade in (seconds)<input type="number" min={0} max={10} step={0.5} aria-label="Fade in seconds" disabled={locked}
          value={track.settings.fadeIn} onChange={e=>void save({fadeIn:+e.target.value})}/></label>
        <label>Fade out (seconds)<input type="number" min={0} max={10} step={0.5} aria-label="Fade out seconds" disabled={locked}
          value={track.settings.fadeOut} onChange={e=>void save({fadeOut:+e.target.value})}/></label>
      </div>
      <div className="inline">
        <label>Replace music<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" aria-label="Replace background music" disabled={locked}
          onChange={e=>{const file=e.target.files?.[0];if(file)sendFile(file);e.target.value='';}}/></label>
        <button type="button" disabled={locked} onClick={()=>void remove()}>Remove music</button>
      </div>
    </>:track===null?<>
      <p className="muted">No background music yet. Add a WAV or MP3 file to play under the video.</p>
      <label>Add music<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" aria-label="Add background music" disabled={locked}
        onChange={e=>{const file=e.target.files?.[0];if(file)sendFile(file);e.target.value='';}}/></label>
    </>:null}
    {progress!==null&&<progress value={progress} max={1} aria-label="Music upload progress">{Math.round(progress*100)}%</progress>}
    {message&&<p role="status">{message}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
  </section>;
}
