import type { EstablishmentFamily } from './establishment-families';
import { TIER_ZOOM, establishmentImageOf, type EstablishmentGlyph } from './establishment-kinds';
import { FAMILY_TEXT_COLOUR } from './establishment-name-colour';
import { STREET_DETAIL_ZOOM } from './street-detail-zoom';
import type { MapLandmark } from '../published/map-landmark-file-schema';

/*
 * The big places the map names from city zoom (landmark-markers.ts), as Apple Maps does: each
 * kind's marker, an establishment's (establishment-images.ts), and the zoom it gives way at.
 * The file says from which zoom each place shows (scripts/map-landmarks/); here is until when.
 */

export interface LandmarkLook {
  glyph: EstablishmentGlyph;
  family: EstablishmentFamily;
  /** The zoom it gives way at: to the basemap's own markers, or the airport's to its terminals. */
  untilZoom: number;
}

/** Where the airport's name gives way: it stays through z13, beside its terminals' names. */
const AIRPORT_UNTIL_ZOOM = 14;

/** Where Monochrome's own park dots start (monochrome.ts, its minor landmarks). */
const PARK_DOT_ZOOM = STREET_DETAIL_ZOOM;

/** Past every zoom: the airport's terminals have no marker of the basemap's to give way to. */
export const NO_HANDOVER_ZOOM = 24;

/**
 * Each kind's look. A mall, university or hospital gives way where the basemap's own markers of
 * it start (establishments.ts, tiers 0 and 1), so nothing shows twice; a mall keeps the
 * shopping family's colour so it looks the same on either side.
 */
export const LANDMARK_LOOK: Record<MapLandmark['kind'], LandmarkLook> = {
  airport: { glyph: 'airport', family: 'transport', untilZoom: AIRPORT_UNTIL_ZOOM },
  'airport-terminal': { glyph: 'airport', family: 'transport', untilZoom: NO_HANDOVER_ZOOM },
  mall: { glyph: 'shop', family: 'shopping', untilZoom: TIER_ZOOM[0] },
  university: { glyph: 'college', family: 'education', untilZoom: TIER_ZOOM[1] },
  hospital: { glyph: 'hospital', family: 'health', untilZoom: TIER_ZOOM[1] },
  park: { glyph: 'park', family: 'park', untilZoom: PARK_DOT_ZOOM },
};

/** The landmarks as map points, each with its marker, its name's colour and its zooms. */
export function landmarkFeatures(landmarks: readonly MapLandmark[]) {
  return {
    type: 'FeatureCollection' as const,
    features: landmarks.map((landmark) => {
      const look = LANDMARK_LOOK[landmark.kind];
      return {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [...landmark.point] },
        properties: {
          id: landmark.osmId,
          kind: landmark.kind,
          name: landmark.name,
          areaHa: landmark.areaHa,
          fromZoom: landmark.fromZoom,
          untilZoom: look.untilZoom,
          image: establishmentImageOf(look.glyph),
          nameColour: FAMILY_TEXT_COLOUR[look.family],
        },
      };
    }),
  };
}
