// Animated camera move. Returns cancel(); the caller cancels on user input (see main.js).
// Honours prefers-reduced-motion by jumping straight to the target.

import { lerpView } from './viewport.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // ease-in-out cubic

export function flyTo(view, target, { duration = 700 } = {}) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    view.set(target);
    return () => {};
  }
  const start = view.state;
  const t0 = performance.now();
  let raf = 0;
  let cancelled = false;
  const step = (now) => {
    if (cancelled) return;
    const t = Math.min(1, (now - t0) / duration);
    view.set(t >= 1 ? target : lerpView(start, target, ease(t)));
    if (t < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
  };
}
