// Small helpers shared by the tests.
import assert from 'node:assert/strict';

// a is within tol of b.
export const near = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

// A copy that has been through JSON, as a save in localStorage would be.
export const roundTrip = (x) => JSON.parse(JSON.stringify(x));

// A clock to inject as `now`: advance(ms) moves it on.
export function fakeClock(t = 0) {
  return { now: () => t, advance: (ms) => { t += ms; } };
}
