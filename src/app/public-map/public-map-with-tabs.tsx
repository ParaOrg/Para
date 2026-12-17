import { AppTabIcon } from '@/shared/ui/app-tab-icon';
import { APP_TAB_HREF, APP_TAB_LABEL, APP_TABS } from '@/shared/ui/app-tabs';
import { TabBar, type TabBarItem } from '@/shared/ui/tab-bar';

import { PublicMapApp } from './public-map-app';

/** Map is this page; Record and Account are the contributor page's (APP_TAB_HREF). */
const TABS: readonly TabBarItem[] = APP_TABS.map((tab) => ({
  name: tab,
  label: APP_TAB_LABEL[tab],
  icon: <AppTabIcon tab={tab} />,
  href: tab === 'map' ? undefined : APP_TAB_HREF[tab],
}));

/**
 * The public map with the app's tabs under it. The tabs stand in a strip of their own below the
 * map, not over it, so the map's sheets and cards rise from the strip's top and never meet them;
 * the strip takes the phone's gesture bar. A stand-in placement until the owner designs it.
 */
export function PublicMapWithTabs() {
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="relative min-h-0 flex-1">
        <PublicMapApp />
      </div>
      <div className="shrink-0 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <TabBar items={TABS} marked="map" />
      </div>
    </div>
  );
}
