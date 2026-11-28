// Hand-edited rulings for tools/build-capitals.mjs. Natural Earth tags one capital per country and gets several wrong for a
// quiz (Cotonou for Benin, Dar es Salaam for Tanzania, Colombo for Sri Lanka), so anything that isn't a plain single capital
// is decided here. Keys are our country ids (see data/countries.json).
//   name   the primary capital: what Easy, Medium, the reveal and the missed list show.
//   also   other names that are accepted as the answer (other legitimate capitals, fuller or shorter forms).
//   from   the name Natural Earth uses, when it differs from `name`; the coordinates are taken from that row.
//   lonLat [lon, lat] to use when Natural Earth has no suitable row.
// Where a capital is contested the app takes no side: either capital is accepted.
export const CAPITAL_OVERRIDES = {
  // Several legitimate capitals
  BOL: { name: 'La Paz', also: ['Sucre'] },
  ZAF: { name: 'Pretoria', also: ['Cape Town', 'Bloemfontein'] },
  NLD: { name: 'Amsterdam', also: ['The Hague'] },
  LKA: { name: 'Sri Jayawardenepura Kotte', also: ['Colombo'] },
  BEN: { name: 'Porto-Novo', also: ['Cotonou'] },
  CIV: { name: 'Yamoussoukro', also: ['Abidjan'] },
  TZA: { name: 'Dodoma', also: ['Dar es Salaam'] },
  SWZ: { name: 'Mbabane', also: ['Lobamba'] },
  MYS: { name: 'Kuala Lumpur', also: ['Putrajaya'] },
  // Contested: either capital is accepted
  ISR: { name: 'Jerusalem', also: ['Tel Aviv'] },
  PSX: { name: 'Ramallah', also: ['East Jerusalem', 'Jerusalem'] },
  SAH: { name: 'Laayoune', also: ['El Aaiún'], lonLat: [-13.2, 27.15] },
  // City-states and capitals named like the country
  KWT: { name: 'Kuwait City', also: ['Kuwait'] },
  LUX: { name: 'Luxembourg', also: ['Luxembourg City'] },
  DJI: { name: 'Djibouti', also: ['Djibouti City'] },
  VAT: { name: 'Vatican City', also: ['Vatican'] },
  SMR: { name: 'San Marino', also: ['City of San Marino'] },
  AND: { name: 'Andorra la Vella', also: ['Andorra'], from: 'Andorra' },
  // Gaps and naming fixes against Natural Earth
  NRU: { name: 'Yaren', lonLat: [166.92, -0.55] },
  SDS: { name: 'Juba' }, // Natural Earth says SSD (see NE_IDS in build-capitals.mjs)
  DNK: { name: 'Copenhagen', from: 'København' },
  KAZ: { name: 'Astana', from: 'Nur-Sultan' },
  PLW: { name: 'Ngerulmud', from: 'Melekeok' },
  COL: { name: 'Bogotá', from: 'Bogota' },
  USA: { name: 'Washington, D.C.', from: 'Washington, D.C.' },
};

// A name that two countries both accept (Jerusalem: Israel's primary, Palestine's also). The data test allows exactly these
// and the matcher treats such a name as correct for either owner.
export const SHARED_NAMES = { jerusalem: ['ISR', 'PSX'] };
