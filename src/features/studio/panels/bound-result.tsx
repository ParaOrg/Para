import type { Bound } from '@/features/routes/geo/box-bound';

import { lostWords, ownEndWords, unclearWords, unusedWords } from './bound-words';
import { DirectionList } from './direction-list';
import { PanelWarning } from './panel-warning';
import { SkippedDirections } from './skipped-directions';
import type { BoundPreview } from '../data/bound-preview';

interface BoundResultProps {
  bound: Bound;
  preview: BoundPreview;
  /** The place the box is of, as typed; blank until it is named. */
  place: string;
}

/**
 * What a box's bound does: who skips the box, then one warning a reason. Nothing is drawn where
 * every direction by it goes its way. Those left with no stop at the place are listed only where
 * they are not the whole of the list above.
 */
export function BoundResult({ bound, preview, place }: BoundResultProps) {
  const { skipped, lost, unclear, ownEnds, isUnused } = preview;
  return (
    <div data-testid="bound-result" className="flex flex-col gap-2.5 not-empty:mt-2.5">
      <SkippedDirections directions={skipped} />
      {lost.length > 0 && (
        <PanelWarning text={lostWords(lost.length, place)}>
          {lost.length < skipped.length && <DirectionList directions={lost} className="mt-2" />}
        </PanelWarning>
      )}
      {isUnused && <PanelWarning text={unusedWords(bound)} />}
      {unclear.length > 0 && (
        <PanelWarning text={unclearWords(unclear.length)}>
          <DirectionList directions={unclear} className="mt-2" />
        </PanelWarning>
      )}
      {ownEnds.length > 0 && (
        <PanelWarning text={ownEndWords(ownEnds.length)}>
          <DirectionList directions={ownEnds} className="mt-2" />
        </PanelWarning>
      )}
    </div>
  );
}
