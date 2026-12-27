import type { Contribution } from '../data/contributions-read';

/** 8:04 AM on January 25, 2026, in Manila. */
export const STORY_START = Date.UTC(2026, 0, 25, 0, 4);
export const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A recording made up for the stories, with what one of them says of itself. */
const recording = (id: number, over: Partial<Contribution>): Contribution => {
  const startedAt = over.startedAt ?? STORY_START;
  return {
    id: `11111111-0000-4000-8000-00000000000${id}`,
    contributorId: 'a697d4aa-0000-4000-8000-000000000001',
    phoneCode: 'a697d4',
    startedAt,
    endedAt: startedAt + 72 * MINUTE,
    receivedAt: startedAt + 80 * MINUTE,
    vehicle: 'jeep',
    startName: '',
    endName: '',
    description: '',
    distanceM: 16_400,
    movingSeconds: 3_600,
    standingSeconds: 720,
    lostSeconds: 0,
    pointCount: 4_310,
    line: [
      [121.052, 14.619],
      [121.06, 14.64],
      [121.057, 14.66],
      [121.058, 14.734],
    ],
    box: [121.052, 14.619, 121.06, 14.734],
    hiddenAt: null,
    hiddenNote: '',
    isAvailable: true,
    isWithdrawn: false,
    consentWithdrawnAt: null,
    farePhp: null,
    isUsed: false,
    ...over,
  };
};

/** A jeepney with a walk to it, its fare, its stops and a note. */
export const STORY_JEEP = recording(1, {
  startName: 'Cubao',
  endName: 'SM Fairview',
  description: 'Morning jeep, full at Philcoa',
  farePhp: 35,
  lostSeconds: 60,
});

/** Two rides with a walk between them, exactly as long as Para takes. */
export const STORY_CUT = recording(5, {
  phoneCode: '3f90c1',
  startName: 'Tala',
  endName: 'Philcoa',
  startedAt: STORY_START - 4 * DAY - 19 * MINUTE,
  endedAt: STORY_START - 4 * DAY + 341 * MINUTE,
  distanceM: 22_600,
});

/** Nothing said about the ride, and too vague everywhere to have a line. */
export const STORY_UNNAMED = recording(4, {
  phoneCode: 'd542b6',
  vehicle: null,
  startedAt: STORY_START - 3 * DAY + 606 * MINUTE,
  endedAt: STORY_START - 3 * DAY + 644 * MINUTE,
  distanceM: 6_700,
  line: null,
});

/** Its contributor withdrew their consent, as the reader gives it: no place on the map. */
export const STORY_WITHDRAWN = recording(8, {
  startName: 'Cubao',
  endName: 'Marikina',
  startedAt: STORY_START - 8 * DAY,
  endedAt: STORY_START - 8 * DAY + 40 * MINUTE,
  line: null,
  box: null,
  isAvailable: false,
  isWithdrawn: true,
  consentWithdrawnAt: STORY_START,
});

/** Hidden by an editor, who said why. */
export const STORY_HIDDEN = recording(9, {
  startName: 'Philcoa',
  endName: 'Cubao',
  hiddenAt: STORY_START + DAY,
  hiddenNote: 'A test in the yard',
});

/** Recordings as the Contributors map reads them, newest first: five waiting, two used. */
export const STORY_CONTRIBUTIONS: readonly Contribution[] = [
  STORY_JEEP,
  recording(2, {
    startName: 'SM Fairview',
    endName: 'Cubao',
    startedAt: STORY_START - DAY + 556 * MINUTE,
    endedAt: STORY_START - DAY + 614 * MINUTE,
    distanceM: 14_200,
  }),
  recording(3, {
    phoneCode: '3f90c1',
    vehicle: 'bus',
    startName: 'Novaliches',
    endName: 'Quiapo',
    startedAt: STORY_START - DAY - 122 * MINUTE,
    endedAt: STORY_START - DAY - 21 * MINUTE,
    distanceM: 21_800,
  }),
  STORY_UNNAMED,
  STORY_CUT,
  recording(6, {
    phoneCode: '3f90c1',
    vehicle: 'bus',
    startName: 'Quiapo',
    endName: 'Novaliches',
    startedAt: STORY_START - 5 * DAY + 584 * MINUTE,
    endedAt: STORY_START - 5 * DAY + 682 * MINUTE,
    distanceM: 22_100,
    isUsed: true,
  }),
  recording(7, {
    phoneCode: 'd542b6',
    startName: 'Cubao',
    endName: 'Antipolo',
    startedAt: STORY_START - 6 * DAY - 94 * MINUTE,
    endedAt: STORY_START - 6 * DAY - 29 * MINUTE,
    distanceM: 18_900,
    isUsed: true,
  }),
];
