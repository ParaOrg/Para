import { APP_TAB_HREF } from '@/shared/ui/app-tabs';

import { isNativeApp } from '../native-bridge/native-app';

/**
 * The public map on the web, from inside the Android app: the app carries the contributor page
 * alone, so its Map tab opens the site, which Android hands to the phone's browser.
 */
const SITE_MAP = 'https://www.para-commute.org/';

/** Where the Map tab goes: the public map beside this page, or the site's from the app. */
export function mapPageHref(): string {
  return isNativeApp() ? SITE_MAP : APP_TAB_HREF.map;
}
