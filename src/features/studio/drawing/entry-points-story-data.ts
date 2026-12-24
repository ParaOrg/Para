import { fn } from 'storybook/test';

import type { EntryPoint } from '@/features/routes/model/hotspot-schema';
import type { LngLat } from '@/shared/utils/geo';

import { movedBy } from './entry-point-checks';
import type { EntryPointLine, StationEntryPoints } from './station-entry-points';
import type { EntryPoints } from './use-entry-points';

/** Sample data only, for the stories: nothing here is a real station's. */

/** The middle of the sample station's box. */
export const STATION_MIDDLE: LngLat = [121.05, 14.65];

/** The sample station's box: 80 m by 40. */
export const STATION_RING: LngLat[] = [
  movedBy(STATION_MIDDLE, -40, -20),
  movedBy(STATION_MIDDLE, 40, -20),
  movedBy(STATION_MIDDLE, 40, 20),
  movedBy(STATION_MIDDLE, -40, 20),
];

/** An entry point so many metres east and north of the middle; the id is its place in the list. */
type SamplePoint = readonly [bound: EntryPoint['bound'], east: number, north: number];

export const sampleStation = (
  line: EntryPointLine,
  points: readonly SamplePoint[],
): StationEntryPoints => ({
  line,
  points: points.map(([bound, east, north], i) => ({
    id: String(i + 1),
    bound,
    at: movedBy(STATION_MIDDLE, east, north),
  })),
  opened: [],
  isSaid: false,
});

/** What the drawing says of a station's entry points, every edit an `fn()`; none by default. */
export const sampleEntryPoints = (state: Partial<EntryPoints> = {}): EntryPoints => ({
  station: null,
  isPlacing: false,
  startPlacing: fn(),
  stopPlacing: fn(),
  addAtMiddle: fn(),
  move: fn(),
  step: fn(),
  stopStepping: fn(),
  setBound: fn(),
  remove: fn(),
  selectedId: null,
  select: fn(),
  hold: fn(),
  refusal: null,
  spoken: '',
  toSave: undefined,
  onStored: fn(),
  ...state,
});
