/**
 * An establishment's marker and its name on the map, one colour each per family (tokens.css,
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
  'Map/Establishment/Park/surface': '#57a700', // map-establishment/park
  // Its name beside the marker, a darker shade: the marker's colour is too light for text.
  'Map/Establishment/Food/content': '#ca3800', // map-establishment/food-content
  'Map/Establishment/Shopping/content': '#a85701', // map-establishment/shopping-content
  'Map/Establishment/Mall/content': '#aa5701', // map-establishment/mall-content
  'Map/Establishment/Money/content': '#027b71', // map-establishment/money-content
  'Map/Establishment/Health/content': '#d8015a', // map-establishment/health-content
  'Map/Establishment/Education/content': '#926243', // map-establishment/education-content
  'Map/Establishment/Transport/content': '#1169dc', // map-establishment/transport-content
  'Map/Establishment/Services/content': '#646e7d', // map-establishment/services-content
  'Map/Establishment/Safety/content': '#344a7a', // map-establishment/safety
  'Map/Establishment/Park/content': '#3e7b00', // map-establishment/park-content
} as const satisfies Record<`Map/Establishment/${string}`, `#${string}`>;
