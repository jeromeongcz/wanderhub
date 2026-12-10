import assert from 'node:assert/strict';
import test from 'node:test';
import {countsByScene,scopedIssues} from '../app/shared/scene-banner.ts';
import {runLifecycle} from '../app/client/action-lifecycle.ts';

test('the banner shows the selected scene and genuine global blockers, not other scenes',()=>{
  const issues=[{sceneId:'a',text:'A'},{sceneId:'b',text:'B'},{text:'Global'}];
  assert.deepEqual(scopedIssues(issues,'a').map(x=>x.text),['A','Global']);
  assert.deepEqual(scopedIssues(issues,'').map(x=>x.text),['Global']);
});

test('the project-wide summary counts issues per scene, with global issues under an empty key',()=>{
  const counts=countsByScene([{sceneId:'a'},{sceneId:'a'},{sceneId:'b'},{}]);
  assert.equal(counts.get('a'),2);assert.equal(counts.get('b'),1);assert.equal(counts.get(''),1);
});

test('a lifecycle shows busy before the work, records a failure, and always ends',async()=>{
  const log=[];
  await runLifecycle({begin:()=>log.push('begin'),fail:m=>log.push('fail:'+m),end:()=>log.push('end')},async()=>{log.push('work');},'fallback');
  assert.deepEqual(log,['begin','work','end']);
  log.length=0;
  await runLifecycle({begin:()=>log.push('begin'),fail:m=>log.push('fail:'+m),end:()=>log.push('end')},async()=>{throw new Error('Provider down.');},'fallback');
  assert.deepEqual(log,['begin','fail:Provider down.','end']);
  log.length=0;
  await runLifecycle({begin:()=>log.push('begin'),fail:m=>log.push('fail:'+m),end:()=>log.push('end')},async()=>{throw 'not an error';},'The action did not finish.');
  assert.deepEqual(log,['begin','fail:The action did not finish.','end']);
});
