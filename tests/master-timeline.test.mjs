import assert from 'node:assert/strict';
import test from 'node:test';
import {masterSegments} from '../app/shared/master-timeline.ts';

const shots=[{id:'a',title:'Forest',seconds:4},{id:'b',title:'Traveler',seconds:3},{id:'c',title:'Lantern',seconds:3}];

test('the master strip gives each shot its trimmed share in timeline order',()=>{
  const {segments,total}=masterSegments([{id:'b',start:0,end:3},{id:'a',start:1,end:4},{id:'c',start:0,end:2}],shots);
  assert.equal(total,8);
  assert.deepEqual(segments.map(s=>s.title),['Traveler','Forest','Lantern']);
  assert.deepEqual(segments.map(s=>+s.leftPct.toFixed(4)),[0,37.5,75]);
  assert.deepEqual(segments.map(s=>+s.widthPct.toFixed(4)),[37.5,37.5,25]);
  assert.ok(Math.abs(segments.reduce((n,s)=>n+s.widthPct,0)-100)<1e-9,'the shares add up to the whole strip');
});

test('a trimmed-to-nothing shot and an unknown shot take no space',()=>{
  const {segments,total}=masterSegments([{id:'a',start:2,end:2},{id:'x',start:0,end:5},{id:'c',start:0,end:3}],shots);
  assert.equal(total,3);
  assert.deepEqual(segments.map(s=>s.id),['c']);
  assert.equal(segments[0].widthPct,100);
});

test('an empty timeline has no segments',()=>{
  assert.deepEqual(masterSegments([],shots),{segments:[],total:0});
});
