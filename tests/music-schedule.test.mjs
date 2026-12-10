import assert from 'node:assert/strict';
import test from 'node:test';
import {SCHEDULE_DUCK_LEVEL,duckAmount,mergeSpeech,musicClips,musicSchedule} from '../app/shared/music-schedule.ts';

// Background music, Phase 2: the schedule. Each rule is checked against a value worked out by hand.
const valueAt=(envelope,t)=>{
  for(let i=1;i<envelope.length;i++){
    const a=envelope[i-1],b=envelope[i];
    if(t>=a.t&&t<=b.t){const u=b.t===a.t?0:(t-a.t)/(b.t-a.t);return a.gain+(b.gain-a.gain)*u;}
  }
  return envelope.at(-1).gain;
};
const track=(over={})=>({duration:10,gain:0.5,loop:false,duck:true,fadeIn:0,fadeOut:0,...over});

test('a short track loops to fill the video and the last loop is cut at the video end',()=>{
  const clips=musicClips(10,track({duration:4,loop:true}));
  assert.deepEqual(clips,[{start:0,end:4,mediaStart:0},{start:4,end:8,mediaStart:0},{start:8,end:10,mediaStart:0}]);
});

test('with loop off, a short track stops when it ends',()=>{
  const schedule=musicSchedule({seconds:10,track:track({duration:4,loop:false}),speech:[]});
  assert.deepEqual(schedule.clips,[{start:0,end:4,mediaStart:0}]);
  assert.equal(valueAt(schedule.envelope,5),0);
});

test('a track longer than the video is trimmed to the video',()=>{
  assert.deepEqual(musicClips(5,track({duration:12,loop:true})),[{start:0,end:5,mediaStart:0}]);
  assert.deepEqual(musicClips(5,track({duration:12,loop:false})),[{start:0,end:5,mediaStart:0}]);
});

test('loop copies never overlap and never run past the video',()=>{
  for(const [seconds,duration] of [[10,3],[7,7],[30,4.5],[2,9]]){
    const clips=musicClips(seconds,track({duration,loop:true}));
    for(const c of clips){assert.ok(c.start>=0&&c.end<=seconds+1e-9&&c.end>c.start);}
    for(let i=1;i<clips.length;i++)assert.ok(clips[i].start>=clips[i-1].end-1e-9,'no overlap');
    assert.ok(Math.abs(clips.at(-1).end-seconds)<1e-9,'the last copy reaches the end');
  }
});

test('the fade-in starts silent and the fade-out ends silent at the end of the music',()=>{
  const schedule=musicSchedule({seconds:10,track:track({gain:0.25,fadeIn:1,fadeOut:2,duck:false}),speech:[]});
  assert.equal(valueAt(schedule.envelope,0),0);
  assert.ok(Math.abs(valueAt(schedule.envelope,0.5)-0.125)<1e-3);
  assert.ok(Math.abs(valueAt(schedule.envelope,5)-0.25)<1e-3);
  assert.ok(Math.abs(valueAt(schedule.envelope,9)-0.125)<1e-3);
  assert.ok(Math.abs(valueAt(schedule.envelope,10))<1e-3);
});

test('speech lowers the music to 36% with smooth attack and release',()=>{
  assert.equal(SCHEDULE_DUCK_LEVEL,0.36);
  const schedule=musicSchedule({seconds:10,track:track({gain:0.5}),speech:[{start:2,end:3}]});
  assert.ok(Math.abs(valueAt(schedule.envelope,2.5)-0.5*0.36)<1e-3,'ducked during speech');
  assert.ok(Math.abs(valueAt(schedule.envelope,0.5)-0.5)<1e-3,'full volume well before speech');
  assert.ok(Math.abs(valueAt(schedule.envelope,1.9)-0.5*(1-0.5*0.64))<1e-3,'halfway through the attack');
  assert.ok(Math.abs(valueAt(schedule.envelope,3.25)-0.5*(1-0.5*0.64))<1e-3,'halfway through the release');
  assert.ok(Math.abs(valueAt(schedule.envelope,4)-0.5)<1e-3,'restored after speech ends');
});

test('close speech is merged so the music does not rise and fall between lines',()=>{
  assert.deepEqual(mergeSpeech([{start:2,end:3},{start:3.1,end:4}],10),[{start:2,end:4}]);
  assert.deepEqual(mergeSpeech([{start:2,end:3},{start:4,end:5}],10),[{start:2,end:3},{start:4,end:5}]);
  const schedule=musicSchedule({seconds:10,track:track({gain:0.5}),speech:[{start:2,end:3},{start:3.1,end:4}]});
  assert.ok(Math.abs(valueAt(schedule.envelope,3.05)-0.5*0.36)<1e-3,'stays ducked across the gap');
});

test('turning ducking off leaves the music at its volume during speech',()=>{
  const schedule=musicSchedule({seconds:10,track:track({gain:0.5,duck:false}),speech:[{start:2,end:3}]});
  assert.ok(Math.abs(valueAt(schedule.envelope,2.5)-0.5)<1e-3);
  assert.deepEqual(schedule.speech,[]);
});

test('speech is clipped to the video, and empty speech changes nothing',()=>{
  assert.deepEqual(mergeSpeech([{start:-1,end:1},{start:9,end:12},{start:5,end:5}],10),[{start:0,end:1},{start:9,end:10}]);
  const plain=musicSchedule({seconds:10,track:track({gain:0.5}),speech:[]});
  assert.ok(plain.envelope.every(p=>Math.abs(p.gain-0.5)<1e-3));
});

test('duck amount is 1 inside speech, 0 far away, and ramps at each edge',()=>{
  const speech=[{start:2,end:3}];
  assert.equal(duckAmount(2.5,speech),1);
  assert.equal(duckAmount(0.5,speech),0);
  assert.ok(Math.abs(duckAmount(1.9,speech)-0.5)<1e-9);
  assert.ok(Math.abs(duckAmount(3.25,speech)-0.5)<1e-9);
});

test('the schedule refuses invalid settings',()=>{
  assert.throws(()=>musicSchedule({seconds:0,track:track(),speech:[]}),/greater than zero/);
  assert.throws(()=>musicSchedule({seconds:10,track:track({duration:0}),speech:[]}),/greater than zero/);
  assert.throws(()=>musicSchedule({seconds:10,track:track({gain:2}),speech:[]}),/Volume/);
  assert.throws(()=>musicSchedule({seconds:10,track:track({fadeIn:11}),speech:[]}),/Fades/);
});

test('every schedule stays inside the video, in order, with no overlapping copies',()=>{
  const cases=[
    {seconds:10,track:track({duration:3,loop:true,fadeIn:1,fadeOut:2}),speech:[{start:0,end:12},{start:4,end:4.5},{start:4.7,end:6}]},
    {seconds:5,track:track({duration:12,loop:false,fadeOut:2}),speech:[{start:-2,end:1}]},
    {seconds:20,track:track({duration:7,loop:true,duck:false}),speech:[{start:10,end:11}]},
  ];
  for(const input of cases){
    const s=musicSchedule(input);
    assert.ok(s.clips.every(c=>c.start>=0&&c.end<=s.seconds+1e-9));
    assert.ok(s.envelope.every((p,i)=>i===0||p.t>s.envelope[i-1].t));
    assert.ok(s.envelope.every(p=>p.t>=0&&p.t<=s.seconds+1e-9&&p.gain>=0&&p.gain<=0.5+1e-9),'no clipping above the set volume');
  }
});
