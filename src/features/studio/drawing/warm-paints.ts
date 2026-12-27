import type { ExpressionSpecification } from 'maplibre-gl';

import { WARM_PAINT } from '@/design-system/foundation/warm-colours';

/** The roads that are yellow: the tier table's main roads (basemap-name-tiers.ts). A tertiary road is a street. */
const MAIN_ROADS = ['motorway', 'trunk', 'primary', 'secondary'];
const byRoad = (main: string, street: string): ExpressionSpecification => [
  'match',
  ['get', 'class'],
  MAIN_ROADS,
  main,
  street,
];

const ROAD = WARM_PAINT['Paint/warm-road'];
const ROAD_SOFT = WARM_PAINT['Paint/warm-road-soft'];
/** From `far`, up to zoom 13, to `near` from zoom 15: zoomed out, the routes at rest read on it. */
const softened = (
  far: string | ExpressionSpecification,
  near: string | ExpressionSpecification,
): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 13, far, 15, near];
/** No edge of its own far out, where a road is mostly edge and a route at rest on it a thin pale line. */
const roadEdge = (street: string): ExpressionSpecification =>
  softened(byRoad(ROAD_SOFT, street), byRoad(WARM_PAINT['Paint/warm-road-edge'], street));
const ROAD_FAR = WARM_PAINT['Paint/warm-road-far'];
const STREET = WARM_PAINT['Paint/warm-street'];
const STREET_EDGE = WARM_PAINT['Paint/warm-street-edge'];
const BRIDGE_EDGE = WARM_PAINT['Paint/warm-bridge-edge'];
const SKYWAY_EDGE = WARM_PAINT['Paint/warm-skyway-edge'];
const LAND = WARM_PAINT['Paint/warm-land'];
const WATER = WARM_PAINT['Paint/warm-water'];
const PARK = WARM_PAINT['Paint/warm-park'];
const HALO = WARM_PAINT['Paint/warm-halo'];

type Paint = Readonly<Record<string, string | ExpressionSpecification>>;

const DECK: Paint = { 'line-color': softened(byRoad(ROAD_SOFT, STREET), byRoad(ROAD, STREET)) };
const TRACKS: Paint = { 'line-color': WARM_PAINT['Paint/warm-rail'] };
const TRACK_DASHES: Paint = { 'line-color': LAND };
const named = (colour: string): Paint => ({ 'text-color': colour, 'text-halo-color': HALO });
const AREA_NAME = named(WARM_PAINT['Paint/warm-area-name']);
const CITY_NAME = named(WARM_PAINT['Paint/warm-city-name']);
const ROAD_NAME = named(WARM_PAINT['Paint/warm-road-name']);
const WATER_NAME = named(WARM_PAINT['Paint/warm-water-name']);

/** Monochrome's layers the palette names, by id, and what each paints with. */
export const PAINT_BY_LAYER = new Map<string, Paint>([
  ['background', { 'background-color': LAND }],
  ['landuse_residential', { 'fill-color': LAND }],
  ['road_area_pier', { 'fill-color': LAND }],
  ['road_pier', { 'line-color': LAND }],
  ['park', { 'fill-color': PARK }],
  ['landcover_wood', { 'fill-color': PARK }],
  ['water', { 'fill-color': WATER }],
  ['waterway', { 'line-color': WATER }],
  [
    'building',
    {
      'fill-color': WARM_PAINT['Paint/warm-building'],
      'fill-outline-color': WARM_PAINT['Paint/warm-building-edge'],
    },
  ],
  ['detail-buildings-3d', { 'fill-extrusion-color': WARM_PAINT['Paint/warm-building'] }],

  ['highway_path', { 'line-color': WARM_PAINT['Paint/warm-path'] }],
  ['detail-street-edge', { 'line-color': STREET_EDGE }],
  ['highway_minor', { 'line-color': STREET }],
  ['highway_major_casing', { 'line-color': roadEdge(STREET_EDGE) }],
  ['highway_major_inner', DECK],
  ['highway_major_subtle', { 'line-color': byRoad(ROAD_FAR, STREET_EDGE) }],
  ['highway_motorway_casing', { 'line-color': roadEdge(STREET_EDGE) }],
  ['highway_motorway_inner', { 'line-color': softened(ROAD_SOFT, ROAD) }],
  ['highway_motorway_subtle', { 'line-color': ROAD_FAR }],
  ['tunnel_motorway_casing', { 'line-color': roadEdge(STREET_EDGE) }],
  ['tunnel_motorway_inner', { 'line-color': WARM_PAINT['Paint/warm-tunnel'] }],
  ['detail-tunnel-edge', { 'line-color': roadEdge(BRIDGE_EDGE) }],
  ['detail-tunnel', { 'line-color': byRoad(WARM_PAINT['Paint/warm-tunnel'], LAND) }],
  ['detail-bridge-1-edge', { 'line-color': BRIDGE_EDGE }],
  ['detail-bridge-2-edge', { 'line-color': BRIDGE_EDGE }],
  ['detail-bridge-3-edge', { 'line-color': SKYWAY_EDGE }],
  ['detail-bridge-4-edge', { 'line-color': SKYWAY_EDGE }],
  ['detail-bridge-1', DECK],
  ['detail-bridge-2', DECK],
  ['detail-bridge-3', DECK],
  ['detail-bridge-4', DECK],

  ['railway_transit', TRACKS],
  ['railway_transit_dashline', TRACK_DASHES],
  ['railway_service', TRACKS],
  ['railway_service_dashline', TRACK_DASHES],
  ['railway', TRACKS],
  ['railway_dashline', TRACK_DASHES],

  ['highway-name-major', ROAD_NAME],
  ['highway-name-minor', ROAD_NAME],
  ['highway-name-path', ROAD_NAME],
  ['label_other', AREA_NAME],
  ['label_barangays', AREA_NAME],
  ['label_village', AREA_NAME],
  ['label_town', CITY_NAME],
  ['label_city', CITY_NAME],
  ['label_city_capital', CITY_NAME],
  ['waterway_line_label', WATER_NAME],
  ['water_name_point_label', WATER_NAME],
  ['water_name_line_label', WATER_NAME],
  ['detail-house-numbers', named(WARM_PAINT['Paint/warm-house-number'])],
  ['detail-places', AREA_NAME],
  ['detail-landmarks', AREA_NAME],
  // The churches, the small parks and the charging points: a park's name is green.
  [
    'detail-landmarks-minor',
    {
      ...AREA_NAME,
      'text-color': [
        'match',
        ['get', 'class'],
        'park',
        WARM_PAINT['Paint/warm-park-name'],
        WARM_PAINT['Paint/warm-area-name'],
      ],
    },
  ],
]);
