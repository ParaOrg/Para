import { Button } from '@/design-system/primitives/button';
import { coarsePointer } from '@/features/routes/map/tap';

import { PanelNote } from '../common/panel-note';
import { EntryPointRefusal } from '../drawing/entry-point-refusal';
import { PLACING_KEYS, PLACING_TOUCH } from '../drawing/entry-point-words';
import type { EntryPoints } from '../drawing/use-entry-points';
import { ADD_ID } from '../drawing/use-focus-after';

interface EntryPointPlacingProps {
  entryPoints: Pick<EntryPoints, 'refusal' | 'stopPlacing'>;
}

/**
 * While an entry point waits for its spot (the studio's Figma, G4): what a tap on the map does, or
 * why the last one was not taken, and the way out. Cancel stands in Add's place, under its id.
 */
export function EntryPointPlacing({
  entryPoints: { refusal, stopPlacing },
}: EntryPointPlacingProps) {
  return (
    <div className="flex flex-col gap-2.5">
      {refusal ? (
        <EntryPointRefusal refusal={refusal} />
      ) : (
        <PanelNote tone="tap">{coarsePointer() ? PLACING_TOUCH : PLACING_KEYS}</PanelNote>
      )}
      <div className="grid">
        <Button id={ADD_ID} variant="secondary" label="Cancel" onClick={stopPlacing} />
      </div>
    </div>
  );
}
