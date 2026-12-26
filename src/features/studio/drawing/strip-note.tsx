import { coarsePointer } from '@/features/routes/map/tap';

import { DrawHint } from './draw-hint';
import { FollowChip } from './follow-chip';
import { MoveHint } from './move-hint';
import { PutBack } from './put-back';
import { routerNote } from './router-misses';
import { RouterNote } from './router-note';
import { toolHint } from './toolbar-text';
import type { Drawing } from './use-drawing';

interface StripNoteProps {
  draw: Drawing;
}

/**
 * The one thing said beside the strip: what the last Delete took, to put back; else the offer to follow a saved line; else how to move
 * the entry point selected; else why the router left a stretch straight; else the hint for the
 * picked tool, when it has one.
 */
export function StripNote({ draw }: StripNoteProps) {
  const { isPlacing, selectedId } = draw.entryPoints;
  const isFinger = coarsePointer();
  if (draw.canPutBack) return <PutBack draw={draw} />;
  if (draw.followOffer) return <FollowChip draw={draw} />;
  if (selectedId !== null) return isFinger || isPlacing ? null : <MoveHint id={selectedId} />;
  const note = routerNote(draw);
  if (note) return <RouterNote draw={draw} note={note} />;
  const hint = toolHint(draw, isFinger);
  return hint && <DrawHint text={hint} />;
}
