// The game's data files, loaded once for the tests.
import { readFileSync } from 'node:fs';

export const readJson = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));

export const countryData = readJson('data/countries.json'); // { countries, territories }
export const { countries } = countryData;
export const { capitals } = readJson('data/capitals.json');
export const country = (id) => countries.find((c) => c.id === id);
