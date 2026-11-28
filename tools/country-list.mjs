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
};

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
