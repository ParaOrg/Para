import type { LngLat } from '@/shared/utils/geo';

import { placeMark } from './mark-placement';
import type { RecordingGap } from './recording-gaps';
import { splitTrail } from './trail-parts';
import type { ContributionDetail } from '../data/contributions-read';

/** No walk or ride is this one: a place the phone was lost in is no part of the trail. */
const NO_PIECE = -2;

const lineFeature = (mode: string, piece: number, points: readonly { at: LngLat }[]) =>
  points.length < 2
    ? []
    : [
        {
          type: 'Feature' as const,
          properties: { mode, piece },
          geometry: { type: 'LineString' as const, coordinates: points.map(({ at }) => [...at]) },
        },
      ];

/**
 * The opened recording's line in its walk and ride parts, each with which part it is, and over them
 * where the phone lost its place: a guess from the last fix before to the first one after.
 */
export function openedData(detail: ContributionDetail | null, gaps: readonly RecordingGap[] = []) {
  const { trail, parts } = detail ?? { trail: [], parts: [] };
  return {
    type: 'FeatureCollection' as const,
    features: [
      ...splitTrail(trail, parts).flatMap(({ mode, points }, piece) =>
        lineFeature(mode, piece, points),
      ),
      ...gaps.flatMap(({ from, to }) =>
        lineFeature(
          'gap',
          NO_PIECE,
          trail.filter(({ time }) => time === from || time === to),
        ),
      ),
    ],
  };
}

/** A pin on the map: a recording's end, a stop flagged, a hinto, or a ride's name. */
export interface RecordingPin {
  /** Which thing along the opened recording it is (WayPoint); a listed recording's have none. */
  key?: string;
  kind: 'start' | 'end' | 'cut' | 'flag' | 'hinto' | 'ride';
  at: LngLat;
  /** The words with it: an end's or a stop's place, a hinto's length, a ride's name. */
  words: string;
  /** How long a hinto was, so that where they crowd the longest shows; 0 for the rest. */
  seconds?: number;
  /** A ride's trail part, for the one whose row is pointed at. */
  piece?: number;
}

/** The pins as their source takes them. */
export const pinsData = (pins: readonly RecordingPin[]) => ({
  type: 'FeatureCollection' as const,
  features: pins.map(({ key = '', kind, at, words, seconds = 0, piece = -1 }) => ({
    type: 'Feature' as const,
    properties: { key, kind, words, seconds, piece },
    geometry: { type: 'Point' as const, coordinates: [...at] },
  })),
});

/** The stops flagged on a stretch of trail, each on the trail by its time. */
export const flagPins = ({
  trail,
  marks,
}: Pick<ContributionDetail, 'trail' | 'marks'>): RecordingPin[] =>
  marks.flatMap(({ at: time }) => {
    const at = placeMark(trail, time);
    return at ? [{ kind: 'flag', at, words: '' }] : [];
  });
