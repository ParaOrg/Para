import { Fragment, useId } from 'react';

import { PAST_END_WORDS } from '@/features/routes/model/trip-timeline';
import { cn } from '@/shared/utils/cn';

import type { RouteStop } from './route-line-facts';

interface RouteStopsSectionProps {
  /** The direction's stops in the order it rides them (routeStops), those past its ends marked. */
  stops: readonly RouteStop[];
  /** A stop tapped: the map moves to it. */
  onStop: (id: string) => void;
}

/**
 * The route line detail's Route Stops (4905:28411): one row per stop on a rail in Text/tertiary,
 * each dot white within it, the rail rounded off at the first and the last; the stop's name in
 * Medium 14/20 over a hairline. A row is a button that moves the map to its stop. The stops the
 * line passes before the Start and past the End are the same rows, apart from the ends by a
 * full-width divider, the trip ends card's line, the rail running through it; a screen reader hears
 * which end, before the first of each. With none yet, a line saying where they come from.
 */
export function RouteStopsSection({ stops, onStop }: RouteStopsSectionProps) {
  const heading = useId();
  const divider = (
    <li aria-hidden className="relative">
      <hr className="border-t-0-6 border-stroke-tertiary" />
      <span className="absolute inset-y-0 left-0 w-4 bg-text-tertiary" />
    </li>
  );
  return (
    <section aria-labelledby={heading} className="flex w-full flex-col gap-2.5">
      <h3 id={heading} className="text-base-lower/6 font-bold text-text-primary">
        Route Stops
      </h3>
      {stops.length === 0 ? (
        <p className="text-sm/5 text-content-tertiary">
          No stops yet — hintuans along the line show here
        </p>
      ) : (
        <ol data-testid="route-stops" className="flex w-full flex-col">
          {stops.map((stop, i) => {
            const beyond = stop.beyond;
            const isFirstBeyond = !!beyond && stops[i - 1]?.beyond !== beyond;
            const isLastBefore = beyond === 'start' && stops[i + 1]?.beyond !== 'start';
            return (
              <Fragment key={stop.id}>
                {isFirstBeyond && beyond === 'end' && divider}
                <RouteStopRow
                  stop={stop}
                  prefix={isFirstBeyond && beyond ? PAST_END_WORDS[beyond] : undefined}
                  isFirst={i === 0}
                  isLast={i === stops.length - 1}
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

interface RouteStopRowProps {
  stop: RouteStop;
  /** Said to a screen reader before its name, unseen: the first stop past an end says which. */
  prefix?: string;
  isFirst: boolean;
  isLast: boolean;
  onStop: (id: string) => void;
}

/** One stop on the rail: its dot, and its name as a button that moves the map to it. */
function RouteStopRow({ stop, prefix, isFirst, isLast, onStop }: RouteStopRowProps) {
  return (
    <li className="flex w-full items-stretch gap-2">
      <span aria-hidden className="flex w-4 shrink-0 flex-col items-center">
        <span className={cn('h-2.5 w-full', !isFirst && 'bg-text-tertiary')} />
        <span
          className={cn(
            'flex w-full justify-center bg-text-tertiary p-1',
            isFirst && 'rounded-t-full',
            isLast && 'rounded-b-full',
          )}
        >
          <span className="size-2 rounded-full bg-content-inverse" />
        </span>
        <span className={cn('w-full flex-1', !isLast && 'bg-text-tertiary')} />
      </span>
      <button
        type="button"
        onClick={() => onStop(stop.id)}
        className="min-w-0 flex-1 border-b-0-6 border-border-secondary pt-2 pb-3 text-left text-sm/5 font-medium text-text-primary"
      >
        {prefix && <span className="sr-only">{prefix}, </span>}
        {stop.label}
      </button>
    </li>
  );
}
