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

export function renderMap(svg, countries, projection) {
  // viewBox from the projected extent of the whole world
  const [maxX] = projection.project([180, 0]);
  const [, maxY] = projection.project([0, 90]);
  const w = maxX * SCALE, h = maxY * SCALE;
  svg.setAttribute('viewBox', `${r2(-w)} ${r2(-h)} ${r2(2 * w)} ${r2(2 * h)}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.replaceChildren();

  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('id', 'countries');
  for (const c of countries) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('data-id', c.id);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', pathData(c.polygons, projection.project));
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = c.name;
    path.append(title);
    group.append(path);
  }
  svg.append(group);
  console.log(`Rendered ${countries.length} countries`);
  return group;
}
