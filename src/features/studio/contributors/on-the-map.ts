/** What the Contributors map shows beside the list, each on its own switch. */
export interface OnTheMap {
  recordings: boolean;
  hintos: boolean;
  flags: boolean;
  routes: boolean;
}

/** As it opens (the studio's Figma, J1): the recordings alone. */
export const ON_THE_MAP_AT_FIRST: OnTheMap = {
  recordings: true,
  hintos: false,
  flags: false,
  routes: false,
};

/** Over an opened recording: its own hintos and stops are shown until they are taken off. */
export const WITH_OPENED_AT_FIRST: Pick<OnTheMap, 'hintos' | 'flags'> = {
  hintos: true,
  flags: true,
};
