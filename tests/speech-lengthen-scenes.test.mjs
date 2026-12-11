// Regression: lengthening a script whose scenes have no shots must list each scene that grows, so the preview never reports
// "everything fits" while the video would become longer.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planLengthen} from '../app/server/creative/speech-rebalance.mjs';

const words=n=>Array.from({length:n},(_,i)=>'word'+i).join(' ');

test('scenes without shots that need more speech time are listed and the video grows to fit them',()=>{
  const draft={scenes:[
    {title:'Arrival at Dusk',seconds:5,narration:'',dialogue:[{line:words(24)}],production:{shots:[]}},
    {title:'No Children Here',seconds:5,narration:'',dialogue:[{line:words(29)}],production:{shots:[]}},
    {title:'Quiet',seconds:20,narration:'',dialogue:[{line:words(3)}],production:{shots:[]}},
  ]};
  const result=planLengthen(draft);
  assert.equal(result.changes.length,2,'both growing scenes are listed');
  assert.deepEqual(result.changes.map(c=>[c.title,c.from,c.to]),[['Arrival at Dusk',5,10],['No Children Here',5,12]]);
  assert.equal(result.duration,42);
  assert.equal(result.draft.scenes[2].seconds,20,'a scene that already fits keeps its length and is not listed');
});
