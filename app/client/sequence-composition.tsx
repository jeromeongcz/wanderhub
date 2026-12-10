import {useEffect,useState} from 'react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {masterSegments} from '../shared/master-timeline.ts';

type Edit={id:string;start:number;end:number;hidden:string[];audio:Record<string,number>;transition?:'Dip to black'};
type Shot={id:string;title:string;seconds:number;layers:{id:string;kind:string;start:number;end:number}[];audio:{id:string;kind:string;start:number;end:number}[]};
type AudioView={seconds:number;cues:{kind:string;start:number;duration:number}[];sceneCues:{slot:string;start:number;duration:number}[];music:{start:number;duration:number;volume:number}[];hasMusic:boolean;speech:{start:number;end:number}[]};
type Timeline={version:number;stale:boolean;pending?:string[];edits:Edit[]|null;shots:Shot[];audio?:AudioView};
const defaults=(shots:Shot[]):Edit[]=>shots.map(q=>({id:q.id,start:0,end:q.seconds,hidden:[],audio:{}}));

// Audio lanes of the master video (read-only): narration, dialogue, sound effects, scene sound and background music.
function AudioLanes({view}:{view:AudioView}){
  if(!view.seconds)return null;
  const share=(start:number,duration:number)=>({left:`${100*start/view.seconds}%`,width:`${Math.max(0.4,100*duration/view.seconds)}%`});
  const lanes:{label:string;items:{key:string;start:number;duration:number;opacity:number}[]}[]=[
    {label:'Narration',items:view.cues.filter(c=>c.kind==='narration').map((c,i)=>({key:'n'+i,start:c.start,duration:c.duration,opacity:1}))},
    {label:'Dialogue',items:view.cues.filter(c=>c.kind==='dialogue').map((c,i)=>({key:'d'+i,start:c.start,duration:c.duration,opacity:1}))},
    {label:'Sound effects',items:view.cues.filter(c=>c.kind==='sound').map((c,i)=>({key:'s'+i,start:c.start,duration:c.duration,opacity:1}))},
    {label:'Scene sound',items:view.sceneCues.map((c,i)=>({key:'c'+i,start:c.start,duration:c.duration,opacity:1}))},
    {label:'Background music',items:view.music.map((m,i)=>({key:'m'+i,start:m.start,duration:m.duration,opacity:Math.max(.2,m.volume*4)}))},
  ];
  return <div className="audio-lanes" role="group" aria-label={`Audio timeline, ${view.seconds.toFixed(2)} seconds`}>
    {lanes.map(lane=><div className="audio-lane" key={lane.label}>
      <small>{lane.label}{lane.label==='Background music'&&!view.hasMusic?' (none)':''}</small>
      <div className="audio-lane-track">{lane.items.map(item=><span key={item.key} style={{...share(item.start,item.duration),opacity:item.opacity}}/>)}</div>
    </div>)}
  </div>;
}

export function SequenceComposition({base,fps,disabled,onSaved,onDirty}:{base:string;fps:24|30;disabled:boolean;onSaved:()=>void;onDirty:(dirty:boolean)=>void}){
  const [loaded,setLoaded]=useState<Timeline|null>(null),[rows,setRows]=useState<Edit[]>([]),[undo,setUndo]=useState<Edit[][]>([]),[redo,setRedo]=useState<Edit[][]>([]);
  const [work,setWork]=useState('Loading composition'),[error,setError]=useState(''),[message,setMessage]=useState(''),[drag,setDrag]=useState<string|null>(null);
  const path=base+'/composition';
  useEffect(()=>{
    let live=true;
    request<Timeline>(path+'?fps='+fps).then(x=>{if(!live)return;setLoaded(x);setRows(x.edits??defaults(x.shots));}).catch(e=>{if(live)setError(e.message);})
      .finally(()=>{if(live)setWork('');});
    return ()=>{live=false;};
  },[path,fps]);
  const dirty=!!loaded&&JSON.stringify(rows)!==JSON.stringify(loaded.edits??defaults(loaded.shots));
  useEffect(()=>{onDirty(dirty);},[dirty,onDirty]);
  function edit(next:Edit[]){setUndo(v=>[...v.slice(-29),rows]);setRedo([]);setRows(next);setMessage('');}
  function update(id:string,patch:Partial<Edit>){edit(rows.map(r=>r.id===id?{...r,...patch}:r));}
  function move(from:number,to:number){if(from<0||to<0||to>=rows.length||from===to)return;const next=[...rows];next.splice(to,0,next.splice(from,1)[0]!);edit(next);}
  async function save(reset=false){
    if(!loaded)return;
    setWork(reset?'Resetting composition':'Saving composition');setError('');setMessage('');
    try{
      await request(path,{version:loaded.version,edits:reset?null:rows,fps});
      const updated=await request<Timeline>(path+'?fps='+fps);setLoaded(updated);setRows(updated.edits??defaults(updated.shots));
      setMessage(reset?'Automatic composition restored.':'Timeline saved. Preview and approve this cut before export.');
      onSaved();
    }catch(e){setError((e as Error).message);}finally{setWork('');}
  }
  const busy=disabled||!!work;
  return <details className="soft-details"><summary>Multitrack timeline</summary>
    {loaded&&<div className="form">
      <p>Edits affect the full video only. Your source shots and individual scene exports stay unchanged.</p>
      {!!loaded.pending?.length&&<p role="status" className="warn-text">{loaded.pending.length} {loaded.pending.length===1?"shot has a revision":"shots have revisions"} waiting. The master keeps the approved version until you approve the composition again.</p>}
      {loaded.stale&&<p role="alert" className="warn-text">Source shots changed. Reset to the automatic timeline or review compatible edits and save again.</p>}
      <div className="inline">
        <button type="button" disabled={busy||!undo.length} onClick={()=>{setRedo(v=>[rows,...v]);setRows(undo.at(-1)!);setUndo(v=>v.slice(0,-1));}}>Undo</button>
        <button type="button" disabled={busy||!redo.length} onClick={()=>{setUndo(v=>[...v,rows]);setRows(redo[0]!);setRedo(v=>v.slice(1));}}>Redo</button>
        <button type="button" disabled={busy||!dirty&&!loaded.stale} onClick={()=>void save()}>Save timeline</button>
        <button type="button" disabled={busy||!dirty&&!loaded.edits} onClick={()=>void save(true)}>Reset to automatic composition</button>
        <small role="status">{message||(dirty?'Unsaved edits':Math.max(0,rows.reduce((n,r)=>n+r.end-r.start,0)).toFixed(2)+'s total')}</small>
      </div>
      {(()=>{const {segments,total}=masterSegments(rows,loaded.shots);return <div className="master-timeline" role="group" aria-label={`Master timeline, ${total.toFixed(2)} seconds`}>
        <div className="master-strip">{segments.map(s=><span key={s.id} className="master-segment" data-shot={s.id} title={`${s.title} · ${s.seconds.toFixed(2)} s`} style={{left:s.leftPct+'%',width:s.widthPct+'%'}}>{s.title}</span>)}</div>
        <small>0 s · {total.toFixed(2)} s</small>
      </div>;})()}
      {loaded.audio&&<AudioLanes view={loaded.audio}/>}
      <ol className="form" aria-label="Shot timeline">{rows.map((row,i)=>{
        const q=loaded.shots.find(x=>x.id===row.id);if(!q)return <li key={row.id}>A removed shot is in this timeline. Reset to automatic composition.</li>;
        const tracks=[...new Map(q.audio.map(t=>[t.id,t])).values()];
        const ribbon=(start:number,end:number)=><span aria-hidden="true" style={{display:'block',height:6,borderRadius:6,marginInlineStart:100*start/q.seconds+'%',width:100*(end-start)/q.seconds+'%',background:'currentColor',opacity:.5}}/>;
        return <li className="form" key={row.id} onDragOver={e=>{if(drag)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(!busy&&drag)move(rows.findIndex(r=>r.id===drag),i);setDrag(null);}}>
          <div className="inline"><button type="button" draggable={!busy} disabled={busy} title="Drag to reorder" aria-label={'Drag '+q.title} onDragStart={e=>{e.dataTransfer.setData('text/plain',q.id);setDrag(q.id);}} onDragEnd={()=>setDrag(null)}>↕</button>
            <strong>{q.title}</strong>
            <button type="button" disabled={busy||i===0} aria-label={'Move '+q.title+' earlier'} onClick={()=>move(i,i-1)}>Earlier</button>
            <button type="button" disabled={busy||i===rows.length-1} aria-label={'Move '+q.title+' later'} onClick={()=>move(i,i+1)}>Later</button>
          </div>
          <div className="direction-grid">
            <label>Trim start (seconds)<input type="number" aria-label={q.title+' trim start'} min={0} max={q.seconds} step={.01} value={row.start} disabled={busy} onChange={e=>update(q.id,{start:+e.target.value})}/></label>
            <label><input type="checkbox" aria-label={q.title+' dip to black'} checked={row.transition==='Dip to black'} disabled={busy} onChange={e=>update(q.id,{transition:e.target.checked?'Dip to black':undefined})}/> Dip to black at this shot’s start and end</label>
            <label>Trim end (seconds)<input type="number" aria-label={q.title+' trim end'} min={0} max={q.seconds} step={.01} value={row.end} disabled={busy} onChange={e=>update(q.id,{end:+e.target.value})}/></label>
          </div>
          <details><summary>Video and audio tracks</summary>
            {q.layers.map(l=><div key={l.id}>{ribbon(l.start,l.end)}<label><input type="checkbox" disabled={busy||l.kind==='background'} checked={!row.hidden.includes(l.id)} onChange={e=>update(q.id,{hidden:e.target.checked?row.hidden.filter(id=>id!==l.id):[...row.hidden,l.id]})}/> {l.kind} · {l.id}</label></div>)}
            {tracks.map(a=><div key={a.id}>{ribbon(a.start,a.end)}<label>{a.kind} volume ({Math.round((row.audio[a.id]??1)*100)}%) <input type="range" aria-label={q.title+' '+a.id+' volume'} min={0} max={1} step={.01} value={row.audio[a.id]??1} disabled={busy} onChange={e=>update(q.id,{audio:{...row.audio,[a.id]:+e.target.value}})}/></label></div>)}
          </details>
        </li>;
      })}</ol>
    </div>}
    {work&&<Progress label={work}/>}
    {error&&<p role="alert" className="error">{error}</p>}
  </details>;
}
