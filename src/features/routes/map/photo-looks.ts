import type { Livery } from '../model/liveries';

/*
 * How the trip's marks beside the line look over Satellite's photo, the studio's alone: classes
 * whose variant reads PHOTO_GROUND (photo-ground.ts) on the map's container, which holds every DOM
 * marker. Off the photo they paint nothing, so every drawn design keeps its look. Each class is
 * written whole, for Tailwind to find.
 */

/** What a lit line wears: a card's colour, or `selected`, the blue with no card picked (livery-line.ts). */
type LineColour = Livery | 'selected';

/**
 * A line-coloured label on the photo: a dark pill (Background/surface-inverse) with white words
 * (Content/inverse), as the photo's own names are white on near-black (basemap.ts, onPhoto); the
 * line's colour stays round it, as PHOTO_LINE_RING.
 */
export const PHOTO_PILL =
  'in-data-photo-ground:bg-surface-inverse in-data-photo-ground:text-content-inverse in-data-photo-ground:ring-2';

/** The pointer under an end's label, the pill's own dark on the photo (RouteLineEndingsLabel). */
export const PHOTO_POINTER = 'in-data-photo-ground:fill-surface-inverse';

/** The ring round PHOTO_PILL in the line's colour, 2 wide as the picked dot's (TimelineDot). */
export const PHOTO_LINE_RING = {
  jeep: 'in-data-photo-ground:ring-card-jeep-surface',
  'uv-express': 'in-data-photo-ground:ring-card-uv-express-surface-border',
  ejeep: 'in-data-photo-ground:ring-card-ejeep-surface-border',
  bus: 'in-data-photo-ground:ring-card-bus-surface',
  'light-rail-way-one': 'in-data-photo-ground:ring-map-rail-light-rail-way-one-surface',
  'light-rail-way-two': 'in-data-photo-ground:ring-map-rail-light-rail-way-two-surface',
  'metro-rail-way-three': 'in-data-photo-ground:ring-map-rail-metro-rail-way-three-surface',
  ferry: 'in-data-photo-ground:ring-map-ferry-surface',
  'edsa-carousel': 'in-data-photo-ground:ring-card-red-surface',
  selected: 'in-data-photo-ground:ring-map-route-line-surface-selected',
} satisfies Record<LineColour, string>;

/**
 * A circle's ring on the photo: the line's own colour (LINE_SURFACE), where a drawn design rings it
 * in the card's (CARD_SURFACE) — for UV Express and the E-Jeep a step lighter than their line.
 */
export const PHOTO_RAIL = {
  jeep: 'in-data-photo-ground:bg-card-jeep-surface',
  'uv-express': 'in-data-photo-ground:bg-card-uv-express-surface-border',
  ejeep: 'in-data-photo-ground:bg-card-ejeep-surface-border',
  bus: 'in-data-photo-ground:bg-card-bus-surface',
  'light-rail-way-one': 'in-data-photo-ground:bg-map-rail-light-rail-way-one-surface',
  'light-rail-way-two': 'in-data-photo-ground:bg-map-rail-light-rail-way-two-surface',
  'metro-rail-way-three': 'in-data-photo-ground:bg-map-rail-metro-rail-way-three-surface',
  ferry: 'in-data-photo-ground:bg-map-ferry-surface',
  'edsa-carousel': 'in-data-photo-ground:bg-card-red-surface',
} satisfies Record<Livery, string>;

/** A circle's inside: white, and on the photo dark (Background/surface-inverse) inside its ring. */
export const PHOTO_DOT = 'bg-content-inverse in-data-photo-ground:bg-surface-inverse';
