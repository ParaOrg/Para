import type { ComponentProps, ReactNode } from 'react';

import { APP_TAB_HREF, APP_TAB_LABEL, APP_TABS, type AppTab } from '@/shared/config/app-tabs';
import { cn } from '@/shared/utils/cn';
import { rideClockTime, rideTimeInWords, type RideClock } from '@/shared/utils/ride-clock';

import { AppTabIcon } from './app-tab-icon';
import { TabBar, type TabBarItem } from './tab-bar';

import './app-tab-bar.css';
import './ride-icons.css';

interface LinkTarget extends Pick<TabBarItem, 'onPointerDown'> {
  href: string;
  onClick?: never;
  ref?: never;
}

interface ButtonTarget extends Pick<TabBarItem, 'onPointerDown' | 'ref'> {
  onClick: () => void;
  href?: never;
}

/** Where a tab goes: another page, as a link, or a screen of this one, as a button. */
export type AppTabTarget = LinkTarget | ButtonTarget;

interface AppTabBarProps extends Pick<
  ComponentProps<typeof TabBar>,
  'barRef' | 'pillRef' | 'barClassName'
> {
  /** The tab whose screen is showing. */
  marked: AppTab;
  /**
   * Where tabs go, for each that is not simply a link to its page (APP_TAB_HREF). The marked tab
   * goes nowhere unless named here.
   */
  targets?: Partial<Record<AppTab, AppTabTarget>>;
  /** The tabs drawn: all three, but for a page with no map to offer. */
  tabs?: readonly AppTab[];
  /** The ride being recorded or paused: the Record tab shows its time in place of its word. */
  ride?: RideClock;
}

const RIDE_COLOUR = {
  recording: 'text-direction-end-fill',
  paused: 'text-text-primary',
} satisfies Record<RideClock['state'], string>;

function tabIcon(tab: AppTab): ReactNode {
  if (tab !== 'map') return <AppTabIcon tab={tab} />;
  return <span aria-hidden className="app-tab-icon app-tab-bar-map-icon size-6" />;
}

/** The Record tab while a ride is on. Its name says the time to the minute, as RideSign's does. */
function rideTab({ state, elapsedSeconds }: RideClock): Pick<TabBarItem, 'icon' | 'label'> {
  const colour = RIDE_COLOUR[state];
  return {
    icon: (
      <span className={colour}>
        {state === 'recording' ? (
          tabIcon('record')
        ) : (
          <span aria-hidden className="ride-icon ride-icon-pause size-6" />
        )}
      </span>
    ),
    label: (
      <>
        <span aria-hidden className={cn('font-bold tabular-nums', colour)}>
          {rideClockTime(elapsedSeconds)}
        </span>
        <span className="sr-only">
          {`${APP_TAB_LABEL.record}, ${state}, ${rideTimeInWords(elapsedSeconds)}`}
        </span>
      </>
    ),
  };
}

/**
 * Figma's TabBar (5417:4142): the app's own tabs, Map, Record and Account, on the bar every page
 * draws them with (TabBar), and the ride's time on Record while one is on.
 * The wrapper that places it at the page's foot owns the phone's safe-area inset.
 */
export function AppTabBar({ marked, targets = {}, tabs = APP_TABS, ride, ...bar }: AppTabBarProps) {
  const items = tabs.map((tab): TabBarItem<AppTab> => {
    const ownPage = tab === marked ? {} : { href: APP_TAB_HREF[tab] };
    return {
      name: tab,
      label: APP_TAB_LABEL[tab],
      icon: tabIcon(tab),
      ...(tab === 'record' && ride && rideTab(ride)),
      ...(targets[tab] ?? ownPage),
    };
  });
  return <TabBar {...bar} items={items} marked={marked} />;
}
