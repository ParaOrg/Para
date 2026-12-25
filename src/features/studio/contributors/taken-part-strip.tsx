import { exactKilometres } from './contribution-format';
import { partStripMarks } from './recording-strip-data';
import type { TakenPart } from './use-taken-part';
import { PartStrip } from '../strip/part-strip';
import type { StripStretch } from '../strip/strip-parts';

const WHOLE_RIDE: readonly StripStretch[] = [
  { key: 'ride', from: 0, to: 1, look: 'ride', label: '' },
];

interface TakenPartStripProps {
  taken: TakenPart;
}

/** The ride a part is taken of, by how far along it (5459:8983). */
export function TakenPartStrip({
  taken: { part, move, totalM, marks, isLocked },
}: TakenPartStripProps) {
  return (
    <PartStrip
      title="Take a part of the line"
      summary="Drag either end, here or on the map. Arrow keys move an end 50 m."
      totalM={totalM}
      part={part}
      stretches={WHOLE_RIDE}
      marks={partStripMarks(marks, totalM)}
      wordsOf={exactKilometres}
      onMove={move}
      isLocked={isLocked}
    />
  );
}
