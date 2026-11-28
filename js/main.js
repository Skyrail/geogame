import equalEarth from './map/projections/equal-earth.js';
import { renderMap, setCountryState } from './map/render.js';

const svg = document.getElementById('map');
const res = await fetch('data/countries.json');
if (!res.ok) throw new Error(`Failed to load countries.json: ${res.status}`);
const { countries, territories } = await res.json();
renderMap(svg, countries, equalEarth, territories);

// Temporary hover wiring; moves into input-mouse.js in a later step.
let hovered = null;
svg.addEventListener('pointerover', (e) => {
  const id = e.target.closest?.('.countries [data-id]')?.dataset.id;
  if (!id || id === hovered) return;
  if (hovered) setCountryState(svg, hovered, null);
  hovered = id;
  setCountryState(svg, id, 'hover');
});
svg.addEventListener('pointerleave', () => {
  if (hovered) setCountryState(svg, hovered, null);
  hovered = null;
});
