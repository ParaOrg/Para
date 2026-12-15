/**
 * What Monochrome paints (monochrome.ts and quiet-roads.ts): colours no Figma
 * variable names yet, in a form MapLibre reads. Apart from map-colours.ts's
 * MAP_PAINT because they are one design's palette, changed together. Every
 * gray here, as every gray of Positron's, leans as MONOCHROME_LEAN says.
 */
export const MONOCHROME_PAINT = {
  'Paint/basemap-transit': '#3d5a73', // rail station names
  'Paint/basemap-building': 'rgb(224, 224, 219)', // a building, a shade firmer than Positron's
  'Paint/basemap-building-edge': 'rgb(204, 204, 201)',
  'Paint/basemap-street': '#ffffff', // a street from z14, and a bridge's deck
  'Paint/basemap-street-far': 'rgb(224, 224, 224)', // Positron's own street colour, below z14
  'Paint/basemap-street-edge': 'rgb(218, 218, 214)', // a street's edge, a shade under the buildings'
  'Paint/basemap-bridge-edge': 'rgb(176, 176, 172)', // a bridge's or flyover's edge, firmer so it reads as above
  'Paint/basemap-skyway-edge': 'rgb(150, 150, 146)', // three levels up and more: the Skyway's edge, firmer still
  'Paint/basemap-tunnel': 'rgb(234, 234, 231)', // an underpass, paler than a street, under a dashed edge
  'Paint/basemap-path': 'rgb(196, 196, 192)', // a path or footbridge, dashed
  'Paint/basemap-house-number': '#9a9a96', // house numbers from z17
} as const satisfies Record<`Paint/${string}`, string>;

/**
 * Monochrome's lean (monochrome-palette.ts, `toBrandGray`): every gray it draws,
 * Positron's and MONOCHROME_PAINT's, takes the hue of `brand` at `saturation` and
 * keeps its lightness, so the relief, which road reads as above which, and
 * the calm stay as they were; only the cast turns toward Para's violet.
 * parabrand/600 is the middle of the brand ramp, between the route lines'
 * parabrand/300 and parabrand/800. The saturation is HSL's, 0 to 100: low, so
 * the map stays a gray with a hint of lilac, never a violet.
 */
export const MONOCHROME_LEAN = {
  brand: '#724dff', // parabrand/600
  saturation: 16,
} as const;
