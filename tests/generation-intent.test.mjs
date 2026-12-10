import assert from 'node:assert/strict';
import test from 'node:test';
import {generationTargets} from '../app/server/sequence/production.mjs';

// CR-005: four eligible keyframes, two with artwork and two missing.
const frames=[{id:'k1',fingerprint:'k1',hasArtwork:true},{id:'k2',fingerprint:'k2',hasArtwork:true},{id:'k3',fingerprint:'k3',hasArtwork:false},{id:'k4',fingerprint:'k4',hasArtwork:false}];
const lifecycle=x=>({hasArtwork:x.hasArtwork,needsGeneration:!x.hasArtwork});
const ids=list=>list.map(x=>x.id);

test('Generate All covers all four keyframes, Generate Missing the two missing ones, Generate Another one, and regenerate the two with artwork',()=>{
  assert.deepEqual(ids(generationTargets({selectable:frames,intent:'all',lifecycle})),['k1','k2','k3','k4']);
  assert.deepEqual(ids(generationTargets({selectable:frames,intent:'missing',lifecycle})),['k3','k4']);
  assert.deepEqual(ids(generationTargets({selectable:[frames[1]],intent:'another',frame:1,lifecycle})),['k2']);
  assert.deepEqual(ids(generationTargets({selectable:frames,intent:'regenerate',lifecycle})),['k1','k2']);
});

test('corrections narrow every intent to the named pictures',()=>{
  const corrections={k2:{positive:'x'},k4:{positive:'y'}};
  assert.deepEqual(ids(generationTargets({selectable:frames,intent:'all',corrections,lifecycle})),['k2','k4']);
});

test('an inspection covers the whole selection and never filters by artwork',()=>{
  assert.equal(generationTargets({selectable:frames,intent:'missing',inspectOnly:true,lifecycle}).length,4);
});
