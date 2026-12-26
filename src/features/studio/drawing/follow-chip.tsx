import type { Drawing } from './use-drawing';

/** A finger tap added a point on a saved line: follow that line to its end instead. */
export function FollowChip({ draw }: { draw: Drawing }) {
  return (
    <button
      type="button"
      data-testid="follow-chip"
      onClick={draw.takeFollowOffer}
      className="pointer-events-auto h-10 rounded-full bg-bg-surface px-4 font-sn-pro text-sm/5 font-medium text-text-primary shadow-large hover:bg-para-surface-hover"
    >
      Follow this line to its end ›
    </button>
  );
}
