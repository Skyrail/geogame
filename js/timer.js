// Pausable count-up timer. Pure: the clock is injectable. Persist elapsed() ms, never timestamps.

export function createTimer({ now = () => performance.now(), elapsed = 0 } = {}) {
  let base = elapsed;     // ms banked from finished running stretches
  let startedAt = null;   // clock reading when the current stretch began, or null when paused
  return {
    start() { if (startedAt === null) startedAt = now(); },
    pause() {
      if (startedAt === null) return;
      base += now() - startedAt;
      startedAt = null;
    },
    elapsed() { return base + (startedAt === null ? 0 : now() - startedAt); },
    get running() { return startedAt !== null; },
  };
}

// 0 → '0:00', 754000 → '12:34', 3723000 → '1:02:03'. Rounds down to the second.
export function formatTime(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
