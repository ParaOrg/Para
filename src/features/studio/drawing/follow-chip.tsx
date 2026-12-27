import { ChevronDownIcon } from '@/shared/ui/route-icons';

import type { Drawing } from './use-drawing';
import { RouteSign } from '../common/map-signs';

/** A point was added on a saved line: follow that line to its end instead (Figma, D10). */
export function FollowChip({ draw }: { draw: Drawing }) {
  return (
    <button
      type="button"
      data-testid="follow-chip"
      onClick={draw.takeFollowOffer}
      className="pointer-events-auto flex h-10 items-center gap-2.5 rounded-full bg-para-surface-raised px-4 font-sn-pro text-sm/5 font-semibold text-para-text-action shadow-large hover:bg-para-surface-hover"
    >
      <span aria-hidden className="size-4 *:size-full">
        <RouteSign />
      </span>
      Follow this line to its end
      <span aria-hidden className="size-4 -rotate-90 *:size-full">
        <ChevronDownIcon />
      </span>
    </button>
  );
}
