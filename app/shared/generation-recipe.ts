/** What one image is made from, split into what the project protects and what a person may adjust. Built once, at dispatch,
 * from values the compilers already produced: no inference and no AI request. */
import {resolveRenderingStyle} from './rendering-styles.ts';

export const generationRecipeVersion=1;
type Fragment={label:string;value:string};
type Identity={id?:string|null;name:string;kind:string;revision?:string|null;appearance?:Record<string,string>;description?:string};
export type RecipeItem={correction?:string|null;renderingStyle:string;kind:string;fullFrame?:boolean;name?:string|null;requirementId?:string|null;identityRevision?:string|null;
  positive:string;negative:string;dispatchPositive?:string;dispatchNegative?:string;seed:number;steps:number;cfg:number;sampler:string;scheduler:string;width:number;height:number;
  checkpoint?:string;denoise?:number;reference?:{asset?:string;weight?:number;startAt?:number;endAt?:number;crop?:string}|null;source?:{asset?:string}|null;
  compiler?:{identity?:{description?:string;appearance?:Record<string,string>};resolvedSpecification?:{fragments?:Fragment[];visibleIdentities?:Identity[];subjectStates?:unknown[]}}|null};

/** Whether people appear, which decides how much of a style's wording applies. A shot whose subjects are unknown counts as having them. */
export function showsPeople(item:Pick<RecipeItem,'kind'|'fullFrame'|'compiler'>){
  const visible=item.compiler?.resolvedSpecification?.visibleIdentities;
  return item.kind==='character'||!!item.fullFrame&&(visible?visible.some(x=>x.kind==='character'):true);
}

export function buildRecipe(item:RecipeItem){
  const style=resolveRenderingStyle(item.renderingStyle,{people:showsPeople(item)});
  const spec=item.compiler?.resolvedSpecification,fragments=spec?.fragments??[];
  const values=(match:(label:string)=>boolean)=>fragments.filter(f=>match(f.label)).map(f=>f.value);
  const identity:Identity[]=item.requirementId
    ?[{id:item.requirementId,name:item.name??'',kind:item.kind,revision:item.identityRevision??null,...item.compiler?.identity}]
    :spec?.visibleIdentities??[];
  return {
    version:generationRecipeVersion,
    protected:{
      style:style?{name:style.name,registryVersion:style.registryVersion,positive:style.positivePhrases,negative:style.negativePhrases}:null,
      identity,subjectStates:spec?.subjectStates??[],referenceAsset:item.reference?.asset??null,sourceAsset:item.source?.asset??null,
      visualState:values(l=>l==='Current visual state')[0]??null,
      visibleSubjects:identity.map(x=>x.name),
      continuity:values(l=>/continuity/i.test(l)),
    },
    editable:{correction:item.correction??null,positive:item.positive,negative:item.negative,seed:item.seed,steps:item.steps,cfg:item.cfg,sampler:item.sampler,scheduler:item.scheduler,
      width:item.width,height:item.height,checkpoint:item.checkpoint??null,denoise:item.denoise??null,
      conditioning:item.reference?{weight:item.reference.weight??null,startAt:item.reference.startAt??null,endAt:item.reference.endAt??null,...(item.reference.crop?{crop:item.reference.crop}:{})}:null},
    dispatched:{positive:item.dispatchPositive??item.positive,negative:item.dispatchNegative??item.negative},
  };
}
export type GenerationRecipe=ReturnType<typeof buildRecipe>;
