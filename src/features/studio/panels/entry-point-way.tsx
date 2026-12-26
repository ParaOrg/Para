import { useId, type KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

import { SEGMENTS, segmentClasses } from '../common/segment-look';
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

/**
 * The way an entrance serves: its line's two bounds, or both (Figma 5417:3889, 3a). Native radios,
 * so Tab reaches the choice once and the arrows move along it; the one chosen has an edge, not its
 * colour alone, which Windows' high contrast keeps.
 */
export function EntryPointWay({ line, bound, label, onChange, onKeyDown }: EntryPointWayProps) {
  const name = useId();
  return (
    <fieldset className={cn(SEGMENTS, 'min-w-0 flex-wrap gap-0.5')}>
      <legend className="sr-only">{label}</legend>
      {boundsOffered(line).map((offered) => (
        <label key={offered} className={cn('flex-1 px-2', segmentClasses(offered === bound))}>
          <input
            type="radio"
            name={name}
            checked={offered === bound}
            onChange={() => onChange(offered)}
            onKeyDown={onKeyDown}
            className="sr-only"
          />
          {boundWord(offered)}
        </label>
      ))}
    </fieldset>
  );
}
