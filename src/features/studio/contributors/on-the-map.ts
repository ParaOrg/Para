/** What the Contributors map shows beside the list, each on its own switch. */
export interface OnTheMap {
  recordings: boolean;
  hintos: boolean;
  flags: boolean;
  routes: boolean;
}

/** As it opens (5455:8343): the recordings alone. */
export const ON_THE_MAP_AT_FIRST: OnTheMap = {
  recordings: true,
  hintos: false,
  flags: false,
  routes: false,
};
