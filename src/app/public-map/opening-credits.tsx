import { Fragment } from 'react';

import { useHostDrawing } from '@/features/routes/map/basemap-host-drawing';
import { basemapHost } from '@/shared/config/env';
import { FRAMED_SHARE, slide } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

import { creditsLine } from './credits-line';
import { useCreditsLine, type CreditsLineFacts } from './use-credits-line';

interface OpeningCreditsProps extends CreditsLineFacts {
  /** A sheet lies along the bottom (`--dock-y`), not the explore cards (`--dock-foot`). */
  isDocked: boolean;
}

/**
 * The map's credits in one line of small text as the public map opens, then faded away: the
 * licences ask for them in a corner of the map with nothing tapped, and after that a tap away
 * (the Map Style card's last row). On a phone at the bottom left, 8 over the sheet and following
 * it as the locate-me column at its right does, on two lines where one has no room; where the
 * cards float on the left (`@float:`), at the bottom right, beside locate-me. Every tap goes
 * through it to the map: the credits' links are in the sheet. Faded, the words stay for a screen
 * reader, which is never cut off mid-line by the clock.
 */
export function OpeningCredits({ isDocked, ...facts }: OpeningCreditsProps) {
  const isShown = useCreditsLine(facts);
  const credits = creditsLine(useHostDrawing(basemapHost));
  const y = isDocked
    ? `max(var(--dock-y, 100%), ${slide(FRAMED_SHARE)})`
    : 'calc(100% - max(var(--map-safe-bottom,env(safe-area-inset-bottom)), var(--dock-foot, 0px)))';
  return (
    <div
      data-dock-follower
      className="pointer-events-none absolute inset-0 z-[5] transition-[translate] duration-sheet ease-enter in-data-dock-dragging:transition-none motion-reduce:transition-none @float:translate-none!"
      style={{ translate: `0 ${y}` }}
    >
      {/* Right of it, locate-me: 16 in and 48 across, and 12 between. */}
      <div className="absolute right-[calc(4.75rem+env(safe-area-inset-right))] bottom-full left-[calc(1rem+env(safe-area-inset-left))] mb-2 flex @float:bottom-[max(1rem,var(--map-safe-bottom,env(safe-area-inset-bottom)))] @float:left-100 @float:mb-0 @float:justify-end">
        <p
          data-testid="opening-credits"
          data-shown={isShown || undefined}
          className={cn(
            'rounded-md bg-surface-transparent-secondary px-1.5 py-0.5 font-sn-pro text-xs text-content-secondary',
            'transition-opacity duration-gentle ease-exit motion-reduce:transition-none',
            !isShown && 'opacity-0',
          )}
        >
          {credits.map((credit, i) => (
            <Fragment key={credit}>
              {i > 0 && ' · '}
              <span className="whitespace-nowrap">{credit}</span>
            </Fragment>
          ))}
        </p>
      </div>
    </div>
  );
}
