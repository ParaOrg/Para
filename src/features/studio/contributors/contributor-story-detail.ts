import type { LngLat } from '@/shared/utils/geo';

import { alongTheWay } from './along-the-way';
import { MINUTE, STORY_CUT, STORY_JEEP, STORY_START } from './contributor-story-data';
import { stretchesOf } from './recording-stretches';
import type { OpenedRecordingState } from './use-opened-recording';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

const fix = (startedAt: number, minute: number, at: LngLat) => ({
  time: startedAt + minute * MINUTE,
  at,
  accuracyM: 6,
});
const at = (minute: number) => STORY_START + minute * MINUTE;

/** Fourteen minutes of walking, then a jeepney with three stops flagged and three hintos. */
export const STORY_JEEP_DETAIL: ContributionDetail = {
  trail: [
    fix(STORY_START, 0, [121.052, 14.619]),
    fix(STORY_START, 14, [121.055, 14.626]),
    fix(STORY_START, 22, [121.06, 14.64]),
    fix(STORY_START, 37, [121.057, 14.66]),
    fix(STORY_START, 54, [121.056, 14.7]),
    fix(STORY_START, 72, [121.058, 14.734]),
  ],
  hintos: [
    { seq: 0, startedAt: at(27), seconds: 120, at: [121.059, 14.647] },
    { seq: 1, startedAt: at(40), seconds: 240, at: [121.057, 14.667] },
    { seq: 2, startedAt: at(61), seconds: 180, at: [121.057, 14.713] },
  ],
  marks: [
    { at: at(22), note: 'Hintuan' },
    { at: at(37), note: 'Many get off here' },
    { at: at(54), note: null },
  ],
  parts: [
    { mode: 'walk', from: at(0), to: at(14) },
    { mode: 'ride', from: at(14), to: at(72) },
  ],
};

const CUT_START = STORY_CUT.startedAt;
const cutAt = (minute: number) => CUT_START + minute * MINUTE;

/** A walk to a jeepney, a walk to change, a second jeepney still going at six hours. */
export const STORY_CUT_DETAIL: ContributionDetail = {
  trail: [
    fix(CUT_START, 0, [121.05, 14.73]),
    fix(CUT_START, 20, [121.052, 14.724]),
    fix(CUT_START, 55, [121.055, 14.7]),
    fix(CUT_START, 160, [121.05, 14.64]),
    fix(CUT_START, 182, [121.055, 14.632]),
    fix(CUT_START, 360, [121.08, 14.55]),
  ],
  hintos: [],
  marks: [{ at: cutAt(55), note: 'Lipat dito' }],
  parts: [
    { mode: 'walk', from: cutAt(0), to: cutAt(20) },
    { mode: 'ride', from: cutAt(20), to: cutAt(160) },
    { mode: 'walk', from: cutAt(160), to: cutAt(182) },
    { mode: 'ride', from: cutAt(182), to: cutAt(360) },
  ],
};

/** The phone said Lakad for the whole recording. */
export const STORY_ALL_WALK_DETAIL: ContributionDetail = {
  ...STORY_JEEP_DETAIL,
  hintos: [],
  marks: [],
  parts: [{ mode: 'walk', from: at(0), to: at(72) }],
};

/** Where the stories' flagged stops and hintos are near; a stop past them all is near nothing. */
const NEAR = new Map([
  [22, 'Near Anonas'],
  [27, 'Near Anonas'],
  [37, 'Near Philcoa'],
  [40, 'Near Philcoa'],
  [55, 'Near Liwasan'],
]);

/** An opened recording as useOpenedRecording gives it, read whole. */
export const storyOpened = (
  c: Contribution = STORY_JEEP,
  detail: ContributionDetail | null = STORY_JEEP_DETAIL,
): Omit<
  OpenedRecordingState,
  'opened' | 'open' | 'close' | 'closedId' | 'pins' | 'isTakingPart' | 'takePart'
> => ({
  detail,
  openings: 1,
  isAvailable: c.isAvailable,
  isReading: false,
  hasFailed: false,
  retry: () => undefined,
  stretches: detail ? stretchesOf(c, detail) : [],
  way: detail ? alongTheWay(c, detail) : [],
  placeOf: ({ time }) => NEAR.get((time - c.startedAt) / MINUTE) ?? 'No nearby place',
  highlightedPiece: null,
  highlight: () => undefined,
});
