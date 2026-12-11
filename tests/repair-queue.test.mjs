// A repair queue keeps every shot's proposal in one list. Each finished shot adds its own changes and nothing is applied.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mergeRepairQueue} from '../app/server/creative/scoped-repair.mjs';

const seq=(id,description)=>({id,name:id,kind:'background',fullFrame:true,method:'frames',poses:['0s - '+description],description});
const draftWith=(seqs)=>({scenes:[{production:{shots:seqs.map(([shotId,s])=>({id:shotId,title:shotId,seconds:4,sequences:[s],motionIntents:[]}))}}]});

test('a second shot adds its change to the first shot\'s list, keeping both for separate approval',()=>{
  const base=draftWith([['shotA',seq('seqA','A before')],['shotB',seq('seqB','B before')]]);
  const first={draft:draftWith([['shotA',seq('seqA','A after')],['shotB',seq('seqB','B before')]]),changes:[{sequenceId:'seqA',title:'A'}],skipped:[],results:[{sequenceId:'seqA',usable:true}],context:'c'};
  const prior={queue:true,draft:base,changes:[],skipped:[],results:[],context:'c'};
  const afterFirst=mergeRepairQueue(prior,first);
  assert.deepEqual(afterFirst.changes.map(c=>c.sequenceId),['seqA']);
  const second={draft:draftWith([['shotA',seq('seqA','A before')],['shotB',seq('seqB','B after')]]),changes:[{sequenceId:'seqB',title:'B'}],skipped:[{sequenceId:'seqX',reason:'skipped'}],results:[{sequenceId:'seqB',usable:true}],context:'c'};
  const both=mergeRepairQueue(afterFirst,second);
  assert.deepEqual(both.changes.map(c=>c.sequenceId),['seqA','seqB'],'both changes wait for approval');
  assert.equal(both.draft.scenes[0].production.shots[0].sequences[0].poses[0],'0s - A after','shot A keeps its change');
  assert.equal(both.draft.scenes[0].production.shots[1].sequences[0].poses[0],'0s - B after','shot B carries its change');
  assert.equal(both.queue,true);
  assert.equal(both.results.length,2);assert.equal(both.skipped.length,1);
});
