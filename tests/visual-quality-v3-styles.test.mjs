// V3 Phase 8: every rendering style produces usable reference prompts within the compact budget. Text only; no picture is judged.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';

test('all 18 rendering styles compile character, background and object reference prompts within the word budget',()=>{
  assert.equal(renderingStyles.length,18);
  const fields={'Ethnicity and race':'Southeast Asian','Age':'early 30s','Facial characteristics':'square jaw, deep-set brown eyes','Physical appearance':'tall, lean build','Hair':'short black hair','Clothing':'a grey canvas jacket'};
  for(const style of renderingStyles){
    const character=compileReferencePrompt({kind:'character',name:'Mateo',description:'A lighthouse keeper.',fields,style});
    const face=compileReferencePrompt({kind:'character',name:'Mateo',description:'A lighthouse keeper.',fields,style,face:true});
    const background=compileReferencePrompt({kind:'background',name:'Old town',description:'A quiet street at dusk.',fields:{},style});
    const object=compileReferencePrompt({kind:'object',name:'Brass lamp',description:'A brass lamp.',fields:{Materials:'brass'},style});
    for(const [label,built] of [['character',character],['face',face],['background',background],['object',object]]){
      assert.ok(built.positive.trim().length>0,style+' '+label+' has a positive prompt');
      assert.ok(built.positive.split(/\s+/).length<=160,style+' '+label+' stays compact: '+built.positive.split(/\s+/).length+' words');
      assert.ok(built.negative.trim().length>0,style+' '+label+' has a negative prompt');
    }
    assert.match(face.positive,/head and shoulders portrait/,style+' face reference is a portrait');
    assert.doesNotMatch(face.positive,/full body/,style+' face reference is not full body');
  }
});
