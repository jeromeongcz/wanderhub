import assert from 'node:assert/strict';
import test from 'node:test';
import {validateTimeline,sourceAt,boundaries} from '../app/shared/source-timeline.ts';

// Phase 8 foundation: one timeline model for the source at each time, frame-aligned boundaries and review notes.
const timeline={seconds:8,fps:24,segments:[{candidateId:'clip-a',start:2,end:5,trimStart:1}]};

test('a valid timeline has no problems, and sources resolve by time',()=>{
  assert.deepEqual(validateTimeline(timeline),[]);
  assert.deepEqual(sourceAt(timeline,0),{kind:'native'});
  assert.deepEqual(sourceAt(timeline,1.99),{kind:'native'});
  assert.deepEqual(sourceAt(timeline,2),{kind:'clip',candidateId:'clip-a',sourceSeconds:1});
  // The clip's own time: the frame at or before the shot time, starting from its trim.
  assert.equal(sourceAt(timeline,3.5).sourceSeconds,1+1.5);
  assert.equal(sourceAt(timeline,3.5).kind,'clip');
  assert.deepEqual(sourceAt(timeline,5),{kind:'native'});
});

test('the clip holds its last frame at its end and never runs past its interval',()=>{
  const at=sourceAt(timeline,4.99999);
  assert.equal(at.kind,'clip');
  assert.ok(at.sourceSeconds<1+3,'the last frame of the interval, not past it');
});

test('overlapping, out-of-range and off-frame clips are reported',()=>{
  const overlap={seconds:8,fps:24,segments:[{candidateId:'a',start:2,end:5,trimStart:0},{candidateId:'b',start:4,end:6,trimStart:0}]};
  assert.ok(validateTimeline(overlap).some(p=>/overlap/.test(p)));
  const past={seconds:8,fps:24,segments:[{candidateId:'a',start:6,end:9,trimStart:0}]};
  assert.ok(validateTimeline(past).some(p=>/past the end/.test(p)));
  const off={seconds:8,fps:24,segments:[{candidateId:'a',start:2.01,end:5,trimStart:0}]};
  assert.ok(validateTimeline(off).some(p=>/not on a frame/.test(p)));
  const empty={seconds:8,fps:30,segments:[{candidateId:'a',start:3,end:3,trimStart:0}]};
  assert.ok(validateTimeline(empty).some(p=>/must end after/.test(p)));
});

test('boundaries name what to check at each media change, without claiming continuity',()=>{
  const b=boundaries(timeline);
  assert.deepEqual(b.map(x=>[x.at,x.from,x.to]),[[2,'native','clip'],[5,'clip','native']]);
  for(const x of b){assert.match(x.guidance,/Check identity, pose, framing and environment/);assert.doesNotMatch(x.guidance,/consistent|matches|same/i);}
  const whole={seconds:8,fps:24,segments:[{candidateId:'a',start:0,end:8,trimStart:0}]};
  assert.deepEqual(boundaries(whole).map(x=>[x.at,x.from,x.to]),[[0,'clip','clip']]);
});
