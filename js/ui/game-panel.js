// Game panel and start overlay. Plain DOM setters, no game or map logic.

import { formatTime } from '../timer.js';
import { bestKey, formatBest } from '../stats.js';
import {
  DEFAULT_SETTINGS, TRIES_OPTIONS, COUNT_OPTIONS, COUNTDOWN_OPTIONS, MODE_OPTIONS, LEVEL_MODES, LEVEL_OPTIONS, MODE_LABELS, LEVEL_LABELS, LEVEL_DESCRIPTIONS,
  normaliseSettings, describeSettings, LABEL_MODES, hasCountdown, triesText, kindTag,
} from '../settings.js';
import { formatKmNumber } from '../util.js';
import { buildFlagImg, questionFlagProps, answerFlagProps } from './flag-img.js';
import { createFlagTray } from './flag-tray.js';
import { filterCountries } from '../names.js';
import { isTypingTarget } from '../map/input-mouse.js';

export function formatKm(km) {
  if (km == null) return 'Not that one';
  if (km < 1) return 'under 1 km out';
  return `${formatKmNumber(km)} km out`;
}

// '87 / 198 found · 4 missed', plus ' · 12:34' when a time is given.
export function formatStats({ found, missed, total }, ms) {
  const counts = `${found} / ${total} found · ${missed} missed`;
  return ms == null ? counts : `${counts} · ${formatTime(ms)}`;
}

// 'Click each country as its name appears. 3 tries each.' ('1 try each.' for 1); the other modes have their own first sentence.
const INTRO = {
  find: 'Click each country as its name appears.',
  name: 'Name each highlighted country.',
  'flag-name': 'Click the country that has each flag.',
  'flag-pick': 'Pick the flag of each highlighted country.',
  'flag-match': 'Drag each flag onto its country, or tap a flag and then the map.',
  'capital-name': 'Name the capital of each highlighted country.',
  'capital-find': 'Click the country whose capital is named.',
};
// The start card's line under the intro, for the options currently selected: 'Best: 47 / 49 · 41 first try · 12:03'.
// `bests` is stats.bests; `poolSize` how many countries the selected region has (a count at or above it is a full game).
export function bestLine(bests, settings, poolSize) {
  const best = bests[bestKey(settings, poolSize)];
  return best ? `Best: ${formatBest(best)}` : 'No best yet for these options';
}

export const introText = (mode, maxTries) =>
  `${INTRO[mode] ?? INTRO.find} ${triesText(maxTries)} each.`;

// The mode tiles on the start card.
export const MODE_BLURBS = {
  find: "Click the country you're asked for",
  name: 'Name the highlighted country',
  'flag-name': 'Click the country with this flag',
  'flag-pick': 'Pick the flag of the country',
  'capital-name': 'Name the capital of a country',
  'capital-find': 'Click the country for a capital',
  'flag-match': 'Drag each flag onto its country',
};

// Which option rows the start card shows for a mode: Difficulty for the modes with levels; Flags beside answers in Find, Name and the
// capital modes (the flag modes always have flags); Country names on map in the LABEL_MODES.
export const settingsRows = (mode) => ({
  level: LEVEL_MODES.includes(mode),
  flags: ['find', 'name', 'capital-name', 'capital-find'].includes(mode),
  flagHint: mode === 'find',
  names: LABEL_MODES.includes(mode),
  countdown: hasCountdown(mode),
});

// Which parts of the game panel a mode shows. Pure, so it can be tested; setMode applies it.
export function modeUi(mode, level = 'medium') {
  const m = MODE_OPTIONS.includes(mode) ? mode : 'find';
  const named = m === 'name' || m === 'capital-name';
  const clickPrompt = m === 'find' || m === 'capital-find'; // the name is in the panel and the answer is a click on the map
  return {
    label: { find: 'Find:', name: 'Name:', 'flag-name': 'Whose flag?', 'flag-pick': 'Pick the flag:', 'flag-match': 'Match:', 'capital-name': 'Capital?', 'capital-find': 'Capital:' }[m],
    prompt: clickPrompt,             // Find shows the country's name, Find the capital its capital
    side: !clickPrompt,              // docked right
    wide: m === 'flag-pick' || m === 'flag-match' || m === 'capital-name', // bigger: the flags are easy to tell apart, and capitals (Copenhagen) fit a button
    answer: !clickPrompt,
    flagQuestion: m === 'flag-name',
    flagGrid: m === 'flag-pick',
    tray: m === 'flag-match',
    easy: named && level === 'easy',
    medium: named && level === 'medium',
    hard: named && level === 'hard',
  };
}

// What the countdown bar and seconds show: whole seconds left (rounded up, so 0 only at zero), the bar's fill 0..1, and whether it
// is in its red last 5 s. With `stepped` (reduced motion) the fill follows the whole seconds, so the bar moves once a second.
export function countdownView(remainingMs, totalMs, stepped = false) {
  const ms = Math.min(Math.max(0, remainingMs), totalMs);
  const secs = Math.ceil(ms / 1000);
  const fill = totalMs > 0 ? (stepped ? Math.min(1, (secs * 1000) / totalMs) : ms / totalMs) : 0;
  return { secs, fill, low: ms <= 5000 };
}

// The message for an answer and the flag to show beside it (null for none).
// result.type is 'correct' | 'wrong' | 'reveal'. `name` is the country the message is about: the target for correct and
// reveal, the guessed country for wrong (null when a Find click missed every country). `find` uses Find's wording, except that
// `capital` (Find the capital) reveals with "It's Kenya"; `timedOut` (the countdown ran out) with "Time's up! It's Kenya" in every mode. Name the capital passes the capital as `name`, `capitalOf` (the country
// the guessed capital belongs to, for the wrong-answer wording) and `flagName` (the country, for the flag's alt text).
export function formatAnswer(result, { name = null, flagUrl = null, showFlag = false, find = false, capital = false, capitalOf = null, flagName = name, timedOut = false } = {}) {
  let text, kind;
  if (result.type === 'correct') { text = `✓ ${name}`; kind = 'correct'; }
  else if (result.type === 'wrong') { text = find ? formatKm(result.km) : capitalOf ? formatWrongCapital(name, capitalOf, result.km) : formatWrongGuess(name, result.km); kind = 'wrong'; }
  else { text = timedOut ? `Time's up! ${formatReveal(name)}` : find && !capital ? `Here is ${name}` : formatReveal(name); kind = 'reveal'; } // Find the capital says "It's Kenya"
  const flag = showFlag && flagUrl && flagName ? answerFlagProps(flagUrl, flagName) : null;
  return { text, kind, flag };
}

// 'Game in progress (Name the country): 12 / 49 found · 1 missed · 3:10' (no time when the saved game had its timer off).
// A saved review or practice game says so, and a timed one names its countdown ('…, 20 s per country'): 'Game in progress (Find the country, review): 2 / 7 found · 1 missed · 0:41'.
export function formatSavedLine({ mode = 'find', kind = 'game', found, missed, total, elapsedMs, timer, countdown = 0 }) {
  const tags = `${kindTag(kind)}${countdown > 0 ? `, ${countdown} s per country` : ''}`;
  return `Game in progress (${MODE_LABELS[mode] ?? MODE_LABELS.find}${tags}): ${formatStats({ found, missed, total }, timer === false ? undefined : elapsedMs)}`;
}

// Messages for Name the country.
export const MSG_UNKNOWN = 'Not a country I know';
export const MSG_UNKNOWN_CAPITAL = 'Not a capital I know';
// `base` plus how far away it is: ', 1,240 km away' (at least 1 km), ', a neighbour' (0 km), or nothing when unknown.
function withDistance(base, km) {
  if (km == null) return base;
  return km === 0 ? `${base}, a neighbour` : `${base}, ${formatKmNumber(Math.max(1, km))} km away`;
}
// "That's Mali, 1,240 km away" / "That's Mali, a neighbour" (0 km) / "That's Mali" (no distance).
export const formatWrongGuess = (name, km) => withDistance(`That's ${name}`, km);
// Name the capital: "That's Lima, the capital of Peru, 1,240 km away" / "…, a neighbour" (0 km) / no distance when unknown.
export const formatWrongCapital = (capital, country, km) => withDistance(`That's ${capital}, the capital of ${country}`, km);
export const formatTried = (name) => `You've tried ${name}`;
export const formatReveal = (name) => `It's ${name}`;
// "Which one? A or B" (A, B or C for more).
export function formatAmbiguous(names) {
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names.join('');
  return `Which one? ${list}`;
}

// The Region select as plain data: World, then a "Continents" group, then one group per continent holding its regions.
// `opts` is regionOptions(countries). Option value '' is World. → [{ label: string | null, options: [{ value, text }] }]
export function regionChoices(opts, totalCountries) {
  const item = (o) => ({ value: o.id, text: `${o.label} (${o.count})` });
  const groups = [
    { label: null, options: [{ value: '', text: `World (${totalCountries})` }] },
    { label: 'Continents', options: opts.filter((o) => o.kind === 'continent').map(item) },
  ];
  for (const c of opts.filter((o) => o.kind === 'continent')) {
    groups.push({ label: c.label, options: opts.filter((o) => o.kind === 'region' && o.continent === c.id).map(item) });
  }
  return groups.filter((g) => g.options.length);
}

// The option rows. Radio values are strings; `parse` turns one back into a settings value.
const onOff = (key, legend) => ({ key, legend, choices: [['on', 'On'], ['off', 'Off']], parse: (v) => v === 'on', value: (v) => (v ? 'on' : 'off') });
const OPTION_GROUPS = [
  { key: 'level', legend: 'Difficulty', choices: LEVEL_OPTIONS.map((v) => [v, LEVEL_LABELS[v]]), parse: (v) => v, value: (v) => v },
  { key: 'count', legend: 'Countries', choices: COUNT_OPTIONS.map((v) => [v === null ? 'all' : String(v), v === null ? 'All' : String(v)]), parse: (v) => (v === 'all' ? null : Number(v)), value: (v) => (v === null ? 'all' : String(v)) },
  { key: 'maxTries', legend: 'Tries', choices: TRIES_OPTIONS.map((v) => [String(v), String(v)]), parse: Number, value: String },
  onOff('timer', 'Timer'),
  { key: 'countdown', legend: 'Time per country', choices: COUNTDOWN_OPTIONS.map((v) => [String(v), v === 0 ? 'Off' : `${v} s`]), parse: Number, value: String },
  onOff('showFlags', 'Flags beside answers'),
  onOff('flagHint', 'Flag hint'),
  onOff('showNames', 'Country names on map'),
];

export function initGamePanel(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const panel = $('game-panel'), overlay = $('start-overlay');
  const prompt = $('gp-prompt'), tries = $('gp-tries'), hint = $('gp-hint'), message = $('gp-message');
  const counts = $('gp-counts'), time = $('gp-time'), timeWrap = $('gp-time-wrap');
  const cdBox = $('gp-countdown'), cdFill = $('gp-cd-fill'), cdSecs = $('gp-cd-secs'), cdLive = $('gp-cd-live');
  const cdAnnounced = new Set();
  const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const skip = $('gp-skip'), next = $('gp-next');
  const play = $('start-play'), cont = $('start-continue'), fresh = $('start-new'), practice = $('start-practice'), statsBtn = $('start-stats');
  const intro = $('start-intro'), savedLine = $('start-saved'), bestEl = $('start-best');
  const options = $('start-options'), optSummary = $('opt-summary'), optGroups = $('opt-groups');
  const title = $('start-title'), modeBox = $('start-modes'), label = $('gp-label');
  const answer = $('gp-answer'), flagQuestion = $('gp-flag-question'), flagsBox = $('gp-flags'), trayBox = $('gp-tray'), easyBox = $('gp-easy'), mediumBox = $('gp-medium'), filter = $('gp-filter'), list = $('gp-list');
  const emptyNote = $('gp-empty'), hardForm = $('gp-hard'), textInput = $('gp-text'), guessBtn = $('gp-guess');
  let onNext = null;
  let trayHandlers = {};
  const tray = createFlagTray(doc, trayBox, { onSelect: (id) => trayHandlers.onSelect?.(id), onDrop: (id, x, y) => trayHandlers.onDrop?.(id, x, y) });
  let onSettingsChange = null;
  let totalCountries = 0;
  let bests = {}; // stats.bests, for the best line
  let current = null; // the settings last rendered on the card
  let weakCount = () => 0; // settings → how many countries "Practise your weakest" would ask
  let regionCounts = new Map(); // region id → how many countries it has (for the summary)

  // Region row: a labelled native <select>, filled by showStart from regionOptions.
  const regionRow = doc.createElement('div');
  regionRow.className = 'opt-row';
  const regionLabel = doc.createElement('label');
  regionLabel.htmlFor = 'opt-region';
  regionLabel.textContent = 'Region';
  const regionSelect = doc.createElement('select');
  regionSelect.id = 'opt-region';
  regionRow.append(regionLabel, regionSelect);
  optGroups.append(regionRow);

  function fillRegionSelect(opts) {
    regionCounts = new Map(opts.map((o) => [o.id, o.count]));
    regionSelect.replaceChildren(...regionChoices(opts, totalCountries).map((g) => {
      const make = (o) => new Option(o.text, o.value);
      if (!g.label) return make(g.options[0]);
      const group = doc.createElement('optgroup');
      group.label = g.label;
      group.append(...g.options.map(make));
      return group;
    }));
  }

  // Mode tiles: native radios styled as cards (arrow keys move between them).
  const tiles = doc.createElement('fieldset');
  tiles.className = 'mode-tiles';
  const tilesLegend = doc.createElement('legend');
  tilesLegend.textContent = 'Game';
  tiles.append(tilesLegend);
  const modeRadios = MODE_OPTIONS.map((mode) => {
    const tile = doc.createElement('label');
    tile.className = 'tile';
    const input = doc.createElement('input');
    input.type = 'radio';
    input.name = 'opt-mode';
    input.value = mode;
    input.id = `opt-mode-${mode}`;
    const body = doc.createElement('span');
    body.className = 'tile-body';
    const strong = doc.createElement('strong');
    strong.textContent = MODE_LABELS[mode];
    const small = doc.createElement('small');
    small.textContent = MODE_BLURBS[mode];
    body.append(strong, small);
    tile.append(input, body);
    tiles.append(tile);
    return input;
  });
  modeBox.append(tiles);

  // Segmented controls: a fieldset per option, native radios (arrow keys, focus) with the label as the visible button.
  const radios = {};
  let levelRow = null, levelDesc = null; // the Difficulty row (not in Find) and the line under it
  let flagsRow = null;                   // the Flags beside answers row (Find and Name only)
  let namesRow = null;                   // the Country names on map row (the flag modes only)
  let countdownRow = null;               // the Time per country row (not in Match the flags)
  let flagHintRow = null;                // the Flag hint row (Find the country only)
  let uid = 0;
  for (const g of OPTION_GROUPS) {
    const set = doc.createElement('fieldset');
    const legend = doc.createElement('legend');
    legend.textContent = g.legend;
    const seg = doc.createElement('div');
    seg.className = 'seg';
    radios[g.key] = [];
    for (const [value, text] of g.choices) {
      const label = doc.createElement('label');
      const input = doc.createElement('input');
      input.type = 'radio';
      input.name = `opt-${g.key}`;
      input.value = value;
      input.id = `opt-${g.key}-${uid++}`;
      const span = doc.createElement('span');
      span.textContent = text;
      label.append(input, span);
      seg.append(label);
      radios[g.key].push(input);
    }
    set.append(legend, seg);
    if (g.key === 'showFlags') flagsRow = set;
    if (g.key === 'flagHint') flagHintRow = set;
    if (g.key === 'countdown') countdownRow = set;
    if (g.key === 'showNames') namesRow = set;
    if (g.key === 'level') {
      levelRow = doc.createElement('div');
      levelDesc = doc.createElement('p');
      levelDesc.className = 'opt-desc';
      levelRow.append(set, levelDesc);
      optGroups.append(levelRow);
    } else {
      optGroups.append(set);
    }
  }

  const readSettings = () => normaliseSettings({
    ...Object.fromEntries(OPTION_GROUPS.map((g) => {
      const checked = radios[g.key].find((r) => r.checked);
      return [g.key, checked ? g.parse(checked.value) : DEFAULT_SETTINGS[g.key]];
    })),
    mode: modeRadios.find((r) => r.checked)?.value ?? DEFAULT_SETTINGS.mode,
    region: regionSelect.value || null,
  });

  function renderSettings(settings) {
    current = settings;
    for (const r of modeRadios) r.checked = r.value === settings.mode;
    title.textContent = MODE_LABELS[settings.mode];
    const rows = settingsRows(settings.mode);
    levelRow.hidden = !rows.level;
    flagsRow.hidden = !rows.flags;
    namesRow.hidden = !rows.names;
    flagHintRow.hidden = !rows.flagHint;
    countdownRow.hidden = !rows.countdown;
    levelDesc.textContent = LEVEL_DESCRIPTIONS[settings.mode]?.[settings.level] ?? LEVEL_DESCRIPTIONS.name[settings.level];
    for (const g of OPTION_GROUPS) for (const r of radios[g.key]) r.checked = r.value === g.value(settings[g.key]);
    regionSelect.value = settings.region ?? '';
    optSummary.textContent = `Options: ${describeSettings(settings, regionCounts.get(settings.region) ?? totalCountries, totalCountries)}`;
    intro.textContent = introText(settings.mode, settings.maxTries);
    bestEl.textContent = bestLine(bests, settings, regionCounts.get(settings.region) ?? totalCountries);
    const weak = weakCount(settings);
    practice.hidden = weak < 1;
    practice.textContent = `Practise your weakest ${weak}`;
  }

  const onOptionChange = () => {
    const settings = readSettings();
    renderSettings(settings);
    onSettingsChange?.(settings);
  };
  optGroups.addEventListener('change', onOptionChange);
  modeBox.addEventListener('change', onOptionChange);

  // --- Name the country: the answer controls (Easy buttons, Medium list, Hard text box) ---
  let level = null;           // 'easy' | 'medium' | 'hard' in a Name or Name the flag game, else null
  let flagGrid = false;       // Pick the flag
  let pickFn = null;          // (id) => void, for Easy and Medium
  let guessFn = null;         // (text) => void, for Hard
  let locked = false;
  let listCountries = [];     // the Medium list's countries
  let listKey = '';
  let listTable;             // alternative spellings for the Medium filter (undefined: the country table)
  const rows = new Map();     // id → <li>
  const tried = new Set();
  let activeId = null;

  const selectable = (li) => !li.hidden && !tried.has(li.dataset.id);
  const selectableRows = () => [...list.children].filter(selectable);
  const firstSelectable = () => selectableRows()[0]?.dataset.id ?? null;
  const answerButtons = () => [...easyBox.children, ...flagsBox.children]; // Easy's buttons and Pick the flag's

  function setActive(id) {
    activeId = id;
    for (const [rid, li] of rows) {
      const on = rid === id;
      li.classList.toggle('active', on);
      li.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    if (id && rows.get(id)) {
      filter.setAttribute('aria-activedescendant', rows.get(id).id);
      rows.get(id).scrollIntoView?.({ block: 'nearest' });
    } else {
      filter.removeAttribute('aria-activedescendant');
    }
  }

  // Rows are built once; typing only hides and shows them.
  function applyFilter() {
    const hits = new Set(filterCountries(filter.value, listCountries, listTable).map((c) => c.id));
    for (const [id, li] of rows) li.hidden = !hits.has(id);
    emptyNote.hidden = hits.size > 0;
    list.hidden = hits.size === 0;
    setActive(firstSelectable());
  }

  function moveActive(delta) {
    const ids = selectableRows().map((li) => li.dataset.id);
    if (!ids.length) return;
    const i = ids.indexOf(activeId);
    setActive(ids[Math.min(ids.length - 1, Math.max(0, i < 0 ? 0 : i + delta))]);
  }

  filter.addEventListener('input', applyFilter);
  filter.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation(); // Enter also means Next elsewhere
      if (!locked && activeId) pickFn?.(activeId);
    }
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the filter box
  list.addEventListener('click', (e) => {
    const li = e.target.closest?.('li');
    if (li && !locked && !tried.has(li.dataset.id)) pickFn?.(li.dataset.id);
  });

  hardForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (locked || !textInput.value.trim()) return;
    guessFn?.(textInput.value);
  });

  // Keys 1–4 pick in Easy, and 1–8 in Pick the flag, unless focus is in a text field.
  doc.addEventListener('keydown', (e) => {
    const keyed = level === 'easy' ? easyBox : flagGrid ? flagsBox : null;
    if (!keyed || panel.hidden || answer.hidden || locked || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
    const button = keyed.children['12345678'.indexOf(e.key)];
    if (!button || button.disabled) return;
    e.preventDefault();
    button.click();
  });

  function clearAnswer() {
    textInput.value = '';
    filter.value = '';
    if (level === 'medium') { applyFilter(); list.scrollTop = 0; }
  }

  // An answer button numbered from 1 (keys 1–8 press it), holding `content`.
  function numberedButton(i, id, content) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.dataset.id = id;
    const k = doc.createElement('kbd');
    k.textContent = String(i + 1);
    b.append(k, content);
    b.onclick = () => { if (!locked && !b.disabled) pickFn?.(id); };
    return b;
  }

  // Forgets the wrong picks of the last country.
  function clearTried() {
    tried.clear();
    for (const li of rows.values()) { li.classList.remove('tried'); li.removeAttribute('aria-disabled'); }
    for (const b of answerButtons()) b.classList.remove('tried');
  }

  const setLocked = (value) => {
    locked = value;
    filter.disabled = value;
    textInput.disabled = value;
    guessBtn.disabled = value;
    list.classList.toggle('locked', value);
    for (const b of answerButtons()) b.disabled = value || b.classList.contains('tried');
  };

  // Enter triggers Next from anywhere (a focused Next button already does it natively).
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && onNext && !next.hidden && doc.activeElement !== next) {
      e.preventDefault();
      next.click();
    }
  });
  next.addEventListener('click', () => onNext?.());

  function showPanel() {
    overlay.hidden = true;
    panel.hidden = false;
  }
  const closeOverlay = (fn) => () => { showPanel(); fn?.(); };

  return {
    // saved: { mode, found, missed, total, elapsedMs, timer } shows Continue / New game instead of Play (timer false hides the time).
    // settings / onSettingsChange drive the Options disclosure, which applies to Play and New game only.
    // regionOptions: regionOptions(countries), the choices for the Region select.
    showStart({ settings = DEFAULT_SETTINGS, totalCountries: total = 0, regionOptions = [], onSettingsChange: onChange, bests: standing = {}, practiceCount: countWeak = () => 0, onPractice, onStats, onPlay, saved = null, onContinue, onNewGame } = {}) {
      totalCountries = total;
      onSettingsChange = onChange ?? null;
      options.open = false;
      bests = standing;
      weakCount = countWeak;
      fillRegionSelect(regionOptions);
      renderSettings(normaliseSettings(settings));
      panel.hidden = true;
      overlay.hidden = false;
      intro.hidden = !!saved;
      play.hidden = !!saved;
      savedLine.hidden = !saved;
      cont.hidden = !saved;
      fresh.hidden = !saved;
      play.onclick = closeOverlay(onPlay);
      cont.onclick = closeOverlay(onContinue);
      fresh.onclick = closeOverlay(onNewGame);
      practice.onclick = closeOverlay(onPractice);
      statsBtn.onclick = () => onStats?.();
      if (saved) {
        savedLine.textContent = formatSavedLine(saved);
        cont.focus();
      } else {
        play.focus();
      }
    },
    // The stats changed under an open card (a reset): the best line and the Practise count follow.
    refreshStart({ bests: standing, practiceCount: countWeak }) {
      bests = standing;
      weakCount = countWeak;
      if (current) renderSettings(current);
    },
    // Focus goes back to the card's Stats button, e.g. after the Stats panel closes.
    focusStart() {
      statsBtn.focus();
    },
    get overlayOpen() { return !overlay.hidden; },
    // Shows the game panel without the start card (a review starts from the end screen). The start overlay is already closed then.
    show: showPanel,
    hide() {
      onNext = null;
      panel.hidden = true;
      panel.classList.remove('gp-wide');
    },
    onSkip(fn) { skip.onclick = fn; },
    // With a flag url (Find with the flag hint) the flag sits before the name; its alt is empty because the name is right beside it.
    setPrompt(name, flagUrl = null) {
      if (!flagUrl) { prompt.textContent = name; return; }
      prompt.replaceChildren(buildFlagImg(doc, { url: flagUrl, alt: '', className: 'gp-prompt-flag' }), name);
    },
    // Find shows the country's name in the prompt; the other modes dock the panel at the side with their answer controls (see modeUi).
    setMode(mode, lvl = 'medium') {
      const ui = modeUi(mode, lvl);
      level = ui.easy ? 'easy' : ui.medium ? 'medium' : ui.hard ? 'hard' : null;
      const noun = mode === 'capital-name' ? 'capital' : 'country'; // what the answer controls ask for
      $('gp-filter-label').textContent = $('gp-text-label').textContent = noun === 'capital' ? 'Capital' : 'Country';
      easyBox.setAttribute('aria-label', `Choose the ${noun}`);
      list.setAttribute('aria-label', noun === 'capital' ? 'Capitals' : 'Countries');
      emptyNote.textContent = `No ${noun} matches`;
      textInput.placeholder = noun === 'capital' ? 'Type the capital' : 'Type the name';
      flagGrid = ui.flagGrid;
      label.textContent = ui.label;
      prompt.hidden = !ui.prompt;
      panel.classList.toggle('gp-side', ui.side);
      panel.classList.toggle('gp-wide', ui.wide);
      answer.hidden = !ui.answer;
      flagQuestion.hidden = true;
      flagQuestion.replaceChildren();
      flagsBox.hidden = !ui.flagGrid;
      flagsBox.replaceChildren();
      trayBox.hidden = !ui.tray;
      trayBox.replaceChildren();
      trayHandlers = {};
      easyBox.hidden = !ui.easy;
      mediumBox.hidden = !ui.medium;
      hardForm.hidden = !ui.hard;
      pickFn = null;
      guessFn = null;
      setLocked(false);
    },
    // Match the flags: [{ id, url }] in the tray, the selected id (or null), and { onSelect(id), onDrop(id, clientX, clientY) }.
    setTray(items, selectedId = null, handlers = trayHandlers) {
      trayHandlers = handlers;
      tray.render(items, selectedId);
    },
    setTraySelected(id) { tray.setSelected(id); },
    // Name the flag: the flag to identify, filling the panel width. null hides it.
    setFlagQuestion(url) {
      flagQuestion.hidden = !url;
      flagQuestion.replaceChildren(...(url ? [buildFlagImg(doc, questionFlagProps(url))] : []));
    },
    // Pick the flag: [{ id, url }] in display order, in a 2 × 2 grid (4 flags) or 4 × 2 (more). Buttons are numbered, never named.
    setFlagChoices(choices, onPick) {
      pickFn = onPick;
      flagsBox.classList.toggle('gp-flags-many', choices.length > 4);
      flagsBox.replaceChildren(...choices.map(({ id, url }, i) => {
        const box = doc.createElement('span');
        box.className = 'gp-flag-box';
        box.append(buildFlagImg(doc, { url }));
        const b = numberedButton(i, id, box);
        b.setAttribute('aria-label', `Flag ${i + 1}`);
        return b;
      }));
      setLocked(false);
    },
    // Easy: [{ id, name }] in display order, as buttons numbered from 1.
    setChoices(choices, onPick) {
      pickFn = onPick;
      easyBox.replaceChildren(...choices.map(({ id, name }, i) => {
        const text = doc.createElement('span');
        text.textContent = name;
        return numberedButton(i, id, text);
      }));
      setLocked(false);
    },
    // Medium: every country, alphabetical, built once (a new list rebuilds the rows).
    // `table`: the alt-spelling table to filter with (capitals pass theirs; default the country names').
    setCountryList(countries, onPick, table) {
      pickFn = onPick;
      const key = countries.map((c) => `${c.id}:${c.name}`).join();
      if (key !== listKey || table !== listTable) {
        listKey = key;
        listCountries = countries;
        listTable = table;
        rows.clear();
        list.replaceChildren(...filterCountries('', countries, table).map((c) => {
          const li = doc.createElement('li');
          li.id = `gp-opt-${c.id}`;
          li.dataset.id = c.id;
          li.setAttribute('role', 'option');
          li.textContent = c.name;
          rows.set(c.id, li);
          return li;
        }));
      }
      clearTried();
      clearAnswer();
    },
    // Hard: fn(text) when the player presses Enter or Guess.
    onGuess(fn) { guessFn = fn; },
    // A wrong country: its Easy button or Medium row is struck through and disabled.
    markTried(id) {
      tried.add(id);
      const b = answerButtons().find((x) => x.dataset.id === id);
      if (b) { b.classList.add('tried'); b.disabled = true; }
      const li = rows.get(id);
      if (li) { li.classList.add('tried'); li.setAttribute('aria-disabled', 'true'); if (activeId === id) setActive(firstSelectable()); }
    },
    // Empties the typed text and the filter (the list goes back to the top).
    clearAnswer,
    // A new country: forget the wrong picks, unlock and clear.
    resetAnswer() {
      clearTried();
      setLocked(false);
      clearAnswer();
    },
    // Locks every answer control (a revealed country waiting for Next).
    lockAnswer() { setLocked(true); },
    focusAnswer() {
      if (locked || panel.hidden) return;
      if (!trayBox.hidden) tray.focusFirst();
      else if (flagGrid) [...flagsBox.children].find((b) => !b.disabled)?.focus();
      else if (level === 'easy') [...easyBox.children].find((b) => !b.disabled)?.focus();
      else if (level === 'medium') filter.focus();
      else if (level === 'hard') textInput.focus();
    },
    // Rebuilds the dots when max changes, then fills `left` of them.
    setTries(left, max = 3) {
      if (tries.children.length !== max) tries.replaceChildren(...Array.from({ length: max }, () => doc.createElement('i')));
      [...tries.children].forEach((dot, i) => dot.classList.toggle('on', i < left));
      tries.setAttribute('aria-label', `${triesText(left)} left`);
    },
    // `flag` is { url, alt } (see formatAnswer): a small flag after the text.
    setMessage(text = '', kind = '', flag = null) {
      message.replaceChildren(text, ...(flag ? [buildFlagImg(doc, flag)] : []));
      if (kind) message.dataset.kind = kind;
      else delete message.dataset.kind;
    },
    setHint(text) {
      hint.hidden = !text;
      hint.querySelector('span').textContent = text ?? '';
    },
    setStats(stats, ms) {
      counts.textContent = formatStats(stats);
      if (ms != null) time.textContent = formatTime(ms);
    },
    setTime(ms) {
      const t = formatTime(ms);
      if (time.textContent !== t) time.textContent = t;
    },
    setPaused(paused) { time.classList.toggle('paused', paused); },
    setTimerVisible(visible) { timeWrap.hidden = !visible; },
    // The per-country countdown: { remainingMs, totalMs } shows the bar and seconds, null hides them. Screen readers are told at
    // 10 s and 5 s left (the time's-up message covers zero), not every second.
    setCountdown(state) {
      cdBox.hidden = !state;
      if (!state) { cdAnnounced.clear(); return; }
      const v = countdownView(state.remainingMs, state.totalMs, reducedMotion());
      cdFill.style.width = `${Math.round(v.fill * 1000) / 10}%`;
      cdSecs.textContent = String(v.secs);
      cdBox.classList.toggle('low', v.low);
      if (state.remainingMs >= state.totalMs) cdAnnounced.clear(); // a fresh countdown
      let say = null;
      for (const at of [10, 5]) {
        if (v.secs <= at && v.secs > 0 && state.totalMs > at * 1000 && !cdAnnounced.has(at)) { cdAnnounced.add(at); say = `${v.secs} seconds left`; }
      }
      if (say) cdLive.textContent = say;
    },
    showNext(fn) {
      onNext = fn;
      skip.hidden = true;
      next.hidden = false;
      next.focus();
    },
    hideNext() {
      onNext = null;
      next.hidden = true;
      skip.hidden = false;
    },
  };
}
