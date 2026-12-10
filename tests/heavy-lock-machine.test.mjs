import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {hostname,tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {createHeavyLock} from '../app/server/heavy-lock.mjs';

// CR-002: two WanderHub workspaces (two project databases) share one machine-wide lock folder.
// Each workspace keeps its own database; only the lock file is shared.
async function setup(clock){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-machine-lock-'));
  const lockDir=join(dir,'locks');
  const a=createStore(join(dir,'a.sqlite')), b=createStore(join(dir,'b.sqlite'));
  const options={staleMs:60_000,now:()=>clock.t,lockDir};
  return {dir,lockDir,A:createHeavyLock({store:a,...options}),B:createHeavyLock({store:b,...options}),
    cleanup:async()=>{a.close();b.close();await rm(dir,{recursive:true,force:true});}};
}

test('a job in one workspace blocks a heavy job from another workspace on the same Mac',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  assert.equal(s.A.acquire('render','render-job'),true);
  assert.equal(s.B.acquire('image','image-job'),false,'the second workspace is refused while the first holds the lock');
  assert.deepEqual(s.B.holder(),{kind:'render',owner:'render-job'});
});

test('release lets the other workspace start, and the first cannot take it back',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  s.A.release('render-job');
  assert.equal(s.B.acquire('image','image-job'),true);
  assert.equal(s.A.acquire('render','render-2'),false);
});

test('a holder that stops sending heartbeats is replaced after the stale interval',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  clock.t+=30_000;
  assert.equal(s.B.acquire('image','image-job'),false,'still fresh at 30 s');
  clock.t+=40_000;
  assert.equal(s.B.acquire('image','image-job'),true,'stale after 70 s without a heartbeat');
});

test('regular heartbeats keep the lock with its owner',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  s.A.acquire('render','render-job');
  for(let i=0;i<5;i++){clock.t+=30_000;s.A.beat('render-job');}
  assert.equal(s.B.acquire('image','image-job'),false,'a live job is never taken over');
});

test('a holder whose process has exited is replaced at once, even with a fresh heartbeat',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  const gone=spawnSync(process.execPath,['-e','0']);
  assert.ok(gone.pid>0);
  await writeFile(join(s.lockDir,'heavy-job.lock'),JSON.stringify({kind:'render',owner:'crashed',pid:gone.pid,host:hostname(),heartbeat:clock.t}));
  assert.equal(s.B.acquire('image','image-job'),true,'a dead process does not keep the Mac locked');
  const recorded=JSON.parse(await readFile(join(s.lockDir,'heavy-job.lock'),'utf8'));
  assert.equal(recorded.owner,'image-job');
});

test('a damaged lock file is replaced rather than blocking the Mac',async t=>{
  const clock={t:1_000_000};
  const s=await setup(clock);t.after(s.cleanup);
  await writeFile(join(s.lockDir,'heavy-job.lock'),'{not json');
  assert.equal(s.B.acquire('image','image-job'),true);
});
