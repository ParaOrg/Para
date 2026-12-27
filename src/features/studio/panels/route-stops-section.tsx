import { Fragment, useId, type ReactNode } from 'react';

import { PAST_END_WORDS } from '@/features/routes/model/trip-timeline';
import { EndIcon, HintuanIcon, StartIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { RouteStop } from './route-line-facts';

interface RouteStopsSectionProps {
  /** The direction's stops in the order it rides them (routeStops), those past its ends marked. */
  stops: readonly RouteStop[];
  /** Goes round: no end, its rail running on from the last stop. */
  isLoop: boolean;
  /** A stop tapped: the map moves to it. Without it the stops are only read. */
  onStop?: (id: string) => void;
  title?: string;
  /** How many of them to list, from the first. */
  shownCount?: number;
  /** Said in the list's place when the line passes nothing. */
  empty?: ReactNode;
  testId?: string;
}

const PART = {
  start: { word: 'Start', icon: <StartIcon />, colour: 'text-green-10' },
  hintuan: { word: 'Hintuan', icon: <HintuanIcon />, colour: 'text-green-10' },
  end: { word: 'End', icon: <EndIcon />, colour: 'text-orange-10' },
} as const;

type Part = keyof typeof PART;

/** Which of the ride's parts a stop is: the first of its own, the last, or one between. */
function partOf(stops: readonly RouteStop[], at: number, isLoop: boolean): Part {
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
  shownCount = stops.length,
  empty = 'No stops yet. Hintuans along the line show here.',
  testId = 'route-stops',
}: RouteStopsSectionProps) {
  const heading = useId();
  const divider = (
    <li aria-hidden className="relative">
      <hr className="border-para-border-default" />
    </li>
  );
  return (
    <section aria-labelledby={heading} className="flex w-full flex-col gap-2">
      <h3 id={heading} className="text-base/6 font-bold text-para-text-primary">
        {title}
      </h3>
      {stops.length === 0 ? (
        <p className="text-sm/5 text-para-text-secondary">{empty}</p>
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
                <StopRow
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

const ROW = 'flex w-full items-center gap-3 rounded-lg py-1.5 pr-2 pl-2 text-left';

interface StopRowProps {
  stop: RouteStop;
  part: Part;
  /** The rail starts, or ends, at its disc. */
  isFirst: boolean;
  isLast: boolean;
  onStop?: (id: string) => void;
}

function StopRow({ stop, part, isFirst, isLast, onStop }: StopRowProps) {
  const { word, icon, colour } = PART[part];
  const row = (
    <>
      <span
        aria-hidden
        className={cn(
          'relative z-10 -my-0.5 size-7 shrink-0 rounded-full bg-para-surface-default p-0.5 *:size-full',
          '-mx-0.5',
          colour,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-sm/5 font-medium break-words text-para-text-primary">
        {stop.label}
      </span>
      <span className="shrink-0 text-xs/4 font-medium text-para-text-secondary">
        {stop.beyond ? PAST_END_WORDS[stop.beyond] : word}
      </span>
    </>
  );
  return (
    <li className="relative">
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute left-4.5 z-10 w-0.75 bg-map-route-line-surface-selected',
          isFirst ? 'top-1/2' : 'top-0',
          isLast ? 'bottom-1/2' : 'bottom-0',
        )}
      />
      {onStop ? (
        <button
          type="button"
          onClick={() => onStop(stop.id)}
          className={cn(ROW, 'min-h-11 -outline-offset-2 hover:bg-para-surface-hover')}
        >
          {row}
        </button>
      ) : (
        <div className={ROW}>{row}</div>
      )}
    </li>
  );
}
