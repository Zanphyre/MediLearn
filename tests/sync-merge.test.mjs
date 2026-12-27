import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { flatten, assign, mergeEntry } = await import('../js/sync-merge.js');
const { schedule } = await import('../js/srs.js');
const at = (d, h = 10) => new Date(2026, 11, d, h).getTime();
const play = (state, ...events) => events.reduce((s, [t, g]) => schedule(s, g, t), state);

test('flatten puis assign redonne la même progression', () => {
  const data = { version: 1, cards: { 'a:c1': { reps: 1 } }, newToday: { date: 'x', count: 2 }, futur: { k: [1] }, liste: [1], updatedAt: 'z' };
  const out = {};
  for (const [k, v] of flatten(data)) assign(out, k, v);
  assert.deepEqual(out, { cards: data.cards, newToday: data.newToday, futur: data.futur, liste: [1] });
});

test('carte révisée sur les deux appareils : même résultat que sur un seul, dans les deux sens', () => {
  const base = play(null, [at(1), 2]);
  const mac = play(base, [at(5), 2], [at(12), 2]); const tel = play(base, [at(8), 0]);
  const expected = play(base, [at(5), 2], [at(8), 0], [at(12), 2]);
  assert.deepEqual(mergeEntry('cards/x', base, mac, tel), expected);
  assert.deepEqual(mergeEntry('cards/x', base, tel, mac), expected);
});

test('ancienne carte sans historique', () => {
  const { h, ...base } = play(null, [at(1), 2]);
  const mac = play(base, [at(5), 2]); const tel = play(base, [at(6), 3]);
  assert.deepEqual(mergeEntry('cards/x', base, mac, tel), play(base, [at(5), 2], [at(6), 3]));
  const { h: h2, ...old } = tel;
  assert.deepEqual(mergeEntry('cards/x', null, base, old), old);
});

test('première connexion avec des révisions des deux côtés', () => {
  const mac = play(null, [at(1), 0], [at(2), 2]); const tel = play(null, [at(4), 2]);
  assert.deepEqual(mergeEntry('cards/x', null, mac, tel), play(null, [at(1), 0], [at(2), 2], [at(4), 2]));
});

test('les compteurs s\'additionnent, même si les deux valeurs sont égales', () => {
  assert.equal(mergeEntry('activity/j', 2, 3, 3), 4);
  assert.equal(mergeEntry('activity/j', null, 10, 4), 14);
  assert.equal(mergeEntry('activity/j', null, 10, 10), 10); // transfert par export/import
  assert.deepEqual(mergeEntry('newToday', { date: 'a', count: 9 }, { date: 'b', count: 2 }, { date: 'b', count: 3 }), { date: 'b', count: 5 });
  assert.deepEqual(mergeEntry('newToday', null, { date: '2026-12-02', count: 2 }, { date: '2026-12-01', count: 9 }), { date: '2026-12-02', count: 2 });
});

test('scores, listes et dates', () => {
  assert.deepEqual(mergeEntry('explore/x', { best: 50, last: 50, attempts: 1, lastDate: '2026-12-01' },
    { best: 80, last: 80, attempts: 2, lastDate: '2026-12-02' }, { best: 60, last: 60, attempts: 3, lastDate: '2026-12-03' }),
  { best: 80, last: 60, attempts: 4, lastDate: '2026-12-03' });
  assert.deepEqual(mergeEntry('lessons/x', { seen: ['a'] }, { seen: ['a', 'b'] }, { readAt: 'r', seen: ['a', 'c'] }), { readAt: 'r', seen: ['a', 'b', 'c'] });
  const vieux = { text: 'v', updatedAt: '2026-12-01T10:00:00Z' }; const neuf = { text: 'n', updatedAt: '2026-12-02T10:00:00Z' };
  assert.deepEqual(mergeEntry('feynman/x', null, neuf, vieux), neuf);
  assert.deepEqual(mergeEntry('feynman/x', null, vieux, neuf, { localNewer: true }), neuf);
});

test('réglages', () => {
  assert.equal(mergeEntry('settings/newPerDay', null, 15, 20, { localNewer: true }), 20);
  assert.equal(mergeEntry('settings/newPerDay', 15, 10, 20, { localNewer: true }), 10);
  assert.equal(mergeEntry('settings/newPerDay', 15, 10, 20), 20);
});

test('effacement', () => {
  assert.equal(mergeEntry('cards/x', { a: 1 }, null, { a: 1 }), null);
  assert.deepEqual(mergeEntry('cards/x', { a: 1 }, null, { a: 2 }), { a: 2 });
  assert.equal(mergeEntry('cards/x', { a: 1 }, null, { a: 2 }, { erase: true }), null);
  assert.equal(mergeEntry('activity/j', 2, 1, 9, { erase: true }), 1);
  assert.equal(mergeEntry('log/x', 1, null, 'l'), null);
  assert.equal(mergeEntry('log/x', null, null, 'l'), 'l');
});

test('carte ratée plusieurs fois le même jour : les reprises ne comptent pas et la fusion reste exacte', () => {
  const once = play(null, [at(1, 10), 0]); const mac = play(once, [at(1, 11), 0], [at(1, 12), 2]);
  assert.equal(mac.lapses, once.lapses);
  assert.equal(mac.stability, once.stability);
  const tel = play(null, [at(4), 2]);
  assert.deepEqual(mergeEntry('cards/x', null, mac, tel), play(null, [at(1, 10), 0], [at(1, 11), 0], [at(1, 12), 2], [at(4), 2]));
});
