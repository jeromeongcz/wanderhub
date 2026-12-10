import assert from 'node:assert/strict';
import test from 'node:test';
import {indexOfSceneKey,resolveSceneIndex,sceneKey} from '../app/shared/scene-selection.ts';

const planned=(id,title)=>({title,production:{id}});
const unplanned=title=>({title,production:null});

test('a planned scene is identified by its plan id, and an unplanned scene by its title',()=>{
  assert.equal(sceneKey(planned('p1','Forest')),'plan:p1');
  assert.equal(sceneKey(unplanned('Dawn')),'title:Dawn');
});

test('the remembered scene follows its identity when scenes are reordered',()=>{
  const before=[planned('a','A'),planned('b','B'),planned('c','C')];
  const key=sceneKey(before[2]);
  const after=[planned('c','C'),planned('a','A'),planned('b','B')];
  assert.equal(resolveSceneIndex(after,key),0);
  assert.equal(after[resolveSceneIndex(after,key)].title,'C');
});

test('a removed remembered scene falls back to the first scene, and is reported as not found',()=>{
  const scenes=[planned('a','A'),planned('b','B')];
  assert.equal(indexOfSceneKey(scenes,'plan:gone'),-1);
  assert.equal(resolveSceneIndex(scenes,'plan:gone'),0);
});

test('nothing remembered shows the first scene, and an empty plan shows index 0',()=>{
  assert.equal(resolveSceneIndex([planned('a','A'),planned('b','B')],''),0);
  assert.equal(resolveSceneIndex([],'plan:a'),0);
});
