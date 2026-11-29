// Screen layout switches shared by the shell and CSS. NARROW matches the media query in css/main.css: on a narrow screen (a phone,
// or a tablet held upright, where a top card would cover the north of the map) the game and end panels are bottom sheets; wider
// screens dock them at the side as before.

export const NARROW_QUERY = '(max-width: 700px), (max-aspect-ratio: 1/1) and (max-width: 1100px)'; // a phone, or a tablet held upright
export const SHEET_MARGIN = 16; // px of map kept clear above a sheet, and beside a side panel

export const isNarrow = (win = globalThis) => !!win.matchMedia?.(NARROW_QUERY).matches;

// A short screen (a phone in landscape): the setup and play docks are a column on the left, so the map keeps its height.
export const SHORT_QUERY = '(max-height: 500px)';
export const isShort = (win = globalThis) => !!win.matchMedia?.(SHORT_QUERY).matches;

// How much of the screen a panel covers, as the camera should see it: { right, bottom } in px. A narrow screen has a bottom sheet
// (its height + margin); a wide one has a docked side panel (its width + margin), but the top-centre card (`side` false) covers none.
// A dock (setup or play) covers the bottom of the map, or on a short screen a column on the left. The map buttons (right) and the
// pause chip or region label (top) always sit over its corners, so the camera keeps its subject clear of them too.
export const BUTTONS_RIGHT = 76, CHIPS_TOP = 64;
export function dockCover({ short, width = 0, height = 0, margin = SHEET_MARGIN }) {
  const base = { right: BUTTONS_RIGHT, top: CHIPS_TOP, bottom: 0, left: 0 };
  if (short) return width > 0 ? { ...base, left: width + margin } : base;
  return height > 0 ? { ...base, bottom: height + margin } : base;
}

export function coverInset({ narrow, side, width = 0, height = 0, margin = SHEET_MARGIN }) {
  if (narrow) return height > 0 ? { right: 0, bottom: height + margin } : { right: 0, bottom: 0 };
  return side && width > 0 ? { right: width + margin, bottom: 0 } : { right: 0, bottom: 0 };
}

// The height of the sheet the zoom buttons must clear: the tallest visible panel, or 0 on a wide screen.
// panels: [{ hidden, height }]
export function sheetHeight(panels, narrow) {
  if (!narrow) return 0;
  return panels.reduce((h, p) => (p.hidden ? h : Math.max(h, p.height || 0)), 0);
}

// Keeps the CSS variable --sheet-h at the height of the visible bottom sheet (0 when none or not narrow), so the zoom and pause
// buttons sit above it. `els` are the panel elements; they are watched for size changes, and so is the window.
export function watchSheet(els, root = document.documentElement, win = window) {
  const update = () => root.style.setProperty('--sheet-h', `${sheetHeight(els.map((e) => ({ hidden: e.hidden, height: e.offsetHeight })), isNarrow(win))}px`);
  const ro = new win.ResizeObserver(update);
  for (const e of els) ro.observe(e);
  win.addEventListener('resize', update);
  update();
  return update;
}
