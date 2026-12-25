import { useId, type KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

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
    <fieldset className="flex min-w-0 flex-wrap gap-0.5 rounded-3xl border border-stroke-quaternary bg-bg-surface p-0.75">
      <legend className="sr-only">{label}</legend>
      {boundsOffered(line).map((offered) => (
        <label
          key={offered}
          className={cn(
            'flex-1 cursor-pointer rounded-full px-2 py-1.5 text-center text-sm/5 font-medium whitespace-nowrap has-focus-visible:ring-2 has-focus-visible:ring-brand-surface has-focus-visible:ring-offset-2',
            offered === bound
              ? 'border border-brand-surface bg-brand-surface-pale text-brand-surface'
              : // In place of the edge, so no way moves as another is chosen.
                'm-px text-text-tertiary',
          )}
        >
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
