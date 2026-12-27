import { useId, type KeyboardEvent } from 'react';

import { ChipRadio } from '../common/chip-radio';
import { boundWord } from '../drawing/entry-point-words';
import {
  boundsOffered,
  type EntryPointBound,
  type EntryPointLine,
} from '../drawing/station-entry-points';

interface EntryPointWayProps {
  line: EntryPointLine;
  bound: EntryPointBound;
  /** The choice in words, said before each of its ways. */
  label: string;
  onChange: (bound: EntryPointBound) => void;
  onKeyDown: (e: KeyboardEvent) => void;
}

/** The way an entrance serves, as chips (the studio's Figma, G4): its line's two bounds, or both. */
export function EntryPointWay({ line, bound, label, onChange, onKeyDown }: EntryPointWayProps) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-wrap gap-1.5">
      <legend className="sr-only">{label}</legend>
      {boundsOffered(line).map((offered) => (
        <ChipRadio
          key={offered}
          name={name}
          label={boundWord(offered)}
          isChosen={offered === bound}
          onChoose={() => onChange(offered)}
          onKeyDown={onKeyDown}
        />
      ))}
    </fieldset>
  );
}
