/**
 * What Monochrome paints (monochrome.ts, monochrome-palette.ts and quiet-roads.ts): colours no
 * Figma variable names yet, in a form MapLibre reads. Apart from map-colours.ts's MAP_PAINT because
 * they are one design's palette, changed together. Each hex is palette C of Figma's "Proposal:
 * Monochrome map colours" (5249:2708), its colour table: near-neutral grays leaning 6 % toward the
 * brand's violet, the buildings alone keeping more (12 %), and every street white.
 */
export const MONOCHROME_PAINT = {
  'Paint/basemap-land': '#edecee', // the ground, and the piers on it
  'Paint/basemap-residential': '#edecee', // a residential area, the ground's own gray
  'Paint/basemap-park': '#e6e5e8',
  'Paint/basemap-wood': '#dfdfe2',
  'Paint/basemap-water': '#c4c1cd', // the sea, lakes, rivers and waterways
  'Paint/basemap-building': '#cfcdd8', // flat and standing in 3D: where the violet stays
  'Paint/basemap-building-edge': '#bbb8c7',
  'Paint/basemap-street': '#ffffff', // every street at every zoom, and a bridge's deck
  'Paint/basemap-street-edge': '#dddce0',
  'Paint/basemap-road-edge': '#dad9dd', // the main roads' and the motorways' casing
  'Paint/basemap-bridge-edge': '#aba9b2', // a bridge's or flyover's edge, firmer so it reads as above
  'Paint/basemap-skyway-edge': '#908d9a', // three levels up and more: the Skyway's edge, firmer still
  'Paint/basemap-tunnel': '#e5e4e7', // an underpass, under a dashed edge
  'Paint/basemap-path': '#bab9c1', // a path or footbridge, dashed
  'Paint/basemap-rail': '#d7d6db', // the railways
  'Paint/basemap-place-name': '#5e5b67', // the landmarks' and other places' names
  'Paint/basemap-house-number': '#868391', // house numbers from z17
  'Paint/basemap-transit': '#3d5a73', // rail station names: blue, not a gray
} as const satisfies Record<`Paint/${string}`, `#${string}`>;

/**
 * Monochrome's lean (monochrome-palette.ts, `toBrandGray`): every gray of Positron's that
 * MONOCHROME_PAINT does not name takes the hue of `brand` at `saturation` and keeps its lightness,
 * so the relief and the calm stay as they were and only the cast turns toward Para's violet.
 * parabrand/600 is the middle of the brand ramp, between the route lines' parabrand/300 and
 * parabrand/800. The saturation is HSL's, 0 to 100: palette C's 6, so the map reads a near-neutral
 * gray and the violet stays in the buildings.
 */
export const MONOCHROME_LEAN = {
  brand: '#724dff', // parabrand/600
  saturation: 6,
} as const;
