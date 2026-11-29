// Explore (M22): browsing the map with no questions. Pure, no DOM or storage. Explore is not a game mode: its few options live in the
// prefs as `explore` and never touch settings, saves, bests or stats.

import { REGION_IDS, regionOf, continentOf, regionLabel } from './regions.js';
import { nearestCountries } from './geo/nearby.js';
import { ALT_NAMES } from './names.js';

export const NEARBY_COUNT = 4;
// region: null = World, else a continent or region id (kept apart from the game Region). names: country-name labels. capitals: a dot for every capital.
export const DEFAULT_EXPLORE = { region: null, names: true, capitals: false };

// Anything → a complete, valid { region, names, capitals }. A bad or unknown value falls back to its default.
export function normaliseExplorePrefs(raw) {
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_EXPLORE;
  return {
    region: REGION_IDS.includes(r.region) ? r.region : d.region,
    names: typeof r.names === 'boolean' ? r.names : d.names,
    capitals: typeof r.capitals === 'boolean' ? r.capitals : d.capitals,
  };
}

// Is this the default (so it need not be stored)?
export const isDefaultExplore = (e) => {
  const n = normaliseExplorePrefs(e);
  return n.region === DEFAULT_EXPLORE.region && n.names === DEFAULT_EXPLORE.names && n.capitals === DEFAULT_EXPLORE.capitals;
};

// 'Western Africa · Africa' (just 'Europe' when the region is the continent's own name, or '' when it has neither).
export function regionLine(country) {
  const region = regionOf(country), continent = continentOf(country);
  const parts = [region && regionLabel(region), continent && regionLabel(continent)].filter(Boolean);
  return [...new Set(parts)].join(' · ');
}

// What the country card shows: { id (the flag's country), name, altNames (data altNames plus names.js's accepted short forms), capital (name or null), capitalLonLat, regionId (the
// country's own region of the 17, or null), regionLine, nearby: [{ id, name }] }. `capitals` is capitals.json's table; `pool` the
// countries nearby ones are drawn from (the region being explored); nearby are nearest first, never the country itself.
export function exploreCard(country, { capitals = {}, pool = [], nearestFn = nearestCountries, count = NEARBY_COUNT, altTable = ALT_NAMES } = {}) {
  const cap = capitals[country.id] ?? null;
  return {
    id: country.id,
    name: country.name,
    altNames: [...new Set([...(country.altNames ?? []), ...(altTable[country.id] ?? [])])].filter((n) => n !== country.name), // the data's and the accepted short forms
    capital: cap?.name ?? null,
    capitalLonLat: cap?.lonLat ?? null,
    regionId: regionOf(country),
    regionLine: regionLine(country),
    nearby: nearestFn(country, pool.filter((c) => c.id !== country.id), count).map((c) => ({ id: c.id, name: c.name })),
  };
}
