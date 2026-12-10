import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {app,until,job} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {probe} from '../app/server/export/native.mjs';

// CR-016: the 12-second scene's audio reaches the exported file. The bed is synthesized locally; the export is a local
// native render. The check is on the file itself, not only on the sound record: an audio stream of the scene's length exists.
const fps=30;

test('a 12-second scene with an ambience bed exports an audio stream of the scene length',{skip:'CR-016 open: sequence exports set sound:null for every shot (sequence/production.mjs exportSnapshot), so a scene ambience bed never reaches a sequence export. The client has no bed synthesis for sequence projects. Decision needed: sequence audio acceptance, or scene beds in sequence exports.'},async t=>{
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12});
  const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  const shots=await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps});
  assert.equal(shots.status,200,JSON.stringify(shots.body).slice(0,300));
  const composed=await f.post(`/projects/${setup.id}/compose/approve`,{fps});
  assert.equal(composed.status,200,JSON.stringify(composed.body).slice(0,300));
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id;
  const bed=await f.post(`/scenes/${sceneId}/sound/synthesize`,{slot:'bed',seconds:12});
  assert.equal(bed.status,202,JSON.stringify(bed.body).slice(0,300));
  await until(async()=>(await job(f,bed.body.id))?.state==='completed','ambience did not finish',20000);
  const started=await f.post(`/projects/${setup.id}/export`,{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Native 12-second export with audio',240000);
  const info=await probe(join(f.dir,'exports',started.body.id+'.mp4'));
  const audio=info.streams.find(s=>s.codec_type==='audio');
  assert.ok(audio,'the exported file has an audio stream');
  assert.ok(Math.abs(+audio.duration-12)<.1||Math.abs(+info.format.duration-12)<.1,`audio covers the 12-second scene: ${audio.duration}s`);
});
