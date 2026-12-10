import assert from 'node:assert/strict';
import test from 'node:test';
import {splitRepairBatches} from '../app/shared/repair-batches.ts';

test('a selection that fits stays in one request',()=>{
  assert.deepEqual(splitRepairBatches(['a','b'],{a:10000,b:10000},28000),[['a','b']]);
});

test('a selection that does not fit is split in order, each request within the limit',()=>{
  const sizes={a:9000,b:9000,c:9000,d:9000,e:9000,f:9000};
  const batches=splitRepairBatches(['a','b','c','d','e','f'],sizes,28000);
  assert.deepEqual(batches,[['a','b','c'],['d','e','f']]);
  for(const batch of batches)assert.ok(batch.reduce((n,id)=>n+sizes[id],0)<=28000);
});

test('a shot larger than the limit still gets its own request, and nothing is lost or repeated',()=>{
  const batches=splitRepairBatches(['big','a'],{big:40000,a:1000},28000);
  assert.deepEqual(batches,[['big'],['a']]);
  assert.deepEqual(splitRepairBatches([],{},28000),[]);
});
