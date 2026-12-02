// The 198 countries in the game, keyed by Natural Earth ADM0_A3.

// 193 UN member states.
const UN_MEMBERS = `
AFG ALB DZA AND AGO ATG ARG ARM AUS AUT AZE BHS BHR BGD BRB BLR BEL BLZ BEN BTN
BOL BIH BWA BRA BRN BGR BFA BDI CPV KHM CMR CAN CAF TCD CHL CHN COL COM COG COD
CRI CIV HRV CUB CYP CZE DNK DJI DMA DOM ECU EGY SLV GNQ ERI EST SWZ ETH FJI FIN
FRA GAB GMB GEO DEU GHA GRC GRD GTM GIN GNB GUY HTI HND HUN ISL IND IDN IRN IRQ
IRL ISR ITA JAM JPN JOR KAZ KEN KIR PRK KOR KWT KGZ LAO LVA LBN LSO LBR LBY LTU
LUX MDG MWI MYS MDV MLI MLT MHL MRT MUS MEX FSM MDA MCO MNG MNE MAR MOZ MMR NAM
NRU NPL NLD NZL NIC NER NGA MKD NOR OMN PAK PLW PAN PNG PRY PER PHL POL PRT QAT
ROU RUS RWA KNA LCA VCT WSM SMR STP SAU SEN SRB SYC SLE SGP SVK SVN SLB SOM ZAF
SDS ESP LKA SDN SUR SWE CHE SYR TJK TZA THA TLS TGO TON TTO TUN TUR TKM TUV UGA
UKR ARE GBR USA URY UZB VUT VEN VNM YEM ZMB ZWE LIE
`.split(/\s+/).filter(Boolean);

// Observers (Vatican City, Palestine) and disputed (Taiwan, Kosovo, Western Sahara).
const EXTRAS = ['VAT', 'PSX', 'TWN', 'KOS', 'SAH'];

export const ALLOWLIST = [...UN_MEMBERS, ...EXTRAS];

// Features folded into another country: source ADM0_A3 → target ADM0_A3.
export const MERGES = {
  SOL: 'SOM', // Somaliland → Somalia
  CYN: 'CYP', // Northern Cyprus → Cyprus
  // 1:10m splits these out; on the 1:50m map they were part of the country that holds them, so they stay there (M19).
  KAB: 'KAZ', // Baikonur (leased to Russia) → Kazakhstan
  WSB: 'CYP', // Akrotiri (UK base) → Cyprus
  ESB: 'CYP', // Dhekelia (UK base) → Cyprus
  CNM: 'CYP', // the U.N. buffer zone → Cyprus
  USG: 'CUB', // USNB Guantanamo Bay → Cuba
};

// Every other source feature is drawn as non-clickable scenery (dependencies, disputed or unclaimed spots; the app takes no side).
// The build FAILS on a feature that is in none of the allowlist, MERGES or this list, so a source update can't add one unseen.
// ATA (Antarctica) is drawn as scenery like the rest, but the plain map hides it (it would dominate the bottom of the map): only the terrain
// background shows it, dimmed like every other piece of land that isn't in play.
export const SCENERY = [
  // On the 1:50m map already:
  'MNP', 'VIR', 'GUM', 'ASM', 'PRI', 'SGS', 'IOT', 'SHN', 'PCN', 'AIA', 'FLK', 'CYM', 'BMU', 'VGB', 'TCA', 'MSR', 'JEY', 'GGY', 'IMN',
  'NIU', 'COK', 'ABW', 'CUW', 'SPM', 'WLF', 'MAF', 'BLM', 'PYF', 'NCL', 'ATF', 'ALD', 'GRL', 'FRO', 'MAC', 'HKG', 'IOA', 'HMD', 'NFK',
  'ATC', 'KAS', 'ATA', 'SXM',
  // New in 1:10m (M19):
  'SPI', // Southern Patagonian Ice Field
  'BRI', // Brazilian Island
  'PGA', // Spratly Islands
  'SCR', // Scarborough Reef
  'BJN', // Bajo Nuevo Bank
  'SER', // Serranilla Bank
  'CSI', // Coral Sea Islands
  'CLP', // Clipperton Island
  'GIB', // Gibraltar (too small to be one of the 198; part of no country on the old map)
  'BRT', // Bir Tawil (unclaimed)
  'UMI', // U.S. Minor Outlying Islands
];

// Preferred display names where Natural Earth's NAME differs.
export const NAME_OVERRIDES = {
  USA: 'United States',
  SWZ: 'Eswatini',
  VAT: 'Vatican City',
  SAH: 'Western Sahara',
  COD: 'Democratic Republic of the Congo',
  COG: 'Republic of the Congo',
  CAF: 'Central African Republic',
  DOM: 'Dominican Republic',
  GNQ: 'Equatorial Guinea',
  BIH: 'Bosnia and Herzegovina',
  SDS: 'South Sudan',
  VCT: 'Saint Vincent and the Grenadines',
  KNA: 'Saint Kitts and Nevis',
  LCA: 'Saint Lucia',
  ATG: 'Antigua and Barbuda',
  STP: 'São Tomé and Príncipe',
  MHL: 'Marshall Islands',
  SLB: 'Solomon Islands',
  FSM: 'Micronesia',
  CIV: "Côte d'Ivoire",
  CZE: 'Czechia',
};

// Parts of a country that are drawn as non-clickable scenery, like Greenland for Denmark (which Natural Earth lists apart): France's
// overseas departments are part of its feature, so French Guiana, Guadeloupe, Martinique, Réunion and Mayotte would count as France
// for distances and framing. Polygons whose centre lies outside `keep` ([west, south, east, north], degrees) are split off.
export const DETACH = {
  FRA: { keep: [-10, 40, 15, 52], id: 'FRX', name: 'France (overseas departments)' },
};
