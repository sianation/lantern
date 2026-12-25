import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../core.js';
import { readFileSync, statSync } from 'node:fs';
const cat = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url)));
const total = plan => plan.reduce((s, p) => s + c.seconds(cat.parts[p][1]), 0);

test('every sit is exactly as long as chosen, plus the closing bell', () => {
  for (const minutes of [3, 5, 10, 15, 20, 30, 45, 60, 90]) for (const guided of [true, false]) for (const every of [0, 5, 10])
    assert.equal(Math.round(total(c.sitPlan(minutes, { guided, every })) * 1000), (minutes * 60 + 24) * 1000);
});
test('interval bells land on the chosen minutes', () => {
  const p = c.sitPlan(20, { guided: false, every: 5 });
  assert.deepEqual(p.flatMap((x, i) => x === 'bell' ? [i] : []), [5, 10, 15]);
});
test('guided sits open, remind and close', () => {
  const p = c.sitPlan(20, { guided: true, every: 0 });
  assert.equal(p[0], 'settle'); assert.equal(p.at(-2), 'close');
  assert.deepEqual(p.filter(x => x.startsWith('remind')), ['remind1', 'remind2', 'remind3']);
});
test('story tails are as long as chosen', () => {
  assert.equal(Math.round(total(c.tailPlan(30))), 1800); assert.equal(Math.round(total(c.tailPlan(0))), 60);
});
test('streak counts back from today or yesterday and crosses months', () => {
  const t = new Date(2026, 2, 1), d = {};
  assert.equal(c.streak(d, t), 0);
  d['2026-02-28'] = 1; d['2026-02-27'] = 1; assert.equal(c.streak(d, t), 2);
  d['2026-03-01'] = 1; assert.equal(c.streak(d, t), 3);
  delete d['2026-02-28']; assert.equal(c.streak(d, t), 1);
});
test('week starts on Monday, also on a Sunday', () => {
  assert.equal(c.dayKey(c.week(new Date(2026, 11, 27))[0]), '2026-12-21');
});
test('cues and clock', () => {
  assert.equal(c.cueAt([[4, 'a'], [9, 'b']], 1), ''); assert.equal(c.cueAt([[4, 'a'], [9, 'b']], 10), 'b');
  assert.equal(c.clock(3661), '1:01:01'); assert.equal(c.clock(65), '1:05');
});
test('catalog matches the files, and lengths are as promised', () => {
  for (const i of Object.values(cat.items)) {
    assert.equal(statSync(new URL(`../audio/${i.id}.mp3`, import.meta.url)).size, i.bytes, i.id);
    assert.equal(Math.round(c.seconds(i.bytes)), i.seconds, i.id);
    if (i.kind === 'day') assert.equal(i.seconds, 600);
    if (i.id.startsWith('story-long')) assert.equal(i.seconds, 3600);
    if (i.sound) assert.ok(cat.items[`sound-${i.sound}`], i.sound);
  }
  assert.equal(Object.values(cat.items).filter(i => i.kind === 'day').length, 7);
});
