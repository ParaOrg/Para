/**
 * An establishment's marker on the map, one colour per family (tokens.css,
 * --map-establishment-…), in hex for MapLibre. Apart from MAP_COLOURS so the page's
 * opening code does not carry it: only the establishments' own chunk reads it. Held to tokens.css
 * with the rest by tests/unit/map-colours-test.mjs.
 */
export const ESTABLISHMENT_COLOURS = {
  'Map/Establishment/Food/surface': '#f4511e', // map-establishment/food
  'Map/Establishment/Shopping/surface': '#d06d00', // map-establishment/shopping
  'Map/Establishment/Mall/surface': '#b05a00', // map-establishment/mall
  'Map/Establishment/Money/surface': '#0d9488', // map-establishment/money
  'Map/Establishment/Health/surface': '#e0115f', // map-establishment/health
  'Map/Establishment/Education/surface': '#a97858', // map-establishment/education
  'Map/Establishment/Transport/surface': '#2275e9', // map-establishment/transport
  'Map/Establishment/Services/surface': '#7a8494', // map-establishment/services
  'Map/Establishment/Safety/surface': '#344a7a', // map-establishment/safety
} as const satisfies Record<`Map/Establishment/${string}`, `#${string}`>;
