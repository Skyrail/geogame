// Regions and continents. The only place that names them: edit the tables below to merge, split, rename or move a region.
// Everything else (dropdown, counts, grey-out, summary text, camera) is computed from these tables and the country data.
// Pure: no DOM, no storage.

export const CONTINENTS = [
  { id: 'africa', label: 'Africa' },
  { id: 'americas', label: 'Americas' },
  { id: 'asia', label: 'Asia' },
  { id: 'europe', label: 'Europe' },
  { id: 'oceania', label: 'Oceania' },
];

// Order here = order in the dropdown (within each continent). `subregions` are UN subregion names as in data/countries.json.
// Ids are saved in prefs and games: keep them when you only mean to rename (labels are free text).
export const REGIONS = [
  { id: 'eastern-africa', label: 'Eastern Africa', continent: 'africa', subregions: ['Eastern Africa'] },
  { id: 'western-africa', label: 'Western Africa', continent: 'africa', subregions: ['Western Africa'] },
  { id: 'middle-southern-africa', label: 'Middle & Southern Africa', continent: 'africa', subregions: ['Middle Africa', 'Southern Africa'] },
  { id: 'northern-africa', label: 'Northern Africa', continent: 'africa', subregions: ['Northern Africa'] },
  { id: 'caribbean', label: 'Caribbean', continent: 'americas', subregions: ['Caribbean'] },
  { id: 'south-america', label: 'South America', continent: 'americas', subregions: ['South America'] },
  { id: 'north-central-america', label: 'North & Central America', continent: 'americas', subregions: ['Northern America', 'Central America'] },
  { id: 'western-asia', label: 'Western Asia', continent: 'asia', subregions: ['Western Asia'] },
  { id: 'central-southern-asia', label: 'Central & Southern Asia', continent: 'asia', subregions: ['Central Asia', 'Southern Asia'] },
  { id: 'south-eastern-asia', label: 'South-Eastern Asia', continent: 'asia', subregions: ['South-Eastern Asia'] },
  { id: 'eastern-asia', label: 'Eastern Asia', continent: 'asia', subregions: ['Eastern Asia'] },
  { id: 'southern-europe', label: 'Southern Europe', continent: 'europe', subregions: ['Southern Europe'] },
  { id: 'eastern-europe', label: 'Eastern Europe', continent: 'europe', subregions: ['Eastern Europe'] },
  { id: 'northern-europe', label: 'Northern Europe', continent: 'europe', subregions: ['Northern Europe'] },
  { id: 'western-europe', label: 'Western Europe', continent: 'europe', subregions: ['Western Europe'] },
  { id: 'micronesia-polynesia', label: 'Micronesia & Polynesia', continent: 'oceania', subregions: ['Micronesia', 'Polynesia'] },
  { id: 'australasia-melanesia', label: 'Australasia & Melanesia', continent: 'oceania', subregions: ['Australia and New Zealand', 'Melanesia'] },
];

// Countries whose continent differs from their region's continent (country id → continent id). Their region is unchanged.
export const CONTINENT_OVERRIDES = { CYP: 'europe', GEO: 'europe', ARM: 'europe', AZE: 'europe' };

export const DEFAULT_TABLE = { continents: CONTINENTS, regions: REGIONS, overrides: CONTINENT_OVERRIDES };

// Every valid choice (besides null = World): continent ids and region ids.
export const regionIds = (table = DEFAULT_TABLE) => [...table.continents.map((c) => c.id), ...table.regions.map((r) => r.id)];
export const REGION_IDS = regionIds();

// → region id (via the country's UN subregion), or null if no region holds that subregion.
export function regionOf(country, table = DEFAULT_TABLE) {
  return table.regions.find((r) => r.subregions.includes(country.subregion))?.id ?? null;
}

// → continent id: the override first, else the continent of the country's region (null if neither).
export function continentOf(country, table = DEFAULT_TABLE) {
  if (Object.hasOwn(table.overrides, country.id)) return table.overrides[country.id];
  const region = table.regions.find((r) => r.id === regionOf(country, table));
  return region?.continent ?? null;
}

// → [{ id, label, kind: 'continent' | 'region', continent, count }] in dropdown order:
// the continents, then the regions grouped by continent (continent order, then table order).
export function regionOptions(countries, table = DEFAULT_TABLE) {
  const out = table.continents.map((c) => ({
    id: c.id, label: c.label, kind: 'continent', continent: c.id, count: countriesInRegion(countries, c.id, table).length,
  }));
  for (const c of table.continents) {
    for (const r of table.regions.filter((x) => x.continent === c.id)) {
      out.push({ id: r.id, label: r.label, kind: 'region', continent: c.id, count: countriesInRegion(countries, r.id, table).length });
    }
  }
  return out;
}

// → the countries in a continent or region. Everything for null or an unknown id (World).
export function countriesInRegion(countries, id, table = DEFAULT_TABLE) {
  if (table.continents.some((c) => c.id === id)) return countries.filter((c) => continentOf(c, table) === id);
  if (table.regions.some((r) => r.id === id)) return countries.filter((c) => regionOf(c, table) === id);
  return countries;
}

// The pool a continued game is played over: the region's countries plus any saved order ids that aren't in it (the region table
// may have changed since the save). `all` stays the caller's full list. World → `countries` itself.
export function restorePool(countries, id, extraIds = [], table = DEFAULT_TABLE) {
  const pool = countriesInRegion(countries, id, table);
  if (pool === countries || !Array.isArray(extraIds)) return pool;
  const have = new Set(pool.map((c) => c.id));
  const extra = countries.filter((c) => extraIds.includes(c.id) && !have.has(c.id));
  return extra.length ? [...pool, ...extra] : pool;
}

// → 'Europe', 'Western Africa', or 'World' for null or an unknown id.
export function regionLabel(id, table = DEFAULT_TABLE) {
  return [...table.continents, ...table.regions].find((x) => x.id === id)?.label ?? 'World';
}

// True when the choice's countries span more than one UN subregion, i.e. the subregion hint tells them apart.
export function hasMixedSubregions(countries, id, table = DEFAULT_TABLE) {
  return new Set(countriesInRegion(countries, id, table).map((c) => c.subregion)).size > 1;
}
