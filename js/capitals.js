// Capitals: names, accepted answers and stand-in entries so typing and filtering can reuse js/names.js. Pure, no DOM.
// data/capitals.json: { capitals: { [countryId]: { name, lonLat: [lon, lat], also: [names] } } }

export const CAPITAL_ALT_NAMES = {}; // reserved for spellings beyond `also` (kept empty: the data's `also` covers them)

export const capitalName = (capitals, id) => capitals[id]?.name ?? null;
export const capitalLonLat = (capitals, id) => capitals[id]?.lonLat ?? null;

// Every name accepted as the answer for a country, primary first.
export function capitalAnswers(capitals, id) {
  const c = capitals[id];
  return c ? [c.name, ...c.also] : [];
}

// One stand-in per country, shaped like a country so matchCountry / filterCountries work on capital names.
// The id is the owning country's id; `name` is the primary capital, `altNames` the other accepted names.
export function capitalEntries(capitals, countries) {
  return countries.filter((c) => capitals[c.id]).map((c) => ({ id: c.id, name: capitals[c.id].name, altNames: capitals[c.id].also }));
}

// Did the player's typed answer name a capital of this country? A result that is ambiguous between several countries still
// counts when the target is one of them (Jerusalem is accepted for both Israel and Palestine).
export function isCapitalAnswer(result, id) {
  return result.type === 'match' ? result.id === id : result.type === 'ambiguous' && result.ids.includes(id);
}
