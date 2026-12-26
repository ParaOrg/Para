import { coarsePointer } from '@/features/routes/map/tap';

import { DrawHint } from './draw-hint';
import { EntryPointNote } from './entry-point-note';
import { FollowChip } from './follow-chip';
import { MoveHint } from './move-hint';
import { PutBack } from './put-back';
import { routerNote } from './router-misses';
import { RouterNote } from './router-note';
import { toolHint } from './toolbar-text';
import type { Drawing } from './use-drawing';
import { useIsSlow } from './use-is-slow';
import { BusySpinner } from '../common/busy-spinner';
import { OfflineSign } from '../common/map-signs';
import { useIsOnline } from '../common/use-is-online';

interface StripNoteProps {
  draw: Drawing;
  /** The form stands beside the map, and says itself what an entry point waits for. */
  isBeside?: boolean;
}

/**
 * The one thing said beside the strip, the first of these that there is: what an entry point waits
 * for, over a phone's map; once a finger has held a point, that a tap adds more; what the last
 * Delete took, to put back; the offer to follow a saved line; how to move the entry point selected;
 * that Snap has no internet, or that the router is slow; why it left a stretch straight; the hint
 * for the picked tool.
 */
export function StripNote({ draw, isBeside = false }: StripNoteProps) {
  const { isPlacing, refusal, selectedId } = draw.entryPoints;
  const isFinger = coarsePointer();
  const isOnline = useIsOnline();
  const isSlow = useIsSlow(draw.snapping > 0);
  if ((isPlacing || refusal) && !isBeside) return <EntryPointNote entryPoints={draw.entryPoints} />;
  if (draw.isAddingPoints) return <DrawHint text="Tap more points to add them." />;
  if (draw.canPutBack) return <PutBack draw={draw} />;
  if (draw.followOffer) return <FollowChip draw={draw} />;
  if (selectedId !== null) return isFinger || isPlacing ? null : <MoveHint id={selectedId} />;
  if (!isOnline && !draw.area && !draw.freehand && !draw.moving)
    return (
      <DrawHint text="No internet. New stretches are straight for now." sign={<OfflineSign />} />
    );
  if (isSlow) return <DrawHint text="Finding the streets…" sign={<BusySpinner />} />;
  const note = routerNote(draw);
  if (note) return <RouterNote draw={draw} note={note} />;
  const hint = toolHint(draw, isFinger);
  return hint && <DrawHint text={hint} />;
}
