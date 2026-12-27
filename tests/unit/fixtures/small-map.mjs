// A small made-up map for the checks of the published map: one direction going east, a kilometre of
// straight road between two terminals, past the hintuan Mid. Rows as the file has them.

const [X0, Y0] = [121.05, 14.73];
/** Metres east and north of a corner of Tala, taken as flat, as lng/lat. */
export const at = (eastM, northM) => [
  X0 + eastM / (111_320 * Math.cos((Y0 * Math.PI) / 180)),
  Y0 + northM / 110_574,
];
export const box = (eastM, northM, halfM = 15) => ({
  type: 'Polygon',
  coordinates: [
    [
      at(eastM - halfM, northM - halfM),
      at(eastM + halfM, northM - halfM),
      at(eastM + halfM, northM + halfM),
      at(eastM - halfM, northM + halfM),
      at(eastM - halfM, northM - halfM),
    ],
  ],
});
export const stop = (id, kind, eastM, northM, extra = {}) => ({
  id,
  name: id,
  informal: null,
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: at(eastM, northM) },
  area: box(eastM, northM),
  note: null,
  created_at: '2026-09-25T00:00:00Z',
  ...extra,
});
// A terminal at the west end, a hintuan on the road 500 m along, a terminal at 1 km.
export const route = {
  id: 'r',
  signboard: null,
  long_name: null,
  mode: 'jeepney',
  fare_note: null,
  head_stop_id: 'West',
  tail_stop_id: 'East',
  via: null,
  name: 'West – East',
};
export const direction = (line, extra = {}) => ({
  id: 'd',
  route_id: 'r',
  direction_name: 'West → East',
  origin_terminal: null,
  destination_terminal: null,
  shape: line ? { type: 'LineString', coordinates: line } : null,
  reversed: false,
  confidence: null,
  route,
  ...extra,
});
/** A straight line along the road, every 25 m from `fromM` to `toM`. */
export const road = (fromM, toM) =>
  Array.from({ length: Math.round((toM - fromM) / 25) + 1 }, (_, i) => at(fromM + i * 25, 0));
/** The map with nothing wrong. */
export const good = () => ({
  schema: 1,
  published_at: '2026-09-25T00:00:00Z',
  variants: [direction(road(0, 1000))],
  stops: [
    stop('West', 'terminal', 0, 0),
    stop('Mid', 'hintuan', 500, 0),
    stop('East', 'terminal', 1000, 0),
  ],
  links: [{ route_variant_id: 'd', stop_id: 'Mid', stop_sequence: 20 }],
});
