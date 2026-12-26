/**
 * What only the studio's maps paint, in hex: the line and the outline being drawn, and an opened
 * recording's labels. Apart from map-colours.ts, which every page loads. Each key says what it
 * paints until Figma names it, as MAP_PAINT's do.
 */
export const STUDIO_PAINT = {
  'Paint/draw-line': '#155dfc', // color/blue/9: the line being drawn and its points' rims
  'Paint/draw-line-halo': '#8ec5ff', // color/blue/6: round a selected point of the line
  'Paint/draw-by-hand': '#ca3500', // color/orange/10: the stretches drawn by hand, while they are shown on the route
  'Paint/draw-outline': '#4900be', // parabrand/800: a hotspot's outline being drawn, its points' rims and its fill
  'Paint/draw-hintuan': '#008236', // color/green/10: a hintuan's box being drawn (the studio's Figma, G1)
  'Paint/draw-hintuan-halo': '#7bf1a8', // color/green/6: round a selected corner of it
  'Paint/draw-terminal': '#1447e6', // color/blue/10: a terminal's box being drawn
  'Paint/draw-terminal-halo': '#8ec5ff', // color/blue/6: round a selected corner of it
  'Paint/draw-outline-halo': '#c1bfff', // parabrand/300: round a selected point of the outline
  'Paint/draw-select-box': '#4900be', // parabrand/800: the box points are picked with
  'Paint/draw-handle-arm': '#ff6467', // red/400: a curve's handle line
  'Paint/draw-handle-dot': '#e7000b', // red/600: the dot at a handle's end, what a drag holds
  'Paint/draw-uturn': '#f59e0b', // amber/500: a join that turns back
  'Paint/draw-borrow': '#c1bfff', // parabrand/300: the stretch an Extend borrows
  'Paint/recording-label-border': '#d4d4d4', // neutral/300: a ride's name on its line
  'Paint/recording-ride-halo': '#c1bfff', // parabrand/300: under the ride whose row is pointed at
  'Paint/recording-cut': '#fef3c6', // color/amber/3: where a recording may have been cut
  'Paint/recording-cut-words': '#973c00', // color/amber/11: its words and its rim
  'Paint/draw-preview': '#155dfc', // color/blue/9: Snap's road from the last point to the resting cursor, dotted
} as const satisfies Record<`Paint/${string}`, `#${string}`>;
