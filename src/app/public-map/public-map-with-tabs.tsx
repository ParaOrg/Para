import { useRef } from 'react';

import { useIsWhatsNewOpen } from '@/features/published-map';
import { useMapCredits } from '@/features/routes/map/use-map-credits';
import { APP_TAB_HREF, APP_TAB_LABEL, APP_TABS } from '@/shared/config/app-tabs';
import { AppTabIcon } from '@/shared/ui/app-tab-icon';
import { TabBar, type TabBarItem } from '@/shared/ui/tab-bar';

import { isContributorPageOn } from './contributor-page-hosts';
import { PublicMapApp } from './public-map-app';

/** Map is this page; Record and Account are the contributor page's (APP_TAB_HREF). */
const TABS: readonly TabBarItem[] = APP_TABS.map((tab) => ({
  name: tab,
  label: APP_TAB_LABEL[tab],
  icon: <AppTabIcon tab={tab} />,
  href: tab === 'map' ? undefined : APP_TAB_HREF[tab],
}));

/**
 * No tabs in the studio's Public map panel, which frames this page here (public-view-content.tsx),
 * nor where the contributor page is off, since Record and Account are its own screens: there the
 * map stands alone, as in that panel.
 */
const HAS_TABS =
  isContributorPageOn(window.location.hostname) &&
  new URLSearchParams(window.location.search).get('studio-public') !== '1';

/**
 * The public map with the app's tabs under it. The tabs stand in a strip of their own below the
 * map, not over it, so the map's sheets and cards rise from the strip's top and never meet them;
 * the strip takes the phone's gesture bar, so the map's box does not (`data-map-foot-box`,
 * map-frame.css). The map's credits are held here so the strip goes out of reach with the map
 * while they or What's new are open. A stand-in placement until the owner designs it.
 */
export function PublicMapWithTabs() {
  const mapBox = useRef<HTMLDivElement>(null);
  const credits = useMapCredits(mapBox);
  const isWhatsNewOpen = useIsWhatsNewOpen();
  return (
    <div className="flex h-full flex-col bg-surface">
      <div
        ref={mapBox}
        data-map-foot-box={HAS_TABS || undefined}
        className="relative min-h-0 flex-1"
      >
        <PublicMapApp credits={credits} />
      </div>
      {HAS_TABS && (
        <div
          inert={credits.state === 'open' || isWhatsNewOpen}
          className="shrink-0 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <TabBar items={TABS} marked="map" />
        </div>
      )}
    </div>
  );
}
