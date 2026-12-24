import { cn } from '@/shared/utils/cn';

import type { PillSpot } from './strip-layout';
import type { PlainMark } from './strip-parts';

interface StripMarkProps {
  mark: PlainMark;
  /** A pill's place, which may be moved off its own to stay on the strip; none for a pin. */
  pill?: PillSpot;
}

/** What a mark looks like: a round pin on the line, or a pill over it with a tick down to its place. */
export function StripMarkLook({ mark, pill }: StripMarkProps) {
  if (mark.kind === 'pin') {
    return (
      <span className="block size-7.5 rounded-full bg-bg-surface p-0.5 shadow-sm *:size-full">
        {mark.icon}
      </span>
    );
  }
  const hasWords = pill?.hasWords ?? true;
  return (
    <span
      className={cn(
        'flex h-5.75 items-center justify-center gap-0.75 rounded-full border-1-5 border-map-trail-end bg-bg-surface text-xs/4 font-semibold whitespace-nowrap text-map-trail-end',
        hasWords ? 'px-1.75' : 'w-5.75',
      )}
    >
      <span className="size-3.5 shrink-0 *:size-full">{mark.icon}</span>
      {hasWords && mark.name}
    </span>
  );
}

/** The tick from a pill down to the line, at the place itself, `left` pixels in. */
export function StripTick({ left }: { left: number }) {
  return (
    <span
      aria-hidden
      className="absolute top-9.5 h-3 w-0.5 -translate-x-1/2 bg-map-trail-end"
      style={{ left }}
    />
  );
}
