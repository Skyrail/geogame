// Two-click confirm for a button that loses something: the first click relabels it `ask` (styled .confirm), a second within
// CONFIRM_MS runs act(); otherwise it goes back to `label` (default: its text now). A disabled button ignores clicks.
// → reset(): back to the label with nothing pending (call it when the button's panel closes).

export const CONFIRM_MS = 3000;

export function confirmable(btn, ask, act, label = btn.textContent) {
  let timer = null;
  const reset = () => {
    clearTimeout(timer);
    timer = null;
    btn.textContent = label;
    btn.classList.remove('confirm');
  };
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    if (timer === null) {
      btn.textContent = ask;
      btn.classList.add('confirm');
      timer = setTimeout(reset, CONFIRM_MS);
      return;
    }
    reset();
    act();
  });
  return reset;
}
