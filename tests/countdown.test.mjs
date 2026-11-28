import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCountdown } from '../js/countdown.js';

function clock(t = 0) {
  return { now: () => t, advance: (ms) => { t += ms; } };
}

test('starts full and paused; nothing moves until start()', () => {
  const c = clock();
  const cd = createCountdown({ now: c.now, total: 10000 });
  assert.equal(cd.remaining(), 10000);
  assert.equal(cd.running, false);
  c.advance(5000);
  assert.equal(cd.remaining(), 10000);
  assert.equal(cd.expired, false);
});

test('runs down, pauses, resumes from the same value', () => {
  const c = clock();
  const cd = createCountdown({ now: c.now, total: 10000 });
  cd.start();
  c.advance(3000);
  assert.equal(cd.remaining(), 7000);
  cd.pause();
  c.advance(60000); // frozen while paused
  assert.equal(cd.remaining(), 7000);
  cd.start();
  c.advance(2000);
  assert.equal(cd.remaining(), 5000);
});

test('expires exactly at zero and never goes negative', () => {
  const c = clock();
  const cd = createCountdown({ now: c.now, total: 10000 });
  cd.start();
  c.advance(9999);
  assert.equal(cd.expired, false);
  assert.equal(cd.remaining(), 1);
  c.advance(1);
  assert.equal(cd.expired, true);
  assert.equal(cd.remaining(), 0);
  c.advance(5000);
  assert.equal(cd.remaining(), 0);
  cd.pause(); // pausing an expired countdown keeps it at 0
  assert.equal(cd.remaining(), 0);
  assert.equal(cd.expired, true);
});

test('starting or pausing twice is harmless', () => {
  const c = clock();
  const cd = createCountdown({ now: c.now, total: 10000 });
  cd.pause();
  cd.start();
  c.advance(1000);
  cd.start(); // does not restart the stretch
  c.advance(1000);
  assert.equal(cd.remaining(), 8000);
  cd.pause();
  cd.pause();
  assert.equal(cd.remaining(), 8000);
});

test('restorable from a remaining value, clamped to 0..total; bad values give a full countdown', () => {
  const c = clock();
  assert.equal(createCountdown({ now: c.now, total: 10000, remaining: 4000 }).remaining(), 4000);
  assert.equal(createCountdown({ now: c.now, total: 10000, remaining: 99999 }).remaining(), 10000);
  assert.equal(createCountdown({ now: c.now, total: 10000, remaining: -5 }).remaining(), 0);
  for (const bad of [NaN, 'x', null, Infinity]) assert.equal(createCountdown({ now: c.now, total: 10000, remaining: bad }).remaining(), 10000, String(bad));
  const half = createCountdown({ now: c.now, total: 10000, remaining: 4000 });
  half.start();
  c.advance(1000);
  assert.equal(half.remaining(), 3000);
});

test('reset() gives the next country a full countdown, paused', () => {
  const c = clock();
  const cd = createCountdown({ now: c.now, total: 10000 });
  cd.start();
  c.advance(10000);
  assert.equal(cd.expired, true);
  cd.reset();
  assert.equal(cd.remaining(), 10000);
  assert.equal(cd.running, false);
  assert.equal(cd.expired, false);
  cd.reset(2500);
  assert.equal(cd.remaining(), 2500);
});

test('a total of 0 (Off) never runs and never expires', () => {
  const c = clock();
  for (const total of [0, undefined, -1, NaN]) {
    const cd = createCountdown({ now: c.now, total });
    cd.start();
    c.advance(100000);
    assert.equal(cd.running, false);
    assert.equal(cd.expired, false);
    assert.equal(cd.remaining(), 0);
  }
});
