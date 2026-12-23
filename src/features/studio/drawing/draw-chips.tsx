import { coarsePointer } from '@/features/routes/map/tap';

import { EntryPointRefusal } from './entry-point-refusal';
import { MOVE_HINT, PLACING_TOUCH } from './entry-point-words';
import { FollowChip, PointBar, PutBack } from './point-bar';
import type { Drawing } from './use-drawing';

interface DrawChipsProps {
  draw: Drawing;
  /** The form stands beside the map, and says itself what an entry point waits for. */
  isBeside: boolean;
}

/** What stands over the draw toolbar for a moment: about the points selected, or an entry point. */
export function DrawChips({ draw, isBeside }: DrawChipsProps) {
  const { isPlacing, stopPlacing, refusal, selectedId } = draw.entryPoints;
  const isMoveHintShown = selectedId !== null && !isPlacing && !coarsePointer();
  return (
    <>
      <PointBar draw={draw} />
      <PutBack draw={draw} />
      <FollowChip draw={draw} />
      {refusal && !isBeside && <EntryPointRefusal refusal={refusal} isOnMap />}
      {isPlacing && !isBeside && (
        <p className="flex items-center gap-2 rounded-xl-lower bg-brand-surface-pale py-2.5 pr-2 pl-3 text-sm/5 font-semibold text-brand-surface">
          {PLACING_TOUCH}
          <button type="button" onClick={stopPlacing} className="px-1 underline">
            Cancel
          </button>
        </p>
      )}
      {isMoveHintShown && (
        // Its keys are said on each entry point itself (EntryPointMarks).
        <p
          aria-hidden
          className="rounded-full bg-bg-fill-inverse px-3.5 py-2 text-sm/5 font-medium text-text-on-fill"
        >
          {MOVE_HINT}
        </p>
      )}
    </>
  );
}
