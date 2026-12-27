/**
 * What only the studio's maps paint, in hex: the line and the outline being drawn, and an opened
 * recording's labels. Apart from map-colours.ts, which every page loads. Each key says what it
 * paints until Figma names it, as MAP_PAINT's do.
 */
export const STUDIO_PAINT = {
  'Paint/draw-line': '#155dfc', // color/blue/9: the line being drawn
  'Paint/draw-point': '#1d1816', // color/taupe/13: the edge and the number of the line's points
  'Paint/draw-point-selected': '#5d00f1', // color/parabrand/10: the ring round a selected point of the line
  'Paint/draw-by-hand': '#ca3500', // color/orange/10: the stretches drawn by hand, while they are shown on the route
  'Paint/draw-outline': '#4900be', // parabrand/800: a hotspot's outline being drawn, its points' rims and its fill
  'Paint/draw-hintuan': '#008236', // color/green/10: a hintuan's box being drawn (the studio's Figma, G1)
  'Paint/draw-hintuan-halo': '#7bf1a8', // color/green/6: round a selected corner of it
  'Paint/draw-terminal': '#1447e6', // color/blue/10: a terminal's box being drawn
  'Paint/draw-terminal-halo': '#8ec5ff', // color/blue/6: round a selected corner of it
  'Paint/draw-outline-halo': '#c1bfff', // parabrand/300: round a selected point of the outline
  'Paint/draw-select-box': '#4900be', // parabrand/800: the box points are picked with
  'Paint/draw-handle-arm': '#5d00f1', // color/parabrand/10: a curve's handle line
  'Paint/draw-handle-dot': '#5d00f1', // color/parabrand/10: the diamond at a handle's end, what a drag holds
  'Paint/draw-uturn': '#f59e0b', // amber/500: a join that turns back
  'Paint/draw-other-way': '#abab9c', // color/olive/7: the route's other way, faint under a return trip
  'Paint/draw-gap': '#f59e0b', // amber/500: from where that way ends to where the return trip starts, dotted
  'Paint/draw-borrow': '#4900be', // color/parabrand/11: the line an Extend borrows from
  'Paint/recording-label-border': '#d4d4d4', // neutral/300: a ride's name on its line
  'Paint/recording-ride-halo': '#c1bfff', // parabrand/300: under the ride whose row is pointed at
  'Paint/recording-cut': '#fef3c6', // color/amber/3: where a recording may have been cut
  'Paint/recording-cut-words': '#973c00', // color/amber/11: its words and its rim
  'Paint/recording-start': '#008236', // color/green/10: the S where a recording began
  'Paint/recording-end': '#ca3500', // color/orange/10: the E where it ended
  'Paint/recording-hinto': '#5b4f4b', // color/taupe/9: a hinto's disc
  'Paint/recording-lit': '#724dff', // color/parabrand/9: the ring round the place pointed at
  'Paint/recording-lit-ground': '#ececff', // color/parabrand/3: inside that ring
  'Paint/recording-lost': '#e7000b', // color/red/9: where the phone lost its place
  'Paint/recording-left-out': '#abab9c', // color/olive/7: what of a ride the part taken leaves out
  'Paint/signboard-area': '#5d00f1', // color/parabrand/10: round a hintuan area a signboard is on, and its fill at 10%
  'Paint/draw-preview': '#155dfc', // color/blue/9: Snap's road from the last point to the resting cursor, dotted
} as const satisfies Record<`Paint/${string}`, `#${string}`>;
