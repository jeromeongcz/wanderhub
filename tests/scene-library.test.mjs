import assert from 'node:assert/strict';
import test from 'node:test';
import {sceneLibrary} from '../app/shared/scene-library.ts';

test('the library lists approved scenes in plan order, with their length and total',()=>{
  const lib=sceneLibrary([
    {id:'a',title:'Arrival',planned:true,approved:true,seconds:4},
    {id:'b',title:'Lantern',planned:true,approved:false,seconds:3},
    {id:'c',title:'Door',planned:true,approved:true,seconds:5},
  ]);
  assert.deepEqual(lib.approved.map(s=>[s.position,s.title]),[[1,'Arrival'],[3,'Door']]);
  assert.deepEqual(lib.pending.map(s=>s.title),['Lantern']);
  assert.equal(lib.totalSeconds,9);
});

test('a scene that is not planned or not approved is not in the library',()=>{
  const lib=sceneLibrary([{id:'a',title:'Empty',planned:false},{id:'b',title:'Planned',planned:true,approved:false,seconds:2}]);
  assert.equal(lib.approved.length,0);
  assert.equal(lib.pending.length,2);
  assert.equal(lib.totalSeconds,0);
});

test('a scene without a length still counts as approved and adds no time',()=>{
  const lib=sceneLibrary([{id:'a',title:'Untimed',planned:true,approved:true}]);
  assert.equal(lib.approved.length,1);
  assert.equal(lib.totalSeconds,0);
});
