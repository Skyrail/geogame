// Swallows the click that ends a drag or pinch, so it never reaches the game as an answer. Used by input-mouse.js and input-touch.js.

export function clickSuppressor(svg) {
  let armed = false;
  // Capture phase, so nothing else sees the click.
  svg.addEventListener('click', (e) => {
    if (!armed) return;
    armed = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  return {
    // Swallow the next click, if it comes within `ms` (if none follows, suppression isn't left armed).
    arm(ms) {
      armed = true;
      setTimeout(() => { armed = false; }, ms);
    },
    disarm() { armed = false; },
  };
}
