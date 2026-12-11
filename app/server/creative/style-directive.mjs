// The selected rendering technique, stated at the start of every planning request. Wording only: no AI request is added,
// and nothing here is part of a saved plan's basis, so approvals are unaffected.
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {resolveRenderingStyle,renderingStyles} from '../../shared/rendering-styles.ts';

const start='Rendering technique chosen by the user (authoritative): ';

// A technique the user actually chose, or one named in art direction they approved. The built-in default is not a choice.
function chosen(config,approvedArtFields){
  if(!config)return null;
  const visual=migrateVisualConfig(config,approvedArtFields);
  if(visual.requiresStyleConfirmation)return null;
  const explicit=renderingStyles.includes(config.renderingStyle)||renderingStyles.includes(config.style)||config.style==='Realistic';
  return explicit||visual.renderingStyle!=='Illustrated'?visual:null;
}

export function styleDirective(config,approvedArtFields){
  const visual=chosen(config,approvedArtFields),style=visual&&resolveRenderingStyle(visual.renderingStyle);
  if(!style)return '';
  const theme=String(visual.visualTheme??'').replace(/\s+/g,' ').trim();
  return start+style.name+'. Use: '+style.positive+'. Avoid: '+style.negative+'. Write every visual direction for this technique and never name or imply another one, even if other art direction does. '+
    'Mood and atmosphere are separate from technique'+(theme?'; the visual theme is: '+theme:'')+'. This is visual direction only: it never changes narration or dialogue.\n';
}
export const withStyle=(prompt,config,approvedArtFields)=>styleDirective(config,approvedArtFields)+prompt;
/** The same request as worded before the directive, to recognise answers saved by an earlier release. */
export const withoutStyle=prompt=>prompt.startsWith(start)?prompt.slice(prompt.indexOf('\n')+1):prompt;

const techniques=[
  [/photo[- ]?realis\w*|photograph\w*|live[- ]action/i,['Photorealistic','Documentary']],
  [/\banime\b|\bmanga\b/i,['Anime']],
  [/\bcartoon\b/i,['2D Cartoon']],
  [/\b3d\b|\bcgi\b/i,['Realistic 3D','Stylized 3D']],
  [/\bwatercolou?r\b/i,['Watercolor']],
  [/\bpainterly\b|\boil paint\w*/i,['Painterly']],
  [/\bpixel art\b/i,['Pixel Art']],
  [/\bclaymation\b/i,['Claymation']],
  [/\bflat vector\b|\bvector art\b/i,['Flat Vector']],
  [/\bpaper cut[- ]?out\b/i,['Paper Cutout']],
  [/\bgraphic novel\b|\bcomic book\b/i,['Graphic Novel']],
  [/\bpencil (?:drawing|sketch)\b|\bink drawing\b/i,['Pencil & Ink']],
];
/** True when the wording asks for a technique other than the selected one. "No photographs" is not a request. */
export function namesOtherTechnique(value,selected){
  const text=String(value??'').replace(/\b(?:no|not|without|avoid(?:ing)?)\b[^,.;]*/gi,'');
  return techniques.some(([pattern,own])=>!own.includes(selected)&&pattern.test(text));
}
/** AI-proposed art direction may refine the technique, never replace it. */
export function alignArtFields(fields,config){
  const visual=chosen(config);
  if(!visual)return fields;
  const out={...fields};
  for(const key of ['Art style','Illustration technique','Shading technique','Texture preferences','Positive prompt'])
    if(key in out&&namesOtherTechnique(out[key],visual.renderingStyle)){
      if(key==='Art style')out[key]=visual.renderingStyle;else delete out[key];
    }
  return out;
}
