import { cn } from '@/shared/utils/cn';

import type { StretchLook, StripStretch } from './strip-parts';

const LOOK: Record<StretchLook, string> = {
  ride: 'h-1.75 rounded-full bg-map-trail-sakay',
  walk: 'h-1.75 rounded-full bg-map-trail-lakad',
  gap: 'mx-1.5 border-t-5 border-dotted border-para-icon-danger',
  'left-out': 'h-1.75 rounded-full bg-olive-400',
};

interface StripLineProps {
  stretches: readonly StripStretch[];
}

/** The strip's line itself, stretch by stretch, in the colours the map draws it in. */
export function StripLine({ stretches }: StripLineProps) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-3.5 inset-y-0">
      {stretches.map(({ key, from, to, look }) => (
        <span
          key={key}
          data-look={look}
          className="absolute top-12.5 flex -translate-y-1/2 flex-col px-px"
          style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }}
        >
          <span className={cn('block', LOOK[look])} />
        </span>
      ))}
    </div>
  );
}
