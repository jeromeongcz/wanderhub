import type {GenerationRecipe} from '../shared/generation-recipe.ts';

const text=(value:unknown)=>Array.isArray(value)?value.join(', '):String(value??'');
/** What one picture will be made from, before generating: protected settings, your own text and exactly what is sent. */
export function RecipeDetails({recipe,method}:{recipe?:GenerationRecipe;method?:string}){
  if(!recipe)return null;
  const {protected:kept,editable,dispatched}=recipe;
  return <details className="recipe-details"><summary>Full recipe and exact prompt</summary>
    <strong>Protected by the project</strong>
    <p>Style: {kept.style?kept.style.name+' (definitions v'+kept.style.registryVersion+')':'Not chosen'}</p>
    {kept.style&&<><p>Always included: {text(kept.style.positive)}</p><p>Always excluded: {text(kept.style.negative)}</p></>}
    {!!kept.identity.length&&<p>Identity: {kept.identity.map(x=>x.name+' ('+x.kind+')').join(', ')}</p>}
    {kept.visualState&&<p>Current state: {kept.visualState}</p>}
    {!!kept.continuity.length&&<p>Continuity: {text(kept.continuity)}</p>}
    {kept.referenceAsset&&<p>Identity reference picture: {kept.referenceAsset}</p>}
    {kept.sourceAsset&&<p>Source picture: {kept.sourceAsset}</p>}
    <strong>Yours to change</strong>
    {editable.correction&&<p>Requested correction: {editable.correction}</p>}
    <p>{[editable.checkpoint,method,'seed '+editable.seed,editable.width+'×'+editable.height,editable.steps+' steps','CFG '+editable.cfg,editable.sampler+' / '+editable.scheduler,editable.denoise===null?'':'denoise '+editable.denoise].filter(Boolean).join(' · ')}</p>
    <strong>Exact positive prompt sent</strong><p>{dispatched.positive}</p>
    <strong>Exact negative prompt sent</strong><p>{dispatched.negative||'None'}</p>
  </details>;
}
