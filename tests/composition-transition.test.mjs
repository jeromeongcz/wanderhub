import assert from 'node:assert/strict';
import test from 'node:test';
import {applyComposition,normalizeComposition} from '../app/server/sequence/composition.mjs';

// CR-017: a per-shot dip to black on the master timeline. It is additive: it adds to a planned transition, never removes one.
const shots=[
  {id:'a',title:'Arrival',seconds:4,layers:[{id:'bg',kind:'background',start:0,end:4}],audio:[],cues:[]},
  {id:'b',title:'Door',seconds:3,layers:[{id:'bg2',kind:'background',start:0,end:3}],audio:[],cues:[]},
];
const plain=(id,seconds)=>({id,start:0,end:seconds,hidden:[],audio:{}});

test('a dip to black is accepted and stored on that shot only',()=>{
  const out=normalizeComposition(shots,[{...plain('a',4),transition:'Dip to black'},plain('b',3)]);
  assert.equal(out[0].transition,'Dip to black');
  assert.equal('transition' in out[1],false);
});

test('an unknown transition is refused',()=>{
  assert.throws(()=>normalizeComposition(shots,[{...plain('a',4),transition:'Wipe'},plain('b',3)]),/valid transition for Arrival/);
});

test('with no changes the composition stays unedited',()=>{
  assert.equal(normalizeComposition(shots,[plain('a',4),plain('b',3)]),null);
});

test('a dip alone is an edit, so it is saved',()=>{
  assert.notEqual(normalizeComposition(shots,[{...plain('a',4),transition:'Dip to black'},plain('b',3)]),null);
});

test('applying a dip sets it on the shot, and an edit without one keeps the planned transition',()=>{
  const planned=[{...shots[0],transition:'Dip to black'},shots[1]];
  const kept=applyComposition(planned,[plain('a',4),plain('b',3)]);
  assert.equal(kept[0].transition,'Dip to black','the plan’s dip is not removed');
  const added=applyComposition(shots,[{...plain('a',4),transition:'Dip to black'},plain('b',3)]);
  assert.equal(added[0].transition,'Dip to black');
  assert.equal(added[1].transition,undefined);
});
