import type { ComponentProps } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { DetailSignboards } from './detail-signboards';
import { routesFromHere } from './route-line-facts';
import { RoutesFromHere } from './routes-from-here';

type Boards = ComponentProps<typeof DetailSignboards>;

interface DetailBelowStopsProps extends Pick<
  Boards,
  'isEditable' | 'direction' | 'library' | 'map'
> {
  directions: readonly DirectionRow[];
  hotspots: ComponentProps<typeof RoutesFromHere>['hotspots'] & {
    hotspots: readonly HotspotRow[];
  } & Pick<Boards, 'hotspotsAlong'>;
  onOpen: (direction: DirectionRow) => void;
}

/** What follows the open route's stops: its signboards, and the other routes from where it starts. */
export function DetailBelowStops({
  directions,
  hotspots,
  onOpen,
  ...boards
}: DetailBelowStopsProps) {
  return (
    <>
      <DetailSignboards
        {...boards}
        directions={directions}
        hotspots={hotspots.hotspots}
        hotspotsAlong={hotspots.hotspotsAlong}
      />
      <RoutesFromHere
        key={boards.direction.id}
        routes={routesFromHere(boards.direction, directions, hotspots.hotspots)}
        hotspots={hotspots}
        onOpen={onOpen}
      />
    </>
  );
}
