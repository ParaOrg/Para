import { cn } from '@/shared/utils/cn';

import { FootstepsIcon } from './footsteps-icon';
import type { StretchLook, StripStretch } from './strip-parts';

/** A place along the line, as a style. */
const leftOf = (share: number) => ({ left: `${share * 100}%` });

const LOOK: Record<StretchLook, string> = {
  ride: 'h-2 rounded-full bg-map-trail-sakay',
  walk: 'border-t-8 border-dotted border-map-trail-lakad',
  // Over the stretch it is in, which shows through it.
  gap: 'h-2 bg-bg-surface opacity-65',
};
/** From one foot along a walked stretch to the next, in pixels, as on the map. */
const FOOT_EVERY_PX = 80;

interface StripLineProps {
  stretches: readonly StripStretch[];
  /** How wide the line is, in pixels. */
  linePx: number;
  /** Left out of what is being taken: thin and pale. */
  isPale?: boolean;
}

/** The strip's line itself, stretch by stretch, in the colours and the dashes the map draws it in. */
export function StripLine({ stretches, linePx, isPale = false }: StripLineProps) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-x-3.5 inset-y-0', isPale && 'opacity-45')}
    >
      {stretches.map(({ key, from, to, look }) => (
        <span
          key={key}
          data-look={look}
          className={cn('absolute top-13.5 -translate-y-1/2', LOOK[look])}
          style={{ ...leftOf(from), width: `${(to - from) * 100}%` }}
        />
      ))}
      {stretches
        .filter(({ look }) => look === 'walk')
        .flatMap(({ key, from, to }) => {
          const count = Math.floor(((to - from) * linePx) / FOOT_EVERY_PX);
          return Array.from({ length: count }, (_, i) => (
            <span
              key={`${key}-${i}`}
              className="absolute top-13.5 grid size-5 -translate-1/2 rotate-90 place-items-center rounded-full border-2 border-bg-surface bg-map-trail-lakad text-text-on-fill"
              style={leftOf(from + ((to - from) * (i + 0.5)) / count)}
            >
              <span className="size-3 *:size-full">
                <FootstepsIcon />
              </span>
            </span>
          ));
        })}
    </div>
  );
}
