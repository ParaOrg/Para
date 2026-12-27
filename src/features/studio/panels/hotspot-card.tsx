import {
  useEffectEvent,
  useLayoutEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { drawnDepartures } from '@/features/routes/model/departures';
import { hotspotLabel, type Hotspot, type HotspotKind } from '@/features/routes/model/hotspots';
import { siblingsOf } from '@/features/routes/model/places';
import type { Direction } from '@/features/routes/model/routes';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { HotspotRoutes } from './hotspot-routes';
import { HotspotSiblings } from './hotspot-siblings';
import { hotspotLine } from './panel-small-words';
import type { RouteStatus } from './route-line-facts';
import { RouteStatusPill } from './route-status-pill';
import { ReadingSheet } from '../common/reading-sheet';

const WHAT_FOR = {
  terminal: 'Terminal · routes start here',
  hintuan: 'Hintuan · wait and board here',
} satisfies Record<HotspotKind, string>;

interface HotspotCardProps<V extends Direction> {
  hotspot: Hotspot;
  /** Whether it is on the public map or has a draft; nothing until known. */
  status: RouteStatus;
  /** "Changed 2 hours ago, by you", in place of what kind of place it is. */
  changed?: string | null;
  /** The directions linked to it, in the order it lists them. */
  linked: readonly V[];
  /** Every hotspot, for the place this box is part of, and what the rows measure their rides by. */
  hotspots: ComponentProps<typeof HotspotRoutes>['hotspots'];
  onRoute: (direction: V) => void;
  onPoint: (direction: V | null) => void;
  /** The directions it lists, for the map to light; null once it closes. */
  onShown: (ids: readonly string[] | null) => void;
  /** Another box of its place: the map shows it instead. */
  onSibling: (id: string) => void;
  /** What stands in the way of changing it, said before its routes, in sight on a phone too. */
  notice?: ReactNode;
  /** Edit and Take down; absent where it can only be looked at. */
  actions?: ReactNode;
  onClose: () => void;
  /** Kept but not shown, behind the route picked from it. */
  hidden?: boolean;
  height?: SheetHeight;
}

/**
 * One terminal or hintuan (Figma G5, 52:1498): what it is, the place it is part of, and the routes
 * through it, one way round. Outbound as drawn, as editors think in drawn directions, and ⇄ for
 * the way back; linked one way only, that way, with nothing to switch to.
 */
export function HotspotCard<V extends Direction>({
  hotspot,
  status,
  changed,
  linked,
  hotspots,
  onRoute,
  onPoint,
  onShown,
  onSibling,
  notice,
  actions,
  onClose,
  hidden,
  height,
}: HotspotCardProps<V>) {
  const label = hotspotLabel(hotspot);
  const [isFlipped, setIsFlipped] = useState(false);
  const there = drawnDepartures(linked, false);
  const back = drawnDepartures(linked, true);
  const isTwoWay = there.length > 0 && back.length > 0;
  const isBack = isTwoWay ? isFlipped : back.length > 0;
  const routes = (isBack ? back : there).flatMap((p) => p.directions.map((d) => d.v));

  // The lines it lists, lit before the first paint, and let go once it closes; told only when they
  // change, whatever function the caller hands down.
  const shownKey = routes.map((v) => v.id).join('\n');
  const tell = useEffectEvent(onShown);
  useLayoutEffect(() => {
    tell(shownKey ? shownKey.split('\n') : []);
    return () => tell(null);
  }, [shownKey]);

  return (
    <ReadingSheet
      testId="card"
      label={label}
      title={label}
      smallLine={hotspotLine(hotspot, routes.length)}
      detail={
        label !== hotspot.name && (
          <p className="text-sm/5 break-words text-para-text-secondary">{hotspot.name}</p>
        )
      }
      backLabel="Close"
      onBack={onClose}
      hidden={hidden}
      height={height}
      foot={actions}
    >
      <div className="flex flex-col gap-2 text-sm/5 text-para-text-secondary">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <RouteStatusPill status={status} />
          {changed ?? WHAT_FOR[hotspot.kind]}
        </p>
        {hotspot.note && <p className="break-words">{hotspot.note}</p>}
      </div>
      {notice}
      <HotspotSiblings
        hotspot={hotspot}
        place={label}
        siblings={siblingsOf(hotspot, hotspots.hotspots)}
        onSibling={onSibling}
      />
      <HotspotRoutes
        kind={hotspot.kind}
        routes={routes}
        hotspots={hotspots}
        isBack={isBack}
        onFlip={isTwoWay ? () => setIsFlipped((flipped) => !flipped) : undefined}
        onRoute={onRoute}
        onPoint={onPoint}
      />
    </ReadingSheet>
  );
}
