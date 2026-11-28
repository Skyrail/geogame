// Flag helpers: where a flag file lives, and which flags look alike. Pure, no DOM.

// …/flags/ml.svg for Mali. Resolved against this module, not the page, so the flags follow the code
// into a release build's versioned folder (M16) and the site still works from any folder.
export function flagUrl(country) {
  return new URL(`../flags/${country.iso2.toLowerCase()}.svg`, import.meta.url).href;
}

// Groups of flags that are easy to mix up. Hand-written and starter-sized: add freely, and
// every listed id must be a country id (tests/flags.test.mjs checks). A country in two groups
// gets both groups' look-alikes.
export const SIMILAR_GROUPS = [
  ['ROU', 'TCD', 'AND'],                 // blue-yellow-red verticals
  ['IDN', 'MCO', 'POL'],                 // red and white
  ['IRL', 'CIV', 'ITA'],                 // green, white and orange / red verticals
  ['NLD', 'LUX', 'RUS'],                 // red, white and blue horizontals
  ['AUS', 'NZL'],                        // Southern Cross on blue
  ['NOR', 'ISL', 'FIN', 'SWE', 'DNK'],   // Nordic crosses
  ['VEN', 'COL', 'ECU'],                 // yellow, blue and red
  ['MLI', 'GIN', 'SEN'],                 // red, yellow and green verticals
  ['SVK', 'SVN', 'RUS'],                 // white, blue and red with a shield
  ['AUT', 'LVA', 'LBN'],                 // red and white
  ['YEM', 'SYR', 'IRQ', 'EGY', 'SDN'],   // Pan-Arab red, white and black
  ['BOL', 'GHA'],                        // red, yellow and green horizontals
];

// id → [look-alike ids], built from the groups (mutual, deduplicated, in group order).
export function buildSimilarTable(groups) {
  const table = {};
  for (const group of groups) {
    for (const id of group) {
      const list = table[id] ?? (table[id] = []);
      for (const other of group) if (other !== id && !list.includes(other)) list.push(other);
    }
  }
  return table;
}

export const SIMILAR_FLAGS = buildSimilarTable(SIMILAR_GROUPS);

// Up to n look-alike ids for `id`, in table order, never including `id` itself.
export function similarFlags(id, n, table = SIMILAR_FLAGS) {
  const list = Array.isArray(table[id]) ? table[id] : [];
  const out = [];
  for (const other of list) {
    if (out.length >= n) break;
    if (other !== id && !out.includes(other)) out.push(other);
  }
  return out;
}
