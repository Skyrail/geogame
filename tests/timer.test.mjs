import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTimer, formatTime } from '../js/timer.js';

const fakeClock = () => { let t = 1000; return { now: () => t, tick: (ms) => { t += ms; } }; };

test('start / pause / start adds up; elapsed includes the running stretch', () => {
  const c = fakeClock();
  const t = createTimer({ now: c.now });
  assert.equal(t.elapsed(), 0);
  assert.equal(t.running, false);
  t.start(); c.tick(500);
  assert.equal(t.running, true);
  assert.equal(t.elapsed(), 500);
  t.pause(); c.tick(10000);
  assert.equal(t.elapsed(), 500);
  t.start(); c.tick(250);
  assert.equal(t.elapsed(), 750);
});

test('repeated start or pause changes nothing', () => {
  const c = fakeClock();
  const t = createTimer({ now: c.now });
  t.start(); c.tick(100); t.start(); c.tick(100);
  assert.equal(t.elapsed(), 200);
  t.pause(); t.pause(); c.tick(100);
  assert.equal(t.elapsed(), 200);
  assert.equal(t.running, false);
});

test('initial elapsed is respected', () => {
  const c = fakeClock();
  const t = createTimer({ now: c.now, elapsed: 60000 });
  assert.equal(t.elapsed(), 60000);
  t.start(); c.tick(1500);
  assert.equal(t.elapsed(), 61500);
});

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(754000), '12:34');
  assert.equal(formatTime(3723000), '1:02:03');
  assert.equal(formatTime(59999), '0:59');
  assert.equal(formatTime(3599999), '59:59');
  assert.equal(formatTime(3600000), '1:00:00');
});
