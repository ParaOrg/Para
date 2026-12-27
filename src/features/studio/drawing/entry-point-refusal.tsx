import { coarsePointer } from '@/features/routes/map/tap';

import { refusalNext, refusalWords, type Refusal } from './entry-point-words';
import { PanelNote } from '../common/panel-note';

interface EntryPointRefusalProps {
  refusal: Refusal;
}

/** A spot too far from the station, not taken, and what to do now (the studio's Figma, G4). */
export function EntryPointRefusal({ refusal }: EntryPointRefusalProps) {
  return (
    <PanelNote tone="problem">
      {refusalWords(refusal)} {refusalNext(refusal, coarsePointer())}
    </PanelNote>
  );
}
