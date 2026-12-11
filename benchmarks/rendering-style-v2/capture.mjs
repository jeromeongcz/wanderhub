// Writes baseline.json: the compiled prompts and checkpoint routing for all 18 styles. Run: node benchmarks/rendering-style-v2/capture.mjs
import {writeFile} from 'node:fs/promises';
import {styles,compileFor} from './compile.mjs';

const wordsBefore=(text,needle)=>{const at=text.indexOf(needle);return at<0?null:text.slice(0,at).split(/\s+/).filter(Boolean).length;};
const rows=styles.map(style=>{
  const c=compileFor(style),pick=p=>({positive:p.positive,negative:p.negative});
  return {style,checkpoint:c.model,reference:Object.fromEntries(Object.entries(c.reference).map(([k,v])=>[k,pick(v)])),keyframe:pick(c.keyframe),
    fullFrame:{dispatched:c.fullFrame.dispatched,negative:c.fullFrame.negative,strategy:c.fullFrame.strategy,wordsBeforeStyle:wordsBefore(c.fullFrame.dispatched,'Rendering style:')}};
});
await writeFile(new URL('./baseline.json',import.meta.url),JSON.stringify(rows,null,1)+'\n');
console.log(rows.map(r=>`${r.style}\t${r.checkpoint}\twords before style: ${r.fullFrame.wordsBeforeStyle}`).join('\n'));
