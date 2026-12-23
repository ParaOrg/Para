import { Fragment, useEffect, useRef, useState } from 'react';

import { useHostDrawing } from '@/features/routes/map/basemap-host-drawing';
import { basemapHost } from '@/shared/config/env';
import { FRAMED_SHARE, slide, type Snap } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

import {
  creditsLine,
  isUnderFirstSheet,
  type CreditsLineFacts,
  type MovingMap,
} from './credits-line';
import { useCreditsLine } from './use-credits-line';

interface OpeningCreditsProps extends Pick<CreditsLineFacts, 'mapLoad'> {
  map: MovingMap | null;
  /** A sheet lies along the bottom (`--dock-y`), not the explore cards (`--dock-foot`). */
  isDocked: boolean;
  /** Whether a route list, a hotspot's card or a trip is up, and the height of the sheet on show. */
  cards: { open: boolean; snap: Snap };
  /** Whether the cards float beside the line, and a phone's search stands raised over it. */
  search: { isFloating: boolean; isRaised: boolean };
  /** A page or a dialog lies over the map. */
  isCovered: boolean;
}

/**
 * On a short map (a small phone in its browser, or any phone on its side) the explore cards leave
 * no room under the scale bar, so the line stands over it, at the map's top. On its side it keeps
 * right, clear of the offline pill.
 */
const ON_SHORT_MAP = {
  frame: '@max-float:[@media(max-height:40rem)]:translate-none!',
  line:
    '@max-float:[@media(max-height:40rem)]:top-[calc(var(--map-safe-top,env(safe-area-inset-top))+0.25rem)] @max-float:[@media(max-height:40rem)]:bottom-auto ' +
    '@max-float:[@media(max-height:40rem)]:mb-0 @max-float:@wide:[@media(max-height:40rem)]:justify-end',
};

/**
 * The map's credits in one line of small text as the public map opens, then faded away: the
 * licences ask for them in a corner of the map with nothing tapped, and after that a tap away
 * (the Map Style card's last row). On a phone at the bottom left, 8 over the sheet and following
 * it as the locate-me column at its right does, on two lines where one has no room; at the top of a
 * map too short for that (ON_SHORT_MAP); where the
 * cards float on the left (`@float:`), at the bottom right, beside locate-me. Every tap goes
 * through it to the map: the credits' links are in the sheet. Faded, the words stay for a screen
 * reader, which is never cut off mid-line by the clock.
 */
export function OpeningCredits({
  map,
  mapLoad,
  isDocked,
  cards,
  search,
  isCovered,
}: OpeningCreditsProps) {
  // As tall as the map, wherever it is slid to.
  const frame = useRef<HTMLDivElement>(null);
  const [mapPx, setMapPx] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setMapPx(el.clientHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const isUnderSheet =
    search.isRaised ||
    (!search.isFloating && isUnderFirstSheet({ snap: cards.snap, isDocked, mapPx }));
  const isShown = useCreditsLine(map, {
    mapLoad,
    isCovered: isCovered || isUnderSheet,
    isCardOpen: cards.open,
  });
  const credits = creditsLine(useHostDrawing(basemapHost));
  const y = isDocked
    ? `max(var(--dock-y, 100%), ${slide(FRAMED_SHARE)})`
    : 'calc(100% - max(var(--map-safe-bottom,env(safe-area-inset-bottom)), var(--dock-foot, 0px)))';
  return (
    <div
      ref={frame}
      data-dock-follower
      className={cn(
        'pointer-events-none absolute inset-0 z-[5] transition-[translate] duration-sheet ease-enter in-data-dock-dragging:transition-none motion-reduce:transition-none @float:translate-none!',
        ON_SHORT_MAP.frame,
      )}
      style={{ translate: `0 ${y}` }}
    >
      {/* Right of it, locate-me: 16 in and 48 across, and 12 between. */}
      <div
        className={cn(
          'absolute right-[calc(4.75rem+env(safe-area-inset-right))] bottom-full left-[calc(1rem+env(safe-area-inset-left))] mb-2 flex @float:bottom-[max(1rem,var(--map-safe-bottom,env(safe-area-inset-bottom)))] @float:left-100 @float:mb-0 @float:justify-end',
          ON_SHORT_MAP.line,
        )}
      >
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
