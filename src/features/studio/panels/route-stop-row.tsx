import { PAST_END_WORDS } from '@/features/routes/model/trip-timeline';
import { EndIcon, HintuanIcon, StartIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { RouteStop } from './route-line-facts';

const PART = {
  start: { word: 'Start', icon: <StartIcon />, colour: 'text-green-10' },
  hintuan: { word: 'Hintuan', icon: <HintuanIcon />, colour: 'text-green-10' },
  end: { word: 'End', icon: <EndIcon />, colour: 'text-orange-10' },
} as const;

/** What a stop is on the ride. */
export type StopPart = keyof typeof PART;

const ROW = 'flex min-h-11 w-full items-center gap-3 rounded-lg py-1.5 pr-2 pl-2 text-left';

interface RouteStopRowProps {
  stop: RouteStop;
  part: StopPart;
  /** The rail starts, or ends, at its disc. */
  isFirst: boolean;
  isLast: boolean;
  onStop?: (id: string) => void;
}

/** A stop of a route on its rail (Figma 50:223), a button when a press moves the map there. */
export function RouteStopRow({ stop, part, isFirst, isLast, onStop }: RouteStopRowProps) {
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
          className={cn(ROW, '-outline-offset-2 hover:bg-para-surface-hover')}
        >
          {row}
        </button>
      ) : (
        <div className={ROW}>{row}</div>
      )}
    </li>
  );
}
