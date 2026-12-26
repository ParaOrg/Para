import { exactKilometres } from './contribution-format';
import { partStripMarks } from './recording-strip-data';
import type { TakenPart } from './use-taken-part';
import { PartStrip } from '../strip/part-strip';

interface TakenPartStripProps {
  taken: TakenPart;
  /** In the panel, which is narrow, not along the map's foot. */
  isInPanel: boolean;
}

/** The ride a part is taken of, by how far along it (the studio's Figma, J5). */
export function TakenPartStrip({
  taken: { part, move, totalM, marks, isLocked },
  isInPanel,
}: TakenPartStripProps) {
  return (
    <PartStrip
      title={isInPanel ? 'Drag either end' : 'Take a part of the line'}
      summary={
        isInPanel ? undefined : 'Drag either end, here or on the map. Arrow keys move an end 50 m.'
      }
      totalM={totalM}
      part={part}
      marks={partStripMarks(marks, totalM)}
      wordsOf={exactKilometres}
      onMove={move}
      isLocked={isLocked}
    />
  );
}
