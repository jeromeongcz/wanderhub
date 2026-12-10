import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '../app/server/index.mjs';
import { steps, workflowStages } from '../app/shared/model.ts';

// tests/fixtures/legacy-workspace/wanderer.sqlite was written by the phase 0 build (schema user_version 3).
// Two projects: "Legacy draft" at step 0 and "Legacy approved" at step 1 with an approved creative plan.
const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/legacy-workspace/wanderer.sqlite');

test('the four stages keep their stored step values and scopes', () => {
  assert.deepEqual(steps, ['Creative Studio', 'Scene Production', 'Video Production', 'Publish & Export']);
  assert.deepEqual(workflowStages.map(stage => stage.scope), ['project', 'scene', 'timeline', 'project']);
});

test('a project saved by the phase 0 build opens with unchanged steps, gates and history', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'wanderer-legacy-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await copyFile(fixture, join(dir, 'wanderer.sqlite'));
  const server = await start({ port: 0, dir });
  t.after(() => server.close());
  const api = `http://127.0.0.1:${server.port}/api`;
  const post = (id, body) => fetch(`${api}/projects/${id}`, { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const state = await (await fetch(`${api}/state`)).json();
  const draft = state.projects.find(p => p.title === 'Legacy draft');
  const approved = state.projects.find(p => p.title === 'Legacy approved');
  assert.ok(draft && approved, 'both legacy projects are listed');
  assert.equal(draft.step, 0);
  assert.equal(approved.step, 1);
  assert.equal(state.gates[draft.id].max, 0);
  assert.equal(state.gates[approved.id].max, 1);
  assert.equal(state.gates[approved.id].plan, true);
  // Going back and re-opening the current stage still work on the legacy project.
  assert.equal((await post(approved.id, { step: 0 })).status, 200);
  assert.equal((await post(approved.id, { step: 1 })).status, 200);
  // Later stages stay gated, and the refusal names the renamed stage.
  const blocked = await post(approved.id, { step: 2 });
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).error, /in Scene Production first/);
  // The stored history of the legacy creative plan is still readable.
  const creative = state.creative[approved.id];
  assert.ok(creative?.draft || creative?.approved != null, 'legacy creative plan is kept');
});
