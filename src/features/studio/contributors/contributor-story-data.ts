import type { Contribution, ContributionDetail } from '../data/contributions-read';

const T0 = Date.UTC(2026, 9, 19, 0, 0, 0);
/** An upload whose contributor typed nothing about it. */
const NOTHING_SAID = { vehicle: null, startName: '', endName: '', description: '' };

/** Uploads as the Contributors map reads them, for the stories. */
export const STORY_CONTRIBUTIONS: Contribution[] = [
  {
    id: '11111111-0000-4000-8000-000000000001',
    contributorId: 'a697d4aa-0000-4000-8000-000000000001',
    phoneCode: 'a697d4',
    contributorName: 'Maria Santos',
    startedAt: T0,
    endedAt: T0 + 1_800_000,
    receivedAt: T0 + 1_860_000,
    vehicle: 'jeep',
    startName: 'SM Fairview',
    endName: 'Cubao',
    description: 'Morning jeep, full at Commonwealth',
    distanceM: 14_200,
    movingSeconds: 1_500,
    standingSeconds: 240,
    lostSeconds: 60,
    pointCount: 1_780,
    line: [
      [121.06, 14.73],
      [121.07, 14.68],
      [121.05, 14.62],
    ],
    box: [121.05, 14.62, 121.07, 14.73],
    hiddenAt: null,
    hiddenNote: '',
    consentWithdrawnAt: null,
  },
  {
    id: '11111111-0000-4000-8000-000000000002',
    contributorId: 'd542b6aa-0000-4000-8000-000000000002',
    phoneCode: 'd542b6',
    contributorName: null,
    startedAt: T0 - 86_400_000,
    endedAt: T0 - 86_400_000 + 600_000,
    receivedAt: T0 - 86_400_000 + 700_000,
    ...NOTHING_SAID,
    distanceM: 900,
    movingSeconds: 420,
    standingSeconds: 0,
    lostSeconds: 180,
    pointCount: 420,
    line: null,
    box: [121.0, 14.6, 121.01, 14.61],
    hiddenAt: T0 - 3_600_000,
    hiddenNote: 'Walked, not a ride',
    consentWithdrawnAt: null,
  },
];

/** An upload whose contributor withdrew their consent, as the reader gives it: no place on the map. */
export const STORY_WITHDRAWN: Contribution = {
  id: '11111111-0000-4000-8000-000000000003',
  contributorId: 'a697d4aa-0000-4000-8000-000000000001',
  phoneCode: 'a697d4',
  contributorName: 'Maria Santos',
  startedAt: T0 - 172_800_000,
  endedAt: T0 - 172_800_000 + 1_200_000,
  receivedAt: T0 - 172_800_000 + 1_300_000,
  ...NOTHING_SAID,
  distanceM: 13_900,
  movingSeconds: 1_100,
  standingSeconds: 60,
  lostSeconds: 0,
  pointCount: 1_150,
  line: null,
  box: null,
  hiddenAt: null,
  hiddenNote: '',
  consentWithdrawnAt: T0,
};

export const STORY_DETAIL: ContributionDetail = {
  isAvailable: true,
  trail: [
    { time: T0, at: [121.06, 14.73], accuracyM: 6 },
    { time: T0 + 1_800_000, at: [121.05, 14.62], accuracyM: 6 },
  ],
  hintos: [{ seq: 0, startedAt: T0 + 600_000, seconds: 240, at: [121.07, 14.68] }],
  marks: [],
  parts: [{ mode: 'ride', from: T0, to: T0 + 1_800_000 }],
};

/** The same ride with two Mark presses, 8:14 and 8:31 in Manila, the first with a note. */
export const STORY_DETAIL_MARKED: ContributionDetail = {
  ...STORY_DETAIL,
  marks: [
    { at: Date.UTC(2026, 9, 19, 0, 14), note: 'Tapat ng 7-Eleven, may waiting shed' },
    { at: Date.UTC(2026, 9, 19, 0, 31), note: null },
  ],
};

/** A walk to the jeep, a ride, a walk at the end: the phone said Lakad, Sakay, Lakad. */
export const STORY_DETAIL_WALKED: ContributionDetail = {
  isAvailable: true,
  trail: [
    { time: T0, at: [121.058, 14.735], accuracyM: 6 },
    { time: T0 + 300_000, at: [121.06, 14.73], accuracyM: 6 },
    { time: T0 + 900_000, at: [121.07, 14.68], accuracyM: 6 },
    { time: T0 + 1_500_000, at: [121.05, 14.62], accuracyM: 6 },
    { time: T0 + 1_800_000, at: [121.048, 14.618], accuracyM: 6 },
  ],
  hintos: [
    { seq: 0, startedAt: T0 + 120_000, seconds: 90, at: [121.059, 14.733] },
    { seq: 1, startedAt: T0 + 600_000, seconds: 240, at: [121.07, 14.68] },
  ],
  marks: [],
  parts: [
    { mode: 'walk', from: T0, to: T0 + 300_000 },
    { mode: 'ride', from: T0 + 300_000, to: T0 + 1_500_000 },
    { mode: 'walk', from: T0 + 1_500_000, to: T0 + 1_800_000 },
  ],
};

/** The phone said Lakad for the whole recording. */
export const STORY_DETAIL_ALL_WALK: ContributionDetail = {
  ...STORY_DETAIL_WALKED,
  parts: [{ mode: 'walk', from: T0, to: T0 + 1_800_000 }],
};

/** A walk to the jeep, a ride, a walk to change, a second ride. */
export const STORY_DETAIL_TWO_RIDES: ContributionDetail = {
  isAvailable: true,
  trail: [
    { time: T0, at: [121.058, 14.735], accuracyM: 6 },
    { time: T0 + 300_000, at: [121.06, 14.73], accuracyM: 6 },
    { time: T0 + 900_000, at: [121.07, 14.68], accuracyM: 6 },
    { time: T0 + 1_150_000, at: [121.055, 14.64], accuracyM: 6 },
    { time: T0 + 1_200_000, at: [121.05, 14.62], accuracyM: 6 },
    { time: T0 + 1_500_000, at: [121.04, 14.6], accuracyM: 6 },
  ],
  hintos: [],
  marks: [],
  parts: [
    { mode: 'walk', from: T0, to: T0 + 300_000 },
    { mode: 'ride', from: T0 + 300_000, to: T0 + 1_100_000 },
    { mode: 'walk', from: T0 + 1_100_000, to: T0 + 1_200_000 },
    { mode: 'ride', from: T0 + 1_200_000, to: T0 + 1_500_000 },
  ],
};
