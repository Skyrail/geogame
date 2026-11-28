// Game panel and start overlay. Plain DOM setters, no game or map logic.

import { formatTime } from '../timer.js';
import { DEFAULT_SETTINGS, TRIES_OPTIONS, COUNT_OPTIONS, normaliseSettings, describeSettings } from '../settings.js';

export function formatKm(km) {
  if (km == null) return 'Not that one';
  if (km < 1) return 'under 1 km out';
  return `${Math.round(km).toLocaleString('en-GB')} km out`;
}

// '87 / 198 found · 4 missed', plus ' · 12:34' when a time is given.
export function formatStats({ found, missed, total }, ms) {
  const counts = `${found} / ${total} found · ${missed} missed`;
  return ms == null ? counts : `${counts} · ${formatTime(ms)}`;
}

// 'Click each country as its name appears. 3 tries each.' ('1 try each.' for 1)
export const introText = (maxTries) => `Click each country as its name appears. ${maxTries === 1 ? '1 try' : `${maxTries} tries`} each.`;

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
const OPTION_GROUPS = [
  { key: 'count', legend: 'Countries', choices: COUNT_OPTIONS.map((v) => [v === null ? 'all' : String(v), v === null ? 'All' : String(v)]), parse: (v) => (v === 'all' ? null : Number(v)), value: (v) => (v === null ? 'all' : String(v)) },
  { key: 'maxTries', legend: 'Tries', choices: TRIES_OPTIONS.map((v) => [String(v), String(v)]), parse: Number, value: String },
  { key: 'timer', legend: 'Timer', choices: [['on', 'On'], ['off', 'Off']], parse: (v) => v === 'on', value: (v) => (v ? 'on' : 'off') },
];

export function initGamePanel(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const panel = $('game-panel'), overlay = $('start-overlay');
  const prompt = $('gp-prompt'), tries = $('gp-tries'), hint = $('gp-hint'), message = $('gp-message');
  const counts = $('gp-counts'), time = $('gp-time'), timeWrap = $('gp-time-wrap');
  const skip = $('gp-skip'), next = $('gp-next');
  const play = $('start-play'), cont = $('start-continue'), fresh = $('start-new');
  const intro = $('start-intro'), savedLine = $('start-saved');
  const options = $('start-options'), optSummary = $('opt-summary'), optGroups = $('opt-groups');
  let onNext = null;
  let onSettingsChange = null;
  let totalCountries = 0;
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

  // Segmented controls: a fieldset per option, native radios (arrow keys, focus) with the label as the visible button.
  const radios = {};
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
    optGroups.append(set);
  }

  const readSettings = () => normaliseSettings({
    ...Object.fromEntries(OPTION_GROUPS.map((g) => {
      const checked = radios[g.key].find((r) => r.checked);
      return [g.key, checked ? g.parse(checked.value) : DEFAULT_SETTINGS[g.key]];
    })),
    region: regionSelect.value || null,
  });

  function renderSettings(settings) {
    for (const g of OPTION_GROUPS) for (const r of radios[g.key]) r.checked = r.value === g.value(settings[g.key]);
    regionSelect.value = settings.region ?? '';
    optSummary.textContent = `Options: ${describeSettings(settings, regionCounts.get(settings.region) ?? totalCountries, totalCountries)}`;
    intro.textContent = introText(settings.maxTries);
  }

  optGroups.addEventListener('change', () => {
    const settings = readSettings();
    renderSettings(settings);
    onSettingsChange?.(settings);
  });

  // Enter triggers Next from anywhere (a focused Next button already does it natively).
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && onNext && !next.hidden && doc.activeElement !== next) {
      e.preventDefault();
      next.click();
    }
  });
  next.addEventListener('click', () => onNext?.());

  function closeOverlay(fn) {
    return () => {
      overlay.hidden = true;
      panel.hidden = false;
      fn?.();
    };
  }

  return {
    // saved: { found, missed, total, elapsedMs, timer } shows Continue / New game instead of Play (timer false hides the time).
    // settings / onSettingsChange drive the Options disclosure, which applies to Play and New game only.
    // regionOptions: regionOptions(countries), the choices for the Region select.
    showStart({ settings = DEFAULT_SETTINGS, totalCountries: total = 0, regionOptions = [], onSettingsChange: onChange, onPlay, saved = null, onContinue, onNewGame } = {}) {
      totalCountries = total;
      onSettingsChange = onChange ?? null;
      options.open = false;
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
      if (saved) {
        savedLine.textContent = `Game in progress: ${formatStats(saved, saved.timer === false ? undefined : saved.elapsedMs)}`;
        cont.focus();
      } else {
        play.focus();
      }
    },
    get overlayOpen() { return !overlay.hidden; },
    hide() {
      onNext = null;
      panel.hidden = true;
    },
    onSkip(fn) { skip.onclick = fn; },
    setPrompt(name) {
      prompt.textContent = name;
    },
    // Rebuilds the dots when max changes, then fills `left` of them.
    setTries(left, max = 3) {
      if (tries.children.length !== max) tries.replaceChildren(...Array.from({ length: max }, () => doc.createElement('i')));
      [...tries.children].forEach((dot, i) => dot.classList.toggle('on', i < left));
      tries.setAttribute('aria-label', `${left} ${left === 1 ? 'try' : 'tries'} left`);
    },
    setMessage(text = '', kind = '') {
      message.textContent = text;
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
