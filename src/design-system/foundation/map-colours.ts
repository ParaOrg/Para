/**
 * The Map/… semantics of tokens.css, in hex, for the map's paint: MapLibre
 * reads neither var() nor Tailwind's oklch, which is what the primitives
 * resolve to. Keyed by the Figma names, so the paint reads as the design is
 * named; each hex is the primitive its token aliases there.
 * tests/unit/map-colours-test.mjs fails when this and tokens.css part.
 */
export const MAP_COLOURS = {
  'Map/RouteLine/surface-default': '#c1bfff', // parabrand/300
  'Map/RouteLine/surface-selected': '#4900be', // parabrand/800
  'Map/RouteLine/Arrow/Rest': '#ffffff', // white
  'Map/RouteLine/Arrow/Inverse': '#171717', // neutral/900
  // Not named in Figma yet: the rim under a lit route line, so a lit line in a pale mode's colour
  // (E-Jeep, UV Express) stands out on the light basemap. A line at rest has none.
  'Map/RouteLine/casing': '#262626', // neutral/800
  'Map/RouteLine/Hintuan/surface-default': '#05df72', // green/400
  'Map/OverlayCard/Hintuan/surface': '#00c951', // green/500, at 30%
  'Map/OverlayCard/Hintuan/surface-selected': '#00c951', // green/500, at 60%
  'Map/OverlayCard/Hintuan/content': '#016630', // green/800
  'Map/OverlayCard/Terminal/surface': '#00a6f4', // sky/500, at 25%
  'Map/OverlayCard/Terminal/border': '#00598a', // sky/800
  'Map/OverlayCard/Terminal/content': '#00598a', // sky/800
  'Map/HotspotsCard/Hintuan/surface': '#008236', // green/700
  'Map/HotspotsCard/Hintuan/border-primary': '#0d542b', // green/900
  'Map/HotspotsCard/Terminal/surface': '#0069a8', // sky/700
  'Map/HotspotsCard/Terminal/border-primary': '#024a70', // sky/900
  'Map/Pin/Terminal/surface': '#1447e6', // blue/700
  'Map/Pin/Hintuan/surface': '#008236', // green/700
  'Map/LocatorIndicatorOverlay/surface': '#8b7aff', // parabrand/500, at 15%
  'Map/LocatorIndicatorOverlay/border': '#4900be', // parabrand/800, at 75%
  // Provisional: not named in Figma yet. A recording's line, on /contribute/ and the studio's
  // Contributors map.
  'Map/Trail/lakad': '#1447e6', // blue/700, its walked line: the tint's Lakad
  'Map/Trail/sakay': '#008236', // green/700, its ridden line: the tint's Sakay
  'Map/Trail/mark': '#8200db', // purple/700, apart from both ways
  'Map/Trail/end': '#171717', // neutral/900: a recording's two ends, and the studio's flagged stop
  'Map/Trail/flag': '#9f0712', // red/800, Card/red/surface: the contributor page's flagged stop
  'Map/Rail/LightRailWayOne/surface': '#1d7739', // light-rail-way-one/600
  'Map/Rail/LightRailWayOne/surface-pale': '#b7f5ca', // light-rail-way-one/200
  'Map/Rail/LightRailWayOne/border-primary': '#12612a', // light-rail-way-one/700
  'Map/Rail/LightRailWayOne/Timeline/surface': '#0c5924', // light-rail-way-one/800
  'Map/Rail/LightRailWayTwo/surface': '#4a3a6b', // light-rail-way-two/600
  'Map/Rail/LightRailWayTwo/surface-pale': '#d0b9ff', // light-rail-way-two/200
  'Map/Rail/LightRailWayTwo/border-primary': '#382859', // light-rail-way-two/700
  'Map/Rail/LightRailWayTwo/Timeline/surface': '#372b4f', // light-rail-way-two/800
  'Map/Rail/MetroRailWayThree/surface': '#edc319', // metro-rail-way-three/600
  'Map/Rail/MetroRailWayThree/surface-pale': '#fff1b8', // metro-rail-way-three/200
  'Map/Rail/MetroRailWayThree/border-primary': '#ac8b0b', // metro-rail-way-three/700
  'Map/Rail/MetroRailWayThree/Timeline/surface': '#967906', // metro-rail-way-three/800
  'Map/Ferry/surface': '#003399', // ferry/600
  'Map/Ferry/surface-pale': '#bccfff', // ferry/200
  'Map/Ferry/border-primary': '#002a80', // ferry/700
  'Map/Ferry/Timeline/surface': '#002366', // ferry/800
} as const satisfies Record<`Map/${string}`, `#${string}`>;

/**
 * The opacity Figma gives a Map/… surface with its colour (HotspotOverlayCard,
 * 3837:11308): the map paints it as `fill-opacity`.
 */
export const MAP_OPACITY = {
  'Map/OverlayCard/Hintuan/surface': 0.3,
  'Map/OverlayCard/Hintuan/surface-selected': 0.6,
  'Map/OverlayCard/Terminal/surface': 0.25,
  'Map/LocatorIndicatorOverlay/surface': 0.15,
  'Map/LocatorIndicatorOverlay/border': 0.75,
} as const satisfies Partial<Record<keyof typeof MAP_COLOURS, number>>;

/**
 * The mode cards' colours a lit line wears, in hex (RouteCard, 4629:22776): Jeep's and Bus's
 * surface; UV Express's and E-Jeep's surface-border, as their light surfaces would not show on the
 * basemap; the EDSA Carousel's Card/red. Each hex is the primitive its token aliases, held to tokens.css by
 * tests/unit/map-colours-test.mjs as the Map/… ones are.
 */
export const MODE_COLOURS = {
  'Card/Jeep/Jeep-surface': '#1447e6', // blue/700
  'Card/UVExpress/UVExpress-surface-border': '#a1a1a1', // neutral/400
  'Card/Ejeep/Ejeep-surface-border': '#d4d4d4', // neutral/300
  'Card/Bus/Bus-surface': '#ca3500', // orange/700
  // The EDSA Carousel's line and its pale, in Card/red, the family its card wears (no Map/… yet).
  'Card/Red/Red-surface': '#9f0712', // red/800
  'Card/Red/Red-surface-pale': '#ffa2a2', // red/300
} as const satisfies Record<`Card/${string}`, `#${string}`>;

/**
 * The text/… colours the map paints, in hex, keyed by their Figma names as MODE_COLOURS is: Go
 * here's dashed straight walks are text/secondary (frame 11). Each hex is the primitive its token
 * aliases, held to tokens.css by tests/unit/map-colours-test.mjs.
 */
export const TEXT_COLOURS = {
  'text/secondary': '#404040', // neutral/10
} as const satisfies Record<`text/${string}`, `#${string}`>;

/**
 * Everything else the map paints — the public map's and the editor's: colours
 * no Figma variable names yet, but for Monochrome's palette, which is in
 * monochrome-colours.ts. Colours live here and beside it, never in the map's
 * painters, so tests/unit/map-colours-test.mjs can fail on a colour written in
 * any of their .ts files. The map's stylesheets (hintuan-pin.css and its
 * neighbours) hold no colour of their own. Until a colour is named in Figma,
 * the key says what it paints, and moving one to a Map/… token changes only
 * this file.
 */
export const MAP_PAINT = {
  'Paint/casing': '#ffffff', // white: the rim under every line, circles' fill, text halos
  'Paint/hit': '#000000', // the tap area, drawn at opacity 0
  'Paint/basemap-landmark': '#6b6b6b', // a place's name the establishments' kinds do not match
  'Paint/terrain-shadow': 'rgb(96, 90, 80)', // Terrain: a slope away from the light, a warm gray
  'Paint/terrain-highlight': '#ffffff', // a slope toward it
  'Paint/terrain-accent': 'rgb(122, 116, 104)', // the steepest ground
  'Paint/basemap-photo-label': '#ffffff', // Satellite, labelled: street and place names over the photo
  'Paint/basemap-photo-halo': '#1a1a1a', // near-black, so a name reads over a bright roof
  // Colour: Apple Maps' light palette, read off a screenshot.
  'Paint/daylight-land': '#f7f3eb', // the ground, a warm cream; homes the same
  'Paint/daylight-water': '#8edbf6', // rivers, the bay, lakes
  'Paint/daylight-green': '#d5efbe', // parks, cemeteries, grass and woods
  'Paint/daylight-commercial': '#fef5e4', // shops, offices and malls, a pale warm yellow
  'Paint/daylight-building': '#efe9df', // a touch darker than the ground
  'Paint/daylight-building-edge': '#e4ddd1',
  'Paint/daylight-building-3d': '#fdfbf8', // a building standing up from z14: near white, so its walls stay soft
  'Paint/daylight-highway': '#dde1e1', // motorways and their ramps: EDSA, the Skyway
  'Paint/daylight-highway-edge': '#cdd2d2',
  'Paint/daylight-avenue': '#e1e3e7', // the avenues: trunk, primary to tertiary, and links
  'Paint/daylight-avenue-edge': '#ced2d9', // a shade darker
  'Paint/daylight-street': '#ffffff', // streets and service roads, white
  'Paint/daylight-street-edge': '#ebe5da', // a whisper on the ground, no strong casing
  'Paint/footbridge': '#525252', // neutral/600: a footbridge over a road or rail, firmer than the basemap's dashed path
  'Paint/footbridge-elevator': '#262626', // neutral/800: an elevator up to a footbridge, ringed in Paint/casing
  'Paint/draw-line': '#155dfc', // color/blue/9: the line being drawn and its points' rims
  'Paint/draw-line-halo': '#8ec5ff', // color/blue/6: round a selected point of the line
  'Paint/draw-by-hand': '#ca3500', // color/orange/10: the stretches drawn by hand, while they are shown on the route
  'Paint/draw-outline': '#4900be', // parabrand/800: a hotspot's outline being drawn, its points' rims and its fill
  'Paint/draw-outline-halo': '#c1bfff', // parabrand/300: round a selected point of the outline
  'Paint/draw-select-box': '#4900be', // parabrand/800: the box points are picked with
  'Paint/draw-handle-arm': '#ff6467', // red/400: a curve's handle line
  'Paint/draw-handle-dot': '#e7000b', // red/600: the dot at a handle's end, what a drag holds
  'Paint/draw-uturn': '#f59e0b', // amber/500: a join that turns back
  'Paint/draw-borrow': '#c1bfff', // parabrand/300: the stretch an Extend borrows
  'Paint/pin-shadow': '#2b2b2b', // shadow-sm's own colour, at 12%: under a recording's round pins
  'Paint/recording-label-border': '#d4d4d4', // neutral/300: a ride's name on its line
  'Paint/recording-ride-halo': '#c1bfff', // parabrand/300: under the ride whose row is pointed at
  'Paint/recording-cut': '#fef3c6', // color/amber/3: where a recording may have been cut
  'Paint/recording-cut-words': '#973c00', // color/amber/11: its words and its rim
  'Paint/draw-preview': '#155dfc', // color/blue/9: Snap's road from the last point to the resting cursor, dotted
} as const satisfies Record<`Paint/${string}`, string>;
