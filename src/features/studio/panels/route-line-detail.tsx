import { useId, useState, type ReactNode, type Ref } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import type { AddWay } from './add-way';
import type { DirectionTab } from './direction-tabs';
import type { RouteFacts, RouteStatus, RouteStop } from './route-line-facts';
import { RouteLineTabs, tabIdOf } from './route-line-tabs';
import { RouteNumbers } from './route-numbers';
import { RouteStatusPill } from './route-status-pill';
import { RouteStopsSection } from './route-stops-section';
import { UndrawnWay } from './undrawn-way';
import { ReadingSheet } from '../common/reading-sheet';

export interface RouteLineDetailProps {
  /** The open direction's name as the map keeps it: what the suites and a screen reader call it. */
  label: string;
  /** "Cubao to Marikina", or an ikot's own name. */
  title: string;
  /** ⋮, at the title's right. */
  menu?: ReactNode;
  status: RouteStatus;
  /** What it is, in a line (aboutLine). */
  about: string;
  /** One per direction (directionTabs); none for a loop, which has no tabs. */
  tabs: readonly DirectionTab[];
  /** The direction shown. */
  selectedId: string;
  /** Another drawn direction's tab picked. */
  onSelect: (directionId: string) => void;
  /** Adds the direction not drawn yet, from its tab; absent where read-only. */
  onAddRoute?: (how: AddWay) => void;
  facts: RouteFacts;
  /** Over the actions: another editor's draft, a delete on its way or stopped. */
  notice?: ReactNode;
  /** Edit route, Extend and Export (RouteLineActions). */
  actions: ReactNode;
  stops: readonly RouteStop[];
  onStop: (id: string) => void;
  /** Its signboards: the boards to switch (RouteSignboards), or to read (RouteSignboardsSection). */
  signboards: ReactNode;
  /** The other routes out of the same place (RoutesFromHere). */
  fromHere: ReactNode;
  onBack: () => void;
  /** Kept behind what was opened from it, the signboard library. */
  hidden?: boolean;
  height?: SheetHeight;
  ref?: Ref<HTMLDivElement>;
}

/**
 * One route to read (Figma 50:223): its name, a tab for each way, its length, fare and stops, what
 * can be done with it, then its stops, its signboards and the other routes from where it starts.
 * A way not drawn yet has its tab too, with the ways to add it.
 */
export function RouteLineDetail({
  label,
  title,
  menu,
  status,
  about,
  tabs,
  selectedId,
  onSelect,
  onAddRoute,
  facts,
  notice,
  actions,
  stops,
  onStop,
  signboards,
  fromHere,
  onBack,
  hidden,
  height,
  ref,
}: RouteLineDetailProps) {
  const panelId = useId();
  const [undrawnId, setUndrawnId] = useState<string | null>(null);
  const undrawn = tabs.find((tab) => tab.direction.id === undrawnId && !tab.isDrawn);
  const tabId = undrawn?.direction.id ?? selectedId;
  const hasTabs = tabs.length > 0;
  const handleTab = ({ direction, isDrawn }: DirectionTab) => {
    setUndrawnId(isDrawn ? null : direction.id);
    if (isDrawn && direction.id !== selectedId) onSelect(direction.id);
  };
  return (
    // The whole panel, its title's row too, for the suites to find: it draws no box of its own.
    <div data-testid="route-line-detail" className="contents">
      <ReadingSheet
        testId="card"
        label={label}
        title={title}
        menu={menu}
        backLabel="Back"
        onBack={onBack}
        hidden={hidden}
        height={height}
        ref={ref}
      >
        {(about || status !== 'unknown') && (
          <div className="flex items-center justify-between gap-2 text-sm/5 text-para-text-secondary">
            {about}
            <RouteStatusPill status={status} />
          </div>
        )}
        {hasTabs && (
          <RouteLineTabs tabs={tabs} selectedId={tabId} panelId={panelId} onSelect={handleTab} />
        )}
        <div
          id={panelId}
          role={hasTabs ? 'tabpanel' : undefined}
          aria-labelledby={hasTabs ? tabIdOf(panelId, tabId) : undefined}
          className="flex flex-col gap-4 @float:gap-6"
        >
          {undrawn ? (
            <UndrawnWay onAdd={onAddRoute} />
          ) : (
            <>
              <RouteNumbers facts={facts} />
              <div className="flex flex-col gap-3">
                {notice}
                {actions}
              </div>
              <RouteStopsSection stops={stops} isLoop={facts.isLoop} onStop={onStop} />
              {signboards}
              {fromHere}
            </>
          )}
        </div>
      </ReadingSheet>
    </div>
  );
}
