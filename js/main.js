import equalEarth from './map/projections/equal-earth.js';
import { renderMap } from './map/render.js';

const svg = document.getElementById('map');
const res = await fetch('data/countries.json');
if (!res.ok) throw new Error(`Failed to load countries.json: ${res.status}`);
const { countries, territories } = await res.json();
renderMap(svg, countries, equalEarth, territories);
