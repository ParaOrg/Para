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

interface StripNoteProps {
  draw: Drawing;
  /** The form stands beside the map, and says itself what an entry point waits for. */
  isBeside?: boolean;
}

/**
 * The one thing said beside the strip: what an entry point waits for, over a phone's map; else
 * what the last Delete took, to put back; else, once a finger has held a point, that a tap adds
 * more; else the offer to follow a saved line; else how to move
 * the entry point selected; else why the router left a stretch straight; else the hint for the
 * picked tool, when it has one.
 */
export function StripNote({ draw, isBeside = false }: StripNoteProps) {
  const { isPlacing, refusal, selectedId } = draw.entryPoints;
  const isFinger = coarsePointer();
  if ((isPlacing || refusal) && !isBeside) return <EntryPointNote entryPoints={draw.entryPoints} />;
  if (draw.canPutBack) return <PutBack draw={draw} />;
  if (draw.isAddingPoints) return <DrawHint text="Tap more points to add them." />;
  if (draw.followOffer) return <FollowChip draw={draw} />;
  if (selectedId !== null) return isFinger || isPlacing ? null : <MoveHint id={selectedId} />;
  const note = routerNote(draw);
  if (note) return <RouterNote draw={draw} note={note} />;
  const hint = toolHint(draw, isFinger);
  return hint && <DrawHint text={hint} />;
}
