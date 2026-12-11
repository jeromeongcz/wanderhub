/** The two explicit ways to go on when settings saved with an earlier picture cannot be used with the current style.
 * Pure: it states what each choice would change, and changes nothing by itself. */
export type Recorded={positive?:string;negative?:string;seed?:number;model?:string;width?:number;height?:number;steps?:number;cfg?:number;sampler?:string;scheduler?:string};
export type SettingChange={setting:string;from:string;to:string};
export type ReuseChoice={id:'current'|'compatible';title:string;overrides:Recorded;changes:SettingChange[]};

const settings=[['model','Image model'],['seed','Seed'],['width','Width'],['height','Height'],['steps','Steps'],['cfg','CFG'],['sampler','Sampler'],['scheduler','Scheduler']] as const;
function changes(previous:Recorded,next:Recorded,newSeed:boolean){
  return settings.flatMap(([key,label]):SettingChange[]=>{
    const from=previous[key],to=key==='seed'&&newSeed?'a new automatic seed':next[key];
    return from===undefined||String(from)===String(to)?[]:[{setting:label,from:String(from),to:String(to)}];
  });
}
export function reuseChoices(previous:Recorded,current:Recorded):ReuseChoice[]{
  const keep:Recorded={...previous,model:current.model};
  return [
    {id:'current',title:'Use current project style',overrides:{},
      changes:[...changes(previous,current,true),...previous.positive===undefined?[]:[{setting:'Prompt',from:'the earlier prompt',to:'the current recipe'}]]},
    {id:'compatible',title:'Reuse compatible settings',overrides:keep,changes:changes(previous,keep,false)},
  ];
}
