/**
 * The Map/… semantics for what the basemap draws, in hex for MapLibre: the ground's tints under a
 * mall, shops, a university and a hospital, the street and district names and their halo, the
 * road band, and the ring round an MRT-3 station. Keyed by the Figma names, each hex the primitive
 * its token aliases in tokens.css, as MAP_COLOURS is; apart from it only because map-colours.ts is
 * at check:long-files' 150 lines. Held to tokens.css by tests/unit/map-colours-test.mjs.
 */
export const BASEMAP_COLOURS = {
  'Map/Area/Mall/surface': '#f6ead3', // map-area/mall
  'Map/Area/Commercial/surface': '#ece7df', // map-area/commercial
  'Map/Area/University/surface': '#efe3d6', // map-area/university
  'Map/Area/Hospital/surface': '#f6e4ea', // map-area/hospital
  'Map/Label/Street/content-minor': '#7d7891', // map-label/street-minor
  'Map/Label/Street/content-major': '#6f6a88', // map-label/street-major
  'Map/Label/District/content': '#77738c', // map-label/district
  'Map/Label/halo': '#f0eff4', // map-label/halo
  'Map/Road/Band/surface': '#8f8aa3', // map-road/band
  'Map/Rail/MetroRailWayThree/Station/border': '#967906', // metro-rail-way-three/800
} as const satisfies Record<`Map/${string}`, `#${string}`>;
