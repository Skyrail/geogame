// countries.json → SVG. The projection is a parameter: { project([lon, lat]) → [x, y] }.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCALE = 100;
const r2 = (n) => Math.round(n * 100) / 100;

function pathData(polygons, project) {
  const parts = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      const cmds = ring.map((pt, i) => {
        const [x, y] = project(pt);
        return `${i ? 'L' : 'M'}${r2(x * SCALE)} ${r2(-y * SCALE)}`; // SVG y points down
      });
      parts.push(cmds.join('') + 'Z');
    }
  }
  return parts.join('');
}

function makeGroup(className, items, project) {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', className);
  for (const item of items) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('data-id', item.id);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', pathData(item.polygons, project));
    group.append(path); // no <title>: a tooltip would give the answer away
  }
  return group;
}

// `territories` (optional) are decorative: drawn underneath, never interactive.
// Classes, not ids, because the world group gets cloned for the east–west wrap.
export function renderMap(svg, countries, projection, territories = []) {
  const [maxX] = projection.project([180, 0]);
  const [, maxY] = projection.project([0, 90]);
  const w = maxX * SCALE, h = maxY * SCALE;
  svg.setAttribute('viewBox', `${r2(-w)} ${r2(-h)} ${r2(2 * w)} ${r2(2 * h)}`);
  svg.setAttribute('preserveAspectRatio', 'none'); // viewport.js always sets a viewBox with the client's aspect ratio
  svg.replaceChildren();

  const world = document.createElementNS(SVG_NS, 'g');
  world.setAttribute('class', 'world');
  world.append(
    makeGroup('territories', territories, projection.project),
    makeGroup('countries', countries, projection.project),
    makeGroup('microstates', [], projection.project),
  );
  svg.append(world);

  // Endless east–west wrap: copies at −W, 0 and +W. The viewport keeps the centre in the middle copy.
  const W = 2 * w;
  for (const dx of [-W, W]) {
    const copy = world.cloneNode(true);
    copy.setAttribute('transform', `translate(${r2(dx)} 0)`);
    svg.append(copy);
  }
  svg.querySelector('.world').setAttribute('transform', 'translate(0 0)');
  console.log(`Rendered ${countries.length} countries (+ ${territories.length} decorative territories)`);
  return { world, worldWidth: 2 * w, worldHeight: 2 * h };
}

// state: 'hover' | 'correct' | 'missed' | 'wrong' | null.
// Sets data-state on every country path and microstate circle with this id, in every world copy.
export function setCountryState(svg, id, state) {
  for (const el of svg.querySelectorAll('.countries [data-id], .microstates [data-id]')) {
    if (el.dataset.id !== id) continue;
    if (state) el.setAttribute('data-state', state);
    else el.removeAttribute('data-state');
  }
}
