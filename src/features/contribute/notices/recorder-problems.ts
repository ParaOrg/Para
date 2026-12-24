import type { PageProblem } from './page-problem';

// What the recorder tells of. A toast's title is one line, about 30 characters on a phone; the
// line under it says what to do.

export const STORAGE_PROBLEM: PageProblem = {
  id: 'storage',
  icon: 'warning',
  title: 'Recording not kept',
  body: 'Close other tabs of this page and try again.',
};

/**
 * Another account's ride, still open, that the phone will not save: it is tried again by itself,
 * and no ride can start until it is saved.
 */
// TODO: the owner's words; these are a proposal.
export const ANOTHERS_RIDE_PROBLEM: PageProblem = {
  id: 'anothers-ride',
  icon: 'warning',
  title: 'You can’t record yet',
  body: 'A ride from another account is still being saved on this phone. Para keeps trying.',
};

/** The same, where the phone refused to keep it: most often, it is full. */
export const ANOTHERS_RIDE_REFUSED_PROBLEM: PageProblem = {
  ...ANOTHERS_RIDE_PROBLEM,
  body: `${ANOTHERS_RIDE_PROBLEM.body} Free some space if this stays.`,
};

export const OTHER_TAB_PROBLEM: PageProblem = {
  id: 'other-tab',
  icon: 'warning',
  title: 'Para is open in another tab',
  body: 'Record in that tab, or close it and reload this one.',
};

/** The app's location permission is off. */
export const LOCATION_OFF_PROBLEM: PageProblem = {
  id: 'location',
  icon: 'location',
  title: 'Location is off for Para',
  body: 'Turn it on in the phone’s Settings, under Apps, Para, Permissions, then start again.',
};

/** The browser blocks location for the page. */
export const LOCATION_BLOCKED_PROBLEM: PageProblem = {
  id: 'location',
  icon: 'location',
  title: 'Location is blocked',
  body: 'Allow it in the browser settings, then start again.',
};

export const POSITION_UNAVAILABLE_PROBLEM: PageProblem = {
  id: 'location',
  icon: 'location',
  title: 'Can’t find where you are',
  body: 'Check that location is on.',
};

export const POSITION_TIMEOUT_PROBLEM: PageProblem = {
  id: 'location',
  icon: 'location',
  title: 'Finding you took too long',
  body: 'Check that location is on, then try again.',
};
