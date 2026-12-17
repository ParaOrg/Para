/*
 * The three tabs both web pages draw at their foot (tab-bar.tsx): the public map at /, and the
 * contributor page at /contribute/, where Record is its Start and Account its profile, or Sign in
 * for a phone with no account. Plain values, no React, so a unit check can read them.
 */

export type AppTab = 'map' | 'record' | 'account';

/** The tabs in the order they stand, left to right. */
export const APP_TABS: readonly AppTab[] = ['map', 'record', 'account'];

/** Each tab's words. */
export const APP_TAB_LABEL: Readonly<Record<AppTab, string>> = {
  map: 'Map',
  record: 'Record',
  account: 'Account',
};

/**
 * Where each tab goes from a page it is not on. Account is the contributor page's `#profile`
 * (screen-routes.ts): signed out, that page shows Sign in, with Create an account and Forgot
 * password beside it.
 */
export const APP_TAB_HREF: Readonly<Record<AppTab, string>> = {
  map: '/',
  record: '/contribute/',
  account: '/contribute/#profile',
};
