import { coarsePointer } from '@/features/routes/map/tap';

import { DrawHint } from './draw-hint';
import { FollowChip } from './follow-chip';
import { PutBack } from './put-back';
import { toolHint } from './toolbar-text';
import type { Drawing } from './use-drawing';

/**
 * The one line beside the strip: what the last Delete took, to put back; else the offer to follow
 * a saved line; else the hint for the picked tool, when it has one.
 */
export function StripNote({ draw }: { draw: Drawing }) {
  if (draw.canPutBack) return <PutBack draw={draw} />;
  if (draw.followOffer) return <FollowChip draw={draw} />;
  const hint = toolHint(draw, coarsePointer());
  return hint && <DrawHint text={hint} />;
}
