import { RouteStopSlot } from './route-stop-slot';
import type { TimelineRowState } from './route-stops-timeline-row';
import { RouteStopsTimelineRow } from './route-stops-timeline-row';
import type { RouteTripLineDetailPillContent } from './route-trip-line-detail-pill';
import { TimelineRowTap } from './timeline-row-tap';
import type { Livery } from '../model/liveries';

interface TimelineBottomEndRouteProps {
  livery: Livery;
  rail: string;
  /** A row's pressed look (STOP_PRESSED). */
  pressed: string;
  routeDirection: string;
  /** Whether the ride ends here: End's E in its slot. */
  isEnd: boolean;
  /** As the ride's end with a start, its pill in its slot; else null. */
  pill: RouteTripLineDetailPillContent | null;
  /** On a train, the destination station's code; null on the road or unknown. */
  code?: string | null;
  /** Its row's state (timelineRowStates). */
  state: TimelineRowState;
  /** Middle, the rail running on below it, over rows listed past the End. */
  variant?: 'bottom' | 'middle';
  selected: boolean;
  /** The row tapped; omitted, the row is not a control (TimelineRowTap). */
  onTap?: () => void;
}

/**
 * The timeline's last stop (RouteStopsTimeline Bottom, 4611:10957): where the trip goes; the whole
 * row is its button, which shows that end, or with a start picked makes it the ride's end.
 */
export function TimelineBottomEndRoute({
  livery,
  rail,
  pressed,
  routeDirection,
  isEnd,
  pill,
  code = null,
  state,
  variant = 'bottom',
  selected,
  onTap,
}: TimelineBottomEndRouteProps) {
  const sign = isEnd ? 'end' : null;
  return (
    <li data-testid="trip-destination" data-state={selected ? 'selected' : 'rest'}>
      <TimelineRowTap onTap={onTap} isSelected={selected} pressed={pressed}>
        <RouteStopsTimelineRow
          variant={variant}
          state={state}
          rail={rail}
          label={<span data-part="name">{routeDirection}</span>}
          slot={<RouteStopSlot livery={livery} sign={sign} pill={pill} code={code} />}
        />
      </TimelineRowTap>
    </li>
  );
}
