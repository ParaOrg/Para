import type { ReactNode } from 'react';

import type { BBox, LngLat } from '@/shared/utils/geo';

import type { MatchQuality } from '../model/place-search';

/** A result from another source, listed after the places and landmarks: camera-only. */
export interface Spot {
  /** Unique among the source's spots, for the row's key. */
  id: string;
  label: string;
  /** What it is and where it comes from, under its name: "Restaurant · Overture". */
  detail: string;
  point: LngLat;
  /** What a pick fits the camera to (a street's length); without one, the camera looks at `point`. */
  box?: BBox;
}

export interface SpotMatch {
  spot: Spot;
  /** How well it matched, where the source says: the commuter's streets are listed among areas. */
  quality?: MatchQuality;
  /** Straight-line metres from where the search was made; null without a location. */
  distanceM: number | null;
}

/**
 * More results for place search, from the caller (the studio's stores and streets, the public
 * map's streets): read on the first letter, as the landmarks are, and listed after them. A pick
 * only moves the camera.
 */
export interface SpotSource {
  status: 'idle' | 'loading' | 'ready' | 'failed';
  /**
   * The status the line under a query's results shows, where it depends on the query: a street
   * file that failed fails only the queries that need it. Left out, `status`.
   */
  statusFor?: (query: string) => SpotSource['status'];
  /** Read them, once: nothing while loading, loaded or failed. */
  ask: () => void;
  /** Read them again after a failure. */
  retry: () => void;
  /**
   * The spots the query matches, best first; none until ready. Null while this query's answer is
   * still coming (the studio searches in a worker): its rows list no spots yet, and place search
   * does not call the query empty meanwhile.
   */
  search: (query: string, from: LngLat | null) => SpotMatch[] | null;
  /** What they are called in the results' lines: "stores". */
  name: string;
  /** The credit their licences ask for, for the spots listed. */
  credit: (listed: readonly Spot[]) => ReactNode;
  /** One chosen: the caller takes the camera there (the studio marks the point too). */
  onPick: (spot: Spot) => void;
}
