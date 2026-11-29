// Country names for typing and filtering: alternative names, normalising, matching and the Medium list filter. Pure, no DOM.
// ALT_NAMES holds common English short forms, abbreviations and former names (no endonyms: no Deutschland, no Nippon); tweak freely: ids are the ids in data/countries.json. The tests check rules, not fixed lists.

export const ALT_NAMES = {
  CIV: ['Ivory Coast'],
  CZE: ['Czech Republic'],
  COD: ['DR Congo', 'DRC', 'Congo-Kinshasa', 'Zaire', 'Democratic Republic of Congo'],
  COG: ['Congo-Brazzaville', 'Congo Republic', 'Republic of Congo'],
  GBR: ['UK', 'Great Britain', 'Britain', 'United Kingdom of Great Britain and Northern Ireland'],
  USA: ['USA', 'US', 'United States of America', 'America'],
  VAT: ['Holy See', 'Vatican'],
  SWZ: ['Swaziland'],
  TLS: ['East Timor'],
  MKD: ['Macedonia'],
  MMR: ['Burma'],
  CPV: ['Cape Verde'],
  TUR: ['Türkiye'],
  NLD: ['Holland'],
  ARE: ['UAE'],
  KOR: ['Republic of Korea', 'ROK'],
  PRK: ['DPRK'],
  RUS: ['Russian Federation'],
  CAF: ['CAR'],
  BIH: ['Bosnia', 'Bosnia-Herzegovina'],
  FSM: ['Federated States of Micronesia'],
  PSX: ['State of Palestine', 'Palestinian Territories'],
  VNM: ['Viet Nam'],
  BRN: ['Brunei Darussalam'],
  IRL: ['Republic of Ireland'],
  ATG: ['Antigua'],
  IRN: ['Persia'],
  LKA: ['Ceylon'],
  THA: ['Siam'],
  LAO: ['Lao PDR'],
  KNA: ['St Kitts'],
  VCT: ['St Vincent'],
  TTO: ['Trinidad'],
  STP: ['Sao Tome'],
  PNG: ['PNG'],
  TWN: ['Republic of China', 'ROC'],
  KOS: ['Kosova'],
  MHL: ['Marshalls'],
  BLR: ['Belorussia'],
};

// Normalised text that names more than one country → their ids. "Which one?" in Hard.
export const AMBIGUOUS = {
  congo: ['COG', 'COD'],
  korea: ['KOR', 'PRK'],
};

// 'São Tomé & Príncipe' → 'sao tome and principe'
export function normaliseName(str) {
  return String(str ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .split(' ').map((w) => (w === 'st' ? 'saint' : w)).join(' ')
    .replace(/^the /, '');
}

// Typos allowed in a name: none for under 5 letters, 1 for 5–9, 2 for 10+.
export function allowedEdits(name) {
  const n = name.length;
  return n < 5 ? 0 : n < 10 ? 1 : 2;
}

// Damerau–Levenshtein distance (adjacent swaps count as one edit).
export function editDistance(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[m][n];
}

// Every name (display, data altNames, table) of every country, normalised.
const indexCache = new WeakMap();
function nameIndex(countries, table) {
  let byTable = indexCache.get(countries);
  if (!byTable) indexCache.set(countries, (byTable = new WeakMap()));
  let index = byTable.get(table);
  if (!index) {
    index = [];
    for (const c of countries) {
      const names = [c.name, ...(c.altNames ?? []), ...(table[c.id] ?? [])];
      for (const name of new Set(names.map(normaliseName))) if (name) index.push({ norm: name, id: c.id });
    }
    byTable.set(table, index);
  }
  return index;
}

const ids = (set) => [...set];

// Hard: what did the player type? → { type: 'match', id } | { type: 'ambiguous', ids } | { type: 'unknown' }
export function matchCountry(text, countries, table = ALT_NAMES) {
  const n = normaliseName(text);
  if (!n) return { type: 'unknown' };
  const index = nameIndex(countries, table);
  const known = new Set(countries.map((c) => c.id));

  // 1. An exact name always means that country.
  const exact = new Set(index.filter((e) => e.norm === n).map((e) => e.id));
  if (exact.size === 1) return { type: 'match', id: ids(exact)[0] };
  if (exact.size > 1) return { type: 'ambiguous', ids: ids(exact) };

  // 2. Names that fit several countries.
  const amb = (AMBIGUOUS[n] ?? []).filter((id) => known.has(id));
  if (amb.length > 1) return { type: 'ambiguous', ids: amb };
  if (amb.length === 1) return { type: 'match', id: amb[0] };

  // 3. Typos: closest name within its allowance. Ties on distance go to the name it is relatively closest to
  //    (Nigera is 1 edit from Niger and from Nigeria, but Nigeria is the longer name). Still tied → ambiguous.
  let best = null;
  let found = new Set();
  for (const { norm, id } of index) {
    const d = editDistance(n, norm);
    if (d > allowedEdits(norm)) continue;
    const rel = d / norm.length;
    if (!best || d < best.d || (d === best.d && rel < best.rel - 1e-9)) {
      best = { d, rel };
      found = new Set([id]);
    } else if (d === best.d && Math.abs(rel - best.rel) <= 1e-9) found.add(id);
  }
  if (found.size === 1) return { type: 'match', id: ids(found)[0] };
  if (found.size > 1) return { type: 'ambiguous', ids: ids(found) };
  return { type: 'unknown' };
}

// Medium: countries whose name or an alternative name contains the text, alphabetical by display name.
export function filterCountries(text, countries, table = ALT_NAMES) {
  const n = normaliseName(text);
  const sorted = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (!n) return sorted(countries);
  const hits = new Set(nameIndex(countries, table).filter((e) => e.norm.includes(n)).map((e) => e.id));
  return sorted(countries.filter((c) => hits.has(c.id)));
}
