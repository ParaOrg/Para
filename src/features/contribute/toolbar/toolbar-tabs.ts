/**
 * The toolbar's tabs, by the name each carries (TAB_ATTR): the app's three (app-tabs.ts), and
 * History, which stands in Account's place in a build with no accounts.
 */
export const TOOLBAR_TABS = ['map', 'record', 'history', 'account'] as const;

export type ToolbarTab = (typeof TOOLBAR_TABS)[number];

/** The tabs of this page's own screens: every one but Map, which is another page. */
export type ScreenTab = Exclude<ToolbarTab, 'map'>;
