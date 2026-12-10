import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectProduction} from '../app/shared/creative-review.ts';
import {configDefault} from '../app/server/creative/schema.mjs';

// CR-020 decision, reviewed in batch 7: a shot with no background is a warning that offers a Repair action. It does not block
// creative plan approval. The shot's own approval and export stay blocked by the sequence readiness check.
test('a shot with no background is a warning with a background repair, not a blocking issue',()=>{
  const shot={id:'shot',title:'Shot 1',seconds:4,fields:{Background:'A forest clearing'},characterIds:[],objectIds:[],camera:'Static',
    dialogue:[],motions:[],assets:[],reuseIds:[],style:{},sequences:[],motionIntents:[]};
  const draft={title:'Clearing',logline:'A clearing',storyArc:'A walk into a clearing',characters:[],environments:[],props:[],
    artDirection:{fields:{Style:'illustrated'},referenceIds:[]},continuity:'',scenes:[{id:'scene',title:'Clearing',beat:'walk',shot:'wide',art:'forest',
      characters:[],environment:'',motion:'walk',transition:'cut',audio:'wind',narration:'Light through the trees.',dialogue:[],sourceIds:[],seconds:4,production:{id:'scene',shots:[shot]}}]};
  const config={...configDefault,duration:4,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const review=inspectProduction({draft,config,kind:'Folklore',concept:'A clearing',library:[]});
  const missing=review.issues.filter(issue=>issue.text.includes('Add a complete shot image or background sequence covering the entire shot'));
  assert.equal(missing.length,1,JSON.stringify(review.issues));
  assert.equal(missing[0].severity,'Warning');
  assert.equal(missing[0].repair,'background');
  assert.equal(missing[0].shotId,'shot');
  assert.equal(review.issues.some(issue=>issue.severity==='Blocking'&&issue.text.includes('background')),false,'creative plan approval is not blocked by it');
});
