import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, deriveView, emptyState, assertState } from '../src/core/recall.js';
import { setup, withdraw, revise } from './fixture.js';

const meta = { at: '2026-12-15T09:00:00.000Z' };
const run = (...steps) => steps.reduce((state, step) => applyAction(state, step, meta), emptyState());
const statuses = (...steps) => deriveView(run(...setup, ...steps)).decisions.map(d => d.status);

test('an empty project has no sample records', () => {
  assert.deepEqual(deriveView(emptyState()), { sources: [], decisions: [], events: [] });
});

for (const [sourceId, expected] of [
  ['S1', ['review', 'review', 'supported']],
  ['S2', ['supported', 'review', 'review']],
  ['S3', ['review', 'supported', 'review']],
]) {
  test('withdrawing ' + sourceId + ' flags only its dependants', () => {
    assert.deepEqual(statuses({ ...withdraw, sourceId }), expected);
  });
}

test('a decision must include distinct active sources and verbatim quotes', () => {
  const bad = citations => run(...setup, withdraw, { ...setup[3], citations });
  const quote = setup[3].citations[1];
  assert.throws(() => bad([]), /Cite 1/);
  assert.throws(() => bad([quote, quote]), /only once/);
  assert.throws(() => bad([{ ...quote, quote: 'The survey included everyone.' }]), { code: 'quote-mismatch' });
  assert.throws(() => bad(setup[3].citations), /current source/);
});

test('revising one decision preserves its old wording and resolves that decision alone', () => {
  const view = deriveView(run(...setup, withdraw, revise));
  assert.deepEqual(view.decisions.map(d => d.status), ['revised', 'review', 'supported']);
  const event = view.events.at(-1);
  assert.equal(event.previousStatement, setup[3].statement);
  assert.equal(event.reason, revise.reason);
  assert.deepEqual(event.resolved, ['S1']);
  assert.deepEqual(view.sources[0].links.map(l => l.decisionId), ['D2']);
  assert.equal(view.decisions[0].statement, revise.statement);
});

test('a revision is flagged again if its remaining source is withdrawn', () => {
  assert.deepEqual(statuses(withdraw, revise, { ...withdraw, sourceId: 'S3' }), ['review','review','review']);
});

test('retirement removes a decision from future impact and preserves history', () => {
  const retire = { type: 'retire-decision', decisionId: 'D1', reason: 'Cancelled.' };
  const view = deriveView(run(...setup, retire, withdraw));
  assert.deepEqual(view.events.at(-1).flagged, ['D2']);
  assert.equal(view.decisions[0].status, 'retired');
  assert.throws(() => run(...setup, retire, revise), /open decision/);
});

test('blank, duplicate and overlong records and no-op revisions are refused', () => {
  assert.throws(() => run(...setup, { ...withdraw, reason: ' ' }), /reason is required/);
  assert.throws(() => run(...setup, withdraw, withdraw), /already withdrawn/);
  assert.throws(() => run(...setup, { ...revise, reason: '' }), /reason is required/);
  assert.throws(() => run(...setup, { ...revise, ...setup[3], type: 'revise-decision' }), /Change the wording/);
  assert.throws(() => run(...setup, setup[0]), /already has/);
  assert.throws(() => run({ ...setup[0], text: 'x'.repeat(1601) }), /exceeds/);
});

test('an unknown action, a forged event id, and unreadable histories are rejected or ignored', () => {
  assert.throws(() => run({ type: '__proto__' }), /Unknown action/);
  assert.equal(run({ ...setup[0], sourceId: 'foo' }).events[0].sourceId, 'S1');
  assert.throws(() => assertState({ ...emptyState(), version: 1 }), { code: 'state-unreadable' });
  assert.throws(() => assertState({ ...emptyState(), version: 1, events: [null] }), { code: 'state-unreadable' });
});
