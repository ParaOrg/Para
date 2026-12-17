import type { Ref } from 'react';

import { AppTabIcon } from '@/shared/ui/app-tab-icon';
import { APP_TAB_LABEL } from '@/shared/ui/app-tabs';
import { TabBar, type TabBarItem } from '@/shared/ui/tab-bar';

import { mapPageHref } from './map-page';
import type { ToolbarTab } from './toolbar-tabs';
import { useSlidingPill } from './use-sliding-pill';
import { useToolbarSlide } from './use-toolbar-slide';

import '../screens/start-icons.css';

interface BottomToolbarProps {
  /** The screen showing: its tab is the marked one. */
  current?: Exclude<ToolbarTab, 'map'>;
  /** Record: back to Start. */
  onOpenRecord?: () => void;
  /** History, a tab of its own only in a build with no accounts. */
  onOpenHistory?: () => void;
  /** Account. Left out in a build with no accounts, which has History in its place. */
  onOpenAccount?: () => void;
  /** A finger landing on a tab, before its tap: the page fetches that tab's screen ahead. */
  onTabPointerDown?: (tab: ToolbarTab) => void;
  /** The History tab, so focus can come back to it when History closes. */
  historyRef?: Ref<HTMLButtonElement>;
  /** The Account tab, so focus can come back to it when Account closes. */
  accountRef?: Ref<HTMLButtonElement>;
}

/**
 * The app's tabs on the contributor page (TabBar): Map, the public map, another page; Record; and
 * Account. History lives inside Account, which stays marked over it and takes it back there; a
 * build with no accounts has History in Account's place. The page draws one, over Record, History
 * and Account alike, and never draws it again between them: the screens slide under it, and only
 * its pill moves, to the tab marked.
 */
export function BottomToolbar({
  current = 'record',
  onOpenRecord,
  onOpenHistory,
  onOpenAccount,
  onTabPointerDown,
  historyRef,
  accountRef,
}: BottomToolbarProps) {
  const hasAccount = onOpenAccount !== undefined || current === 'account';
  const marked: ToolbarTab = current === 'history' && hasAccount ? 'account' : current;
  const { barRef, pillRef } = useSlidingPill(marked);
  const mapHref = mapPageHref();
  // Hold and slide the pill along the bar to another tab (use-toolbar-slide.ts).
  const openers: Record<ToolbarTab, (() => void) | undefined> = {
    map: () => window.location.assign(mapHref),
    record: onOpenRecord,
    history: onOpenHistory,
    account: onOpenAccount,
  };
  useToolbarSlide({
    barRef,
    pillRef,
    current: marked,
    onPick: (tab) => openers[tab]?.(),
    onTabReached: onTabPointerDown,
  });
  // The screen showing has nowhere to go: its tab is words, not a button.
  const tabItem = (tab: Exclude<ToolbarTab, 'map'>, ref?: Ref<HTMLButtonElement>) => ({
    name: tab,
    onClick: tab === current ? undefined : openers[tab],
    onPointerDown: () => onTabPointerDown?.(tab),
    ref,
  });
  const items: TabBarItem[] = [
    { name: 'map', label: APP_TAB_LABEL.map, icon: <AppTabIcon tab="map" />, href: mapHref },
    { ...tabItem('record'), label: APP_TAB_LABEL.record, icon: <AppTabIcon tab="record" /> },
    hasAccount
      ? {
          ...tabItem('account', accountRef),
          label: APP_TAB_LABEL.account,
          icon: <AppTabIcon tab="account" />,
        }
      : {
          ...tabItem('history', historyRef),
          label: 'History',
          icon: <span aria-hidden className="start-icon start-icon-history-tab size-6" />,
        },
  ];
  return (
    <TabBar
      items={items}
      marked={marked}
      barRef={barRef}
      pillRef={pillRef}
      barClassName="tab-toolbar"
    />
  );
}
