// CR-017: the graphical master timeline. Each shot takes a share of the strip equal to its trimmed length, in timeline order.
// Pure, so the arithmetic can be tested without the browser.
export type TimelineRow={id:string;start:number;end:number};
export type TimelineShot={id:string;title:string;seconds:number};
export type TimelineSegment={id:string;title:string;seconds:number;leftPct:number;widthPct:number};

export function masterSegments(rows:TimelineRow[],shots:TimelineShot[]):{segments:TimelineSegment[];total:number}{
  const byId=new Map(shots.map(s=>[s.id,s]));
  const kept=rows.flatMap(r=>{const shot=byId.get(r.id);const length=Math.max(0,r.end-r.start);return shot&&length>0?[{id:r.id,title:shot.title,seconds:length}]:[];});
  const total=kept.reduce((n,s)=>n+s.seconds,0);
  let at=0;
  const segments=kept.map(s=>{const leftPct=total?100*at/total:0,widthPct=total?100*s.seconds/total:0;at+=s.seconds;return {...s,leftPct,widthPct};});
  return {segments,total};
}
