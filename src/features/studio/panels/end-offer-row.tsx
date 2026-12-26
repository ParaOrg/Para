import { cn } from '@/shared/utils/cn';

import type { EndOffer } from './end-offers';
import { KIND_WORD } from './place-summary';
import { distanceAlong } from '../drawing/point-places';
import { SearchTile } from '../maps/search-tile';

interface EndOfferRowProps {
  offer: EndOffer;
  /** Near the line's end it says how far; elsewhere, how many routes use it. */
  isNear: boolean;
  isPicked: boolean;
  onPick: (value: string) => void;
}

/** A place an end can be (the studio's Figma, E2). A long name wraps, and is never cut. */
export function EndOfferRow({ offer, isNear, isPicked, onPick }: EndOfferRowProps) {
  const { value, label, kind } = offer;
  return (
    <li>
      <button
        type="button"
        aria-pressed={isPicked}
        onClick={() => onPick(value)}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl p-2 text-left -outline-offset-2',
          isPicked ? 'bg-para-surface-selected' : 'hover:bg-para-surface-hover',
        )}
      >
        <SearchTile kind={kind} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base/5 font-medium break-words text-para-text-primary">
            {label}
          </span>
          <span className="text-sm/5 text-para-text-secondary">{detailOf(offer, isNear)}</span>
        </span>
      </button>
    </li>
  );
}

function detailOf({ kind, metres, routes }: EndOffer, isNear: boolean): string {
  if (isNear && metres !== null) return `${KIND_WORD[kind]} · ${awayWords(metres)} away`;
  if (routes === 0) return KIND_WORD[kind];
  return `${KIND_WORD[kind]} · ${routes} ${routes === 1 ? 'route' : 'routes'}`;
}

/** To the nearest ten metres: a place is a box, not a point. */
const awayWords = (metres: number): string =>
  metres < 995 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : distanceAlong(metres);
