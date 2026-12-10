// Intro and outro titles are one setting per project, shared by the export form and the Video Production preview, so the
// preview runs the cards on the same clock as the export. Stored in this browser only.
import {emptyTitle} from '../shared/export-look.ts';
import type {TitleCard} from '../shared/export-look.ts';

export type Titles={intro:TitleCard;outro:TitleCard};

const key=(projectId:string)=>'wanderer.titles.'+projectId;

function sane(value:unknown):TitleCard{
  const x=value as Partial<TitleCard>|null|undefined;
  return {text:typeof x?.text==='string'?x.text.slice(0,120):'',seconds:typeof x?.seconds==='number'&&x.seconds>=1&&x.seconds<=6?x.seconds:emptyTitle.seconds};
}

export function readTitles(projectId:string):Titles{
  try{
    const saved=JSON.parse(localStorage.getItem(key(projectId))||'null') as Partial<Titles>|null;
    if(saved&&typeof saved==='object')return {intro:sane(saved.intro),outro:sane(saved.outro)};
  }catch{ /* storage unavailable or damaged: no titles */ }
  return {intro:emptyTitle,outro:emptyTitle};
}

export function writeTitles(projectId:string,titles:Titles){
  try{localStorage.setItem(key(projectId),JSON.stringify(titles));}catch{ /* storage unavailable: the titles are not remembered */ }
}
