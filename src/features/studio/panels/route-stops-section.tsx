import { Fragment, useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { RouteStop } from './route-line-facts';
import { RouteStopRow, type StopPart } from './route-stop-row';

interface RouteStopsSectionProps {
  /** The direction's stops in the order it rides them (routeStops), those past its ends marked. */
  stops: readonly RouteStop[];
  /** Goes round: no end, its rail running on from the last stop. */
  isLoop: boolean;
  /** A stop tapped: the map moves to it. Without it the stops are only read. */
  onStop?: (id: string) => void;
  title?: string;
  /** Among a form's fields, whose headings are smaller. */
  isInForm?: boolean;
  /** How many of them to list, from the first. */
  shownCount?: number;
  testId?: string;
}

/** Which of the ride's parts a stop is: the first of its own, the last, or one between. */
function partOf(stops: readonly RouteStop[], at: number, isLoop: boolean): StopPart {
  const own = stops.filter((stop) => !stop.beyond);
  if (stops[at] === own[0]) return 'start';
  return !isLoop && stops[at] === own.at(-1) ? 'end' : 'hintuan';
}

/**
 * A route's stops on the line it draws (Figma 50:223): S, H and E in their colours down a violet
 * rail, each a button that moves the map there. Those the line passes before the Start and past
 * the End stand past a divider, each saying which.
 */
export function RouteStopsSection({
  stops,
  isLoop,
  onStop,
  title = 'Stops',
  isInForm = false,
  shownCount = stops.length,
  testId = 'route-stops',
}: RouteStopsSectionProps) {
  const heading = useId();
  const divider = (
    <li aria-hidden className="relative">
      <hr className="border-para-border-default" />
    </li>
  );
  return (
    <section aria-labelledby={heading} className={cn('flex w-full flex-col', !isInForm && 'gap-2')}>
      <h3
        id={heading}
        className={cn(
          'text-para-text-primary',
          isInForm ? 'text-sm/5 font-semibold' : 'text-base/6 font-bold',
        )}
      >
        {title}
      </h3>
      {stops.length === 0 ? (
        <p className="text-sm/5 text-para-text-secondary">
          No stops yet. Hintuans along the line show here.
        </p>
      ) : (
        <ol data-testid={testId} className="flex w-full flex-col">
          {stops.slice(0, shownCount).map((stop, i) => {
            const { beyond } = stop;
            const isFirstBeyond = !!beyond && stops[i - 1]?.beyond !== beyond;
            const isLastBefore = beyond === 'start' && stops[i + 1]?.beyond !== 'start';
            // A line can meet a place twice: an ikot does, and a line whose two ends are still one place.
            const nth = stops.slice(0, i).filter(({ id }) => id === stop.id).length;
            return (
              <Fragment key={`${stop.id}-${nth}`}>
                {isFirstBeyond && beyond === 'end' && divider}
                <RouteStopRow
                  stop={stop}
                  part={partOf(stops, i, isLoop)}
                  isFirst={i === 0}
                  isLast={i === stops.length - 1 && !isLoop}
                  onStop={onStop}
                />
                {isLastBefore && divider}
              </Fragment>
            );
          })}
        </ol>
      )}
    </section>
  );
}
