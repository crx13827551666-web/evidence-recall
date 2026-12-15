import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveView } from '../src/core/recall.js';
import { createHandlers } from '../src/handlers.js';
import { createHostedClient } from '../src/ui/hosted-client.js';
import { createLocalClient } from '../src/ui/local-client.js';
import { setup, withdraw, revise } from './fixture.js';

function browser() {
  const items = new Map();
  const storage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  };
  return { items, open: (issueKey = 'TEAM-7') => createLocalClient({ storage, issueKey }) };
}

function forge() {
  const items = new Map();
  const store = {
    get: async key => structuredClone(items.get(key)),
    set: async (key, value, options) => {
      if (options?.keyPolicy === 'FAIL_IF_EXISTS' && items.has(key)) throw new Error('conflict');
      items.set(key, structuredClone(value));
    },
  };
  const rights = { read: true, write: true };
  const handlers = createHandlers({ store, authorize: async () => rights });
  const context = (issueKey = 'TEAM-7', accountId = 'user-1') => ({
    accountId,
    extension: {
      issue: { key: issueKey },
      project: { id: issueKey.startsWith('TEAM-') ? '10001' : '10002', key: issueKey.split('-')[0] },
    },
  });
  const open = (issue, user) => createHostedClient({
    view: { getContext: async () => context(issue, user) },
    invoke: async (name, payload) =>
      JSON.parse(JSON.stringify(await handlers[name]({ context: context(issue, user), payload }))),
  });
  return { open, items, store, rights, handlers, context };
}

for (const [mode, init] of [['local', browser], ['hosted contract', forge]]) {
  test(mode + ' starts empty and persists a full revision cycle across refreshes', async () => {
    const { open } = init();
    assert.equal((await open().load()).state.version, 0);
    let v = 0;
    for (const step of [...setup, withdraw, revise]) assert.equal((await open().apply(step, v++)).ok, true);
    const result = await open().load();
    assert.deepEqual(deriveView(result.state).decisions.map(d => d.status), ['revised', 'review', 'supported']);
    assert.equal(result.state.events.length, 8);
  });

  test(mode + ' project state is shared across issues and separated between projects', async () => {
    const { open } = init();
    await open().apply(setup[0], 0);
    assert.equal((await open('TEAM-8', 'user-2').load()).state.version, 1);
    assert.equal((await open('OTHER-1').load()).state.version, 0);
  });

  test(mode + ' stale version returns the latest state', async () => {
    const { open } = init();
    const first = await open().apply(setup[0], 0);
    const stale = await open().apply(setup[1], 0);
    assert.equal(stale.code, 'conflict');
    assert.deepEqual(first.state, stale.state);
  });

  test(mode + ' parallel same-version changes have exactly one winner', async () => {
    const { open } = init();
    const results = await Promise.all(setup.slice(0, 3).map((action, i) => open('TEAM-1', 'user-' + i).apply(action, 0)));
    assert.equal(results.filter(r => r.ok).length, 1);
    assert.equal(results.filter(r => r.code === 'conflict').length, 2);
    assert.deepEqual((await open().load()).state, results.find(r => r.ok).state);
  });
}

test('hosted checks Jira project read and edit privileges on every request', async () => {
  const { open, rights, items } = forge();
  const editor = open();
  assert.equal((await editor.load()).canEdit, true);
  rights.write = false;
  assert.equal((await editor.apply(setup[0], 0)).code, 'forbidden');
  assert.equal((await editor.load()).canEdit, false);
  rights.read = false;
  rights.write = true;
  assert.equal((await editor.apply(setup[0], 0)).code, 'forbidden');
  assert.equal((await editor.load()).code, 'forbidden');
  assert.equal(items.size, 0);
});

test('hosted ignores a browser-supplied project id and rejects a missing account', async () => {
  const { open, handlers, context } = forge();
  await handlers.recallApply({ context: context(), payload: { projectId: '10002', expectedVersion: 0, action: setup[0] } });
  assert.equal((await open('OTHER-1').load()).state.version, 0);
  assert.equal((await open('TEAM-1').load()).state.version, 1);
  assert.equal((await open('TEAM-1', null).load()).code, 'context-missing');
});

test('hosted recovers a delayed checkpoint from committed slots', async () => {
  const { open, items } = forge();
  await open().apply(setup[0], 0);
  const cache = items.get('recall:v2:10001');
  await open().apply(setup[1], 1);
  const last = await open().apply(setup[2], 2);
  items.set('recall:v2:10001', cache);
  assert.deepEqual((await open().load()).state, last.state);
});

test('a failed journal write without a competing entry surfaces the storage error', async () => {
  const { open, store } = forge();
  store.set = async () => { throw new Error('storage offline'); };
  await assert.rejects(open().apply(setup[0], 0), /storage offline/);
  assert.equal((await open().load()).state.version, 0);
});

test('an unreadable local project is never overwritten', async () => {
  const { open, items } = browser();
  await open().apply(setup[0], 0);
  const [key] = items.keys();
  items.set(key, '{bad');
  assert.equal((await open().load()).code, 'state-unreadable');
  assert.equal((await open().apply(setup[1], 0)).code, 'state-unreadable');
  assert.equal(items.get(key), '{bad');
});
