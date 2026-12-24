/**
 * What Warm paints, the studio's own map style (features/studio/drawing/warm.ts), in a form
 * MapLibre reads. Apart from map-colours.ts's MAP_PAINT because they are one design's palette,
 * changed together. Each hex is the Figma primitive named beside it, whose steps run 1 to 15;
 * tests/unit/map-colours-test.mjs holds it to tokens.css's or Tailwind's own. The first group is the
 * design's table (frames 5449:15654 and 5449:15901, sample map 5440:2743); the second follows its
 * palette for what the frames do not show. One is no primitive: warm-road-soft.
 */
export const WARM_PAINT = {
  'Paint/warm-land': '#f4f4f0', // color/olive/3
  'Paint/warm-building': '#e8e8e3', // color/olive/5
  'Paint/warm-street': '#ffffff', // color/white: every small street, and its bridge's deck
  'Paint/warm-street-edge': '#d8d8d0', // color/olive/6
  'Paint/warm-road': '#fef3c6', // color/amber/3: the main roads, motorway to secondary
  'Paint/warm-road-edge': '#ffd230', // color/amber/6
  'Paint/warm-water': '#b8e6fe', // color/sky/5
  'Paint/warm-park': '#ecfcca', // color/lime/3
  'Paint/warm-road-name': '#463947', // color/mauve/10
  'Paint/warm-area-name': '#594c5b', // color/mauve/9
  'Paint/warm-park-name': '#008236', // color/green/10
  'Paint/warm-halo': '#ffffff', // color/white: under every name

  'Paint/warm-building-edge': '#d8d8d0', // color/olive/6
  'Paint/warm-road-far': '#fef3c6', // color/amber/3: a main road's thin line, far out
  // Halfway from color/amber/2 to color/amber/3: a main road, zoomed out. No Figma variable yet.
  'Paint/warm-road-soft': '#fff7d9',
  'Paint/warm-tunnel': '#fffbeb', // color/amber/2: a main road's underpass, under a dashed edge
  'Paint/warm-bridge-edge': '#abab9c', // color/olive/7: a bridge's or flyover's edge
  'Paint/warm-skyway-edge': '#7c7c67', // color/olive/8: three levels up and more, firmer still
  'Paint/warm-path': '#abab9c', // color/olive/7: a path or footbridge, dashed
  'Paint/warm-rail': '#abab9c', // color/olive/7: the tiles' tracks, dashed
  'Paint/warm-city-name': '#2a212c', // color/mauve/11
  'Paint/warm-house-number': '#79697b', // color/mauve/8
  'Paint/warm-water-name': '#0069a8', // color/sky/10
} as const satisfies Record<`Paint/${string}`, `#${string}`>;

/**
 * Warm's lean (warm.ts, `toOliveGray`): a gray of Monochrome's that WARM_PAINT does not name (the
 * runways, the boundaries, the airport's name) takes olive's hue at `saturation` and keeps its
 * lightness. HSL's numbers: 60 is the hue of every step of color/olive.
 */
export const WARM_LEAN = { hue: 60, saturation: 8 } as const;
