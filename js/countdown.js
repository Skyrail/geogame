// A pausable countdown, for the per-country time limit. Pure: the clock is injectable. Like timer.js it never ticks by itself:
// the shell asks remaining() / expired. Persist remaining() ms, never timestamps.

// total: ms for a full countdown; remaining: ms left to start from (default all of it, clamped to 0..total).
export function createCountdown({ now = () => performance.now(), total, remaining = total } = {}) {
  const full = Number.isFinite(total) && total > 0 ? total : 0;
  const clamp = (ms) => (Number.isFinite(ms) ? Math.min(full, Math.max(0, ms)) : full);
  let base = clamp(remaining);  // ms left as of the last pause
  let startedAt = null;         // clock reading when the current running stretch began, or null when paused
  const left = () => Math.max(0, startedAt === null ? base : base - (now() - startedAt));
  return {
    get total() { return full; },
    start() { if (startedAt === null && full > 0) startedAt = now(); },
    pause() {
      if (startedAt === null) return;
      base = left();
      startedAt = null;
    },
    // A new countdown for the next country: full time again (or `ms` of it), paused until start().
    reset(ms = full) {
      startedAt = null;
      base = clamp(ms);
    },
    remaining: left,
    get expired() { return full > 0 && left() === 0; },
    get running() { return startedAt !== null; },
  };
}
