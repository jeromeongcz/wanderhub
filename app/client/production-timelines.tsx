import {useEffect,useRef,useState} from 'react';
import {Progress} from './progress.tsx';
import type {Sequence} from '../shared/sequences.ts';

type TimelineShot={id:string;title:string;seconds:number;sequences:Sequence[]};
type Adjustment={start?:number;end?:number;speed:number;intensity:number};
export function MotionTimeline({shots,adjustments,selected,position,disabled,onSelect,onSeek}:{shots:TimelineShot[];adjustments:Record<string,Adjustment>;selected:string;position:number;disabled:boolean;onSelect:(id:string)=>void;onSeek?:(at:number)=>void}){
  const duration=shots.reduce((n,q)=>n+q.seconds,0);
  let offset=0;
  const groups=shots.map(q=>{const start=offset;offset+=q.seconds;return {...q,start};});
  const pct=(v:number)=>duration?100*v/duration:0;
  return <section className="v2-editor-timeline" aria-label="Motion timeline">
    <div className="line"><strong>Motion timeline</strong><small className="muted">{duration.toFixed(2)} s · selected clip controls below</small></div>
    {onSeek&&<label className="v2-timeline-scrub">Timeline playhead<input type="range" min={0} max={duration||1} step={.01} value={Math.min(position,duration)} disabled={disabled||!duration} onChange={e=>onSeek(Number(e.target.value))}/><span>{position.toFixed(2)} s</span></label>}
    <div className="v2-time-ruler" aria-hidden="true">{[0,.25,.5,.75,1].map(v=><small key={v}>{(duration*v).toFixed(1)}s</small>)}</div>
    {groups.map(q=><div key={q.id} className="v2-motion-group"><strong>{q.title} · {q.seconds}s</strong>
      {q.sequences.filter(s=>s.method!=='audio').map(s=>{const a=adjustments[s.id];const start=q.start+(a?.start??s.start),end=q.start+(a?.end??s.end),editable=['frames','procedural'].includes(s.method);
        return <div className="v2-audio-lane" key={s.id}><small>{s.kind}</small><div className="v2-audio-track">
          <button type="button" className="v2-timeline-clip" aria-pressed={selected===s.id} disabled={disabled} title={s.name+' · '+(start-q.start).toFixed(2)+'–'+(end-q.start).toFixed(2)+'s'} style={{left:pct(start)+'%',width:pct(end-start)+'%'}} onClick={()=>{if(editable)onSelect(s.id);onSeek?.(start);}}>{s.name}{!editable?' · still':''}</button>
          {onSeek&&<span className="v2-playhead" aria-hidden="true" style={{left:pct(position)+'%'}}/>}
        </div></div>;})}
    </div>)}
    {!groups.length&&<p className="muted">Select a planned shot.</p>}
    <small className="muted">Clip timing is taken from saved production adjustments. Static artwork has no motion controls. Select an animated clip to edit timing, speed and intensity.</small>
  </section>;
}

type Mix={revision:number;gain:number;trimStart:number;trimEnd:number|null;fadeIn:number;fadeOut:number};
type Edit=Omit<Mix,'revision'>;
const cap=12*1024*1024;
async function readBoundedAudio(src:string,signal:AbortSignal){
  const response=await fetch(src,{signal});
  if(!response.ok)throw Error('Could not load the saved recording.');
  const size=Number(response.headers.get('content-length'));
  if(size>cap)throw Error('Recording is too large for the optional waveform preview (12 MB). Numeric controls remain available.');
  const reader=response.body?.getReader();
  if(!reader)throw Error('Waveform preview is unavailable in this browser.');
  const chunks:Uint8Array[]=[];let length=0;
  try{while(true){const next=await reader.read();if(next.done)break;length+=next.value.byteLength;if(length>cap){await reader.cancel();throw Error('Recording exceeds the 12 MB waveform limit.');}chunks.push(next.value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes.buffer;
}
export function CueMixEditor({src,title,duration,mix,speech,disabled,onSave,onReset,onWaveformWork}:{src:string;title:string;duration:number|null;mix:Mix;speech:boolean;disabled:boolean;onSave:(edit:Edit)=>void;onReset:()=>void;onWaveformWork?:(label:string)=>void}){
  const [gain,setGain]=useState(mix.gain),[start,setStart]=useState(mix.trimStart),[end,setEnd]=useState<number|null>(mix.trimEnd),[fadeIn,setFadeIn]=useState(mix.fadeIn),[fadeOut,setFadeOut]=useState(mix.fadeOut);
  const [peaks,setPeaks]=useState<number[]|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[mode,setMode]=useState<'seek'|'start'|'end'>('seek'),[position,setPosition]=useState(0);
  const audio=useRef<HTMLAudioElement>(null),task=useRef<AbortController|null>(null);
  useEffect(()=>()=>{task.current?.abort();onWaveformWork?.('');},[onWaveformWork]);
  async function loadWave(){
    if(task.current)return;
    const controller=new AbortController();task.current=controller;setLoading(true);setError('');onWaveformWork?.('Decoding recording waveform');
    let ctx:AudioContext|undefined;
    try{
      const bytes=await readBoundedAudio(src,controller.signal);
      if(controller.signal.aborted)return;
      // Waveforms are a compact visual summary, not a playback substitute. Decode at a low sample rate to limit memory.
      ctx=new AudioContext({sampleRate:8000});const buffer=await ctx.decodeAudioData(bytes);
      if(controller.signal.aborted)return;
      const count=160,values=Array<number>(count).fill(0);
      for(let ch=0;ch<Math.min(buffer.numberOfChannels,2);ch++){
        const data=buffer.getChannelData(ch),samples=Math.min(data.length,Math.max(1,Math.ceil((duration??buffer.duration)*buffer.sampleRate)));
        for(let i=0;i<count;i++){
          const a=Math.floor(i*samples/count),b=Math.max(a+1,Math.floor((i+1)*samples/count));
          const stride=Math.max(1,Math.floor((b-a)/512));
          for(let j=a;j<Math.min(b,data.length);j+=stride)values[i]=Math.max(values[i]??0,Math.abs(data[j]??0));
        }
      }
      setPeaks(values);
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Waveform unavailable.');}
    finally{if(ctx)await ctx.close().catch(()=>{});task.current=null;if(!controller.signal.aborted){setLoading(false);onWaveformWork?.('');}}
  }
  const length=duration??0,stop=end??length,span=stop-start;
  const valid=length>0&&start>=0&&stop<=length&&span>=Math.min(.05,length)&&fadeIn>=0&&fadeOut>=0&&fadeIn+fadeOut<=span+1e-8&&gain>=(speech ? .05 : 0)&&gain<=1;
  const pick=(seconds:number)=>{
    const at=Math.max(0,Math.min(length,seconds));
    if(mode==='start'&&!speech)setStart(Math.min(at,Math.max(0,stop-.05)));
    else if(mode==='end'&&!speech)setEnd(Math.max(Math.min(length,start+.05),at));
    else if(audio.current){audio.current.currentTime=at;setPosition(at);}
  };
  return <div className="v2-cue-mix">
    <audio ref={audio} controls preload="none" src={src} aria-label={title+' current recording'} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)}/>
    <small className="muted">Source recording · use scene playback to hear the final mix.</small>
    <details className="soft-details"><summary>Waveform, volume, source trim &amp; fades</summary>
      {!peaks&&<button type="button" disabled={loading||disabled||!length} onClick={()=>void loadWave()}>Load recording waveform</button>}
      {loading&&<Progress label="Decoding recording waveform"/>}{error&&<p role="alert" className="error">{error}</p>}
      {peaks&&<div className="v2-waveform-editor">
        <svg viewBox="0 0 320 64" role="img" aria-label={title+' sampled audio waveform'} preserveAspectRatio="none"
          onPointerDown={e=>{if(disabled)return;e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();pick((e.clientX-r.left)/r.width*length);}}
          onPointerMove={e=>{if(disabled||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect();pick((e.clientX-r.left)/r.width*length);}}
          style={{touchAction:disabled?'auto':'none',cursor:disabled?'default':'crosshair'}}>
          <rect width="320" height="64" fill="var(--control)"/>
          <rect x={320*start/length} width={320*Math.max(0,span)/length} height="64" fill="var(--accent)" opacity=".18"/>
          {peaks.map((v,i)=><line key={i} x1={2*i+1} x2={2*i+1} y1={32-v*29} y2={32+v*29} stroke="currentColor" strokeWidth="1.2"/>)}
          {fadeIn>0&&<path d={'M '+320*start/length+' 64 L '+320*(start+fadeIn)/length+' 0'} stroke="var(--accent)" fill="none"/>}
          {fadeOut>0&&<path d={'M '+320*(stop-fadeOut)/length+' 0 L '+320*stop/length+' 64'} stroke="var(--accent)" fill="none"/>}
          <line x1={320*Math.min(position,length)/length} x2={320*Math.min(position,length)/length} y1="0" y2="64" stroke="var(--accent)" strokeWidth="2"/>
        </svg>
        <small>Click or drag the waveform using the selected action, or use the keyboard-accessible range below.</small>
        <label>Waveform action<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)} disabled={disabled}><option value="seek">Seek source</option>{!speech&&<><option value="start">Set trim start</option><option value="end">Set trim end</option></>}</select></label>
        <label>Source position (seconds)<input type="range" min={0} max={length} step={.01} value={Math.min(length,mode==='start'?start:mode==='end'?stop:position)} disabled={disabled} onChange={e=>pick(Number(e.target.value))}/></label>
        <small>{start.toFixed(2)}–{stop.toFixed(2)}s selected · {Math.max(0,span).toFixed(2)}s plays</small>
      </div>}
      <form className="form" onSubmit={e=>{e.preventDefault();if(valid)onSave({gain,trimStart:start,trimEnd:end,fadeIn,fadeOut});}}>
        <label>Cue volume (% of automatic mix)<input aria-label={title+' cue volume'} type="number" min={speech?5:0} max={100} step={1} value={Math.round(gain*100)} required disabled={disabled} onChange={e=>setGain(Number(e.target.value)/100)}/></label>
        {!speech&&<><div className="direction-grid">
          <label>Source trim start (s)<input type="number" step="any" min={0} max={length} value={start} disabled={disabled} onChange={e=>setStart(Number(e.target.value))}/></label>
          <label>Source trim end (s)<input type="number" step="any" min={0} max={length} value={end??''} placeholder="Full recording" disabled={disabled} onChange={e=>setEnd(e.target.value===''?null:Number(e.target.value))}/></label>
          <label>Fade in (s)<input type="number" min={0} max={length} step="any" value={fadeIn} disabled={disabled} onChange={e=>setFadeIn(Number(e.target.value))}/></label>
          <label>Fade out (s)<input type="number" min={0} max={length} step="any" value={fadeOut} disabled={disabled} onChange={e=>setFadeOut(Number(e.target.value))}/></label>
        </div><button type="button" disabled={disabled} onClick={()=>setGain(gain===0?1:0)}>{gain===0?'Unmute cue':'Mute cue'}</button></>}
        <small className="muted">{speech?'Speech trim, mute and fades are disabled to protect approved words.':'The original recording is retained. Fades fit inside the source trim; preview and export use the saved settings.'}</small>
        {!valid&&<p role="status">Choose a valid volume and source window. Fade durations must fit inside the selected range.</p>}
        <div className="inline"><button type="submit" disabled={disabled||!valid}>Save cue mix</button><button type="button" disabled={disabled} onClick={onReset}>Reset</button></div>
      </form>
    </details>
  </div>;
}

type CameraAdjustment={pan:number;tilt:number;zoom:number;shake:number;easing:'smooth'|'linear'|'ease-in'|'ease-out'|'ease-in-out'};
export function CameraControls({current,suggested,disabled}:{current?:CameraAdjustment;suggested?:{pan:number;tilt:number;zoom:number;shake:number;easing?:CameraAdjustment['easing']};disabled:boolean}){
  const [manual,setManual]=useState(!!current);
  const source=current??suggested;
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(v*1000)/10));
  return <fieldset className="v2-camera-controls"><legend>Camera execution</legend>
    <label><input type="checkbox" name="manualCamera" checked={manual} disabled={disabled} onChange={e=>setManual(e.target.checked)}/> Override automatic camera movement</label>
    {manual&&<div className="direction-grid">
      <label>Pan (% width)<input name="pan" type="number" min={-18} max={18} step="any" required disabled={disabled} defaultValue={clamp(source?.pan??0,-18,18)}/></label>
      <label>Tilt (% height)<input name="tilt" type="number" min={-13} max={13} step="any" required disabled={disabled} defaultValue={clamp(source?.tilt??0,-13,13)}/></label>
      <label>Zoom (% change)<input name="zoom" type="number" min={-16} max={24} step="any" required disabled={disabled} defaultValue={clamp(source?.zoom??0,-16,24)}/></label>
      <label>Shake (% width)<input name="shake" type="number" min={0} max={1} step="any" required disabled={disabled} defaultValue={clamp(source?.shake??0,0,1)}/></label>
      <label>Camera easing<select name="easing" defaultValue={source?.easing??'smooth'} disabled={disabled}><option value="smooth">Smooth (default)</option><option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option><option value="ease-in-out">Ease in and out</option></select></label>
    </div>}
    <small className="muted">{manual?'Manual pan, tilt, zoom and shake replace the automatic amounts; focus remains authored.':'Camera movement follows the approved shot direction and motion intensity.'} These controls do not generate new artwork or create subject movement. Prepare a fresh preview after saving.</small>
  </fieldset>;
}
