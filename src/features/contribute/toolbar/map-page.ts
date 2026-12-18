import { APP_TAB_HREF } from '@/shared/config/app-tabs';
import { isMapHost } from '@/shared/config/map-hosts';

import { isNativeApp } from '../native-bridge/native-app';

/**
 * Where the Map tab and Sign in's "Go to the map" go, or null where the map is not on show: on a
 * host that answers / with Coming soon (map-hosts.ts), and in the Android app, which carries the
 * contributor page alone (.scratch/commuter-accounts/issues/01-android-map-tab.md). With nowhere
 * to go, neither is drawn.
 */
export function mapPageHref(): string | null {
  if (isNativeApp() || !isMapHost(window.location.hostname)) return null;
  return APP_TAB_HREF.map;
}
