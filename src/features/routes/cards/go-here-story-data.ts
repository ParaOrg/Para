import { pageOf, type StoryRide } from './go-here-story-page';

/*
 * The rides Go here's stories show, from Cubao to UST España in Manila. Sample data, not the map.
 */

const JEEP: StoryRide = {
  id: 'cubao-divisoria',
  mode: 'jeepney',
  from: 'Cubao',
  to: 'Divisoria',
  board: 'Aurora Blvd – Cubao',
  getOff: 'España Blvd – UST',
  walks: [180, 90],
  signboard: 'CUBAO – DIVISORIA via España',
};
const LRT: StoryRide = {
  id: 'lrt-2',
  mode: 'lrt',
  from: 'Antipolo',
  to: 'Recto',
  board: 'Araneta Center–Cubao',
  getOff: 'Legarda',
  walks: [260, 480],
  line: 'LRT-2',
};
const BUS: StoryRide = {
  id: 'fairview-quiapo',
  mode: 'bus',
  from: 'Fairview',
  to: 'Quiapo',
  board: 'Quezon Ave',
  getOff: 'Lacson Ave',
  walks: [300, 210],
};
const more = (id: string, to: string, walks: [number, number]): StoryRide => ({
  ...JEEP,
  id,
  to,
  walks,
  signboard: `CUBAO – ${to.toUpperCase()}`,
});

/** Eight ways there: five, and three behind "More ways". */
const EIGHT = [
  JEEP,
  BUS,
  LRT,
  more('cubao-quiapo', 'Quiapo', [400, 350]),
  more('cubao-pier', 'Pier South', [420, 390]),
  more('cubao-lawton', 'Lawton', [450, 420]),
  more('cubao-taft', 'Taft', [500, 440]),
  more('cubao-sta-cruz', 'Santa Cruz', [560, 470]),
];
/** Nothing within 600 m of both ends. */
const FAR = [
  { ...JEEP, walks: [820, 340] satisfies [number, number] },
  { ...LRT, walks: [910, 760] satisfies [number, number] },
];
/** Rides whose stops are 2 km and more from the place: no way there, and those stops the nearest. */
const TOO_FAR = [
  { ...JEEP, walks: [180, 2100] satisfies [number, number] },
  { ...LRT, walks: [260, 2600] satisfies [number, number] },
];

const LONG: StoryRide = {
  ...JEEP,
  id: 'long',
  from: 'Parañaque Integrated Terminal Exchange',
  to: 'San Jose del Monte Tungkong Mangga',
  signboard: 'PITX – SAN JOSE DEL MONTE TUNGKONG MANGGA via España, Quezon Avenue and Commonwealth',
};

export const EIGHT_WAYS = pageOf(EIGHT);
export const FAR_WAYS = pageOf(FAR);
export const NO_WAYS = pageOf(TOO_FAR);
/** No route anywhere near the commuter: no way to anywhere. */
export const NO_WAY_ANYWHERE = pageOf([{ ...JEEP, walks: [5000, 2100] }]);
export const LONG_WAY = pageOf([LONG]);
