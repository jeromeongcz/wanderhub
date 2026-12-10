import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import test from 'node:test';
import {readPort} from '../app/server/remote-access.mjs';
import {resolveWorkspace} from '../app/server/workspace.mjs';

// CR-001: WanderHub uses its own workspace and port unless it is told otherwise. It never discovers another app's data.
test('the default workspace is the repository workspace, even when another Wanderer workspace exists beside it',async t=>{
  const base=await mkdtemp(join(tmpdir(),'wanderhub-isolation-'));
  t.after(()=>rm(base,{recursive:true,force:true}));
  const root=join(base,'Wanderer','WanderHub');
  await mkdir(join(base,'Wanderer','workspace'),{recursive:true});
  await mkdir(root,{recursive:true});
  assert.equal(resolveWorkspace(root,undefined),join(root,'workspace'));
  assert.equal(resolveWorkspace(root,''),join(root,'workspace'));
});

test('another workspace is used only when named explicitly',()=>{
  const root='/tmp/example/WanderHub';
  assert.equal(resolveWorkspace(root,'/data/other'),resolve('/data/other'));
  assert.equal(resolveWorkspace(root,'relative-data'),resolve(root,'relative-data'));
});

test('the default port is 4318 for WanderHub and explicit ports are kept',()=>{
  assert.equal(readPort(undefined),4318);
  assert.equal(readPort('4317'),4317);
});

test('the startup script no longer discovers another workspace or stops another app service',async()=>{
  const script=await readFile(new URL('../scripts/start.mjs',import.meta.url),'utf8');
  assert.equal(script.includes('Wanderer/workspace'),false);
  assert.equal(script.includes('launchctl'),false);
  assert.equal(script.includes('Wanderer-super-simple'),false);
});
