import type { ComponentProps } from 'react';

import { useTripTimeline } from '@/features/routes/cards/use-trip-timeline';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop, type Direction } from '@/features/routes/model/routes';
import { directionRowParts } from '@/features/routes/model/row-name';
import { wholeRideMetres } from '@/features/routes/model/trip-timeline';

import { RouteRow } from './route-row';
import { directionTitle } from '../common/direction-title';
import { kmWords, modeWord } from '../common/direction-words';
import { RideIcon } from '../common/ride-icon';
import { rideTone } from '../common/ride-tones';

type DirectionRowProps = Omit<
  ComponentProps<typeof RouteRow>,
  'detail' | 'icon' | 'name' | 'tone'
> & {
  direction: Direction;
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'hotspots' | 'hotspotsAlong'>;
  /** Last in its line: "both ways". */
  extra?: string;
};

/** A route's direction as a row: what rides it, its via, and how long the ride is from end to end. */
export function DirectionRow({ direction, hotspots, extra, ...row }: DirectionRowProps) {
  const timeline = useTripTimeline(direction, hotspots);
  const { via } = directionRowParts(direction);
  const detail = [
    modeWord(direction) ?? 'No vehicle yet',
    via && `via ${via}`,
    isLoop(direction) && 'goes round',
    timeline && kmWords(wholeRideMetres(direction, timeline.span)),
    extra,
  ];
  return (
    <RouteRow
      data-direction={direction.id}
      {...row}
      tone={rideTone(direction.route)}
      icon={<RideIcon mode={direction.route?.mode} />}
      name={directionTitle(direction)}
      detail={detail.filter(Boolean).join(' · ')}
    />
  );
}
