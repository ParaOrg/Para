import { coarsePointer } from '@/features/routes/map/tap';

import type { LineSpot } from './borrow';
import { DrawHint } from './draw-hint';
import { STRIP_PLACE } from './draw-toolbar-look';
import { pickHint } from './extend-words';

/** In the strip's place while Extend has a spot to pick: what the next click on the line does. */
export function PickHint({ spot }: { spot: LineSpot | null }) {
  return (
    <div className={STRIP_PLACE}>
      <DrawHint text={pickHint(spot, coarsePointer())} />
    </div>
  );
}
