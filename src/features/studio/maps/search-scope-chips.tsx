import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { SEARCH_SCOPES, type SearchScope } from './search-groups';
import { chipClasses } from '../common/chip-look';

interface SearchScopeChipsProps {
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
}

/**
 * The scope chips under the field (Figma 65:420), 28 tall, 32 on a phone: a radio group named
 * "Search in", one chip on. Native radios, so Tab reaches the group once and the arrows move
 * along it; a press keeps the caret in the field, so typing goes on where it was.
 */
export function SearchScopeChips({ scope, onScopeChange }: SearchScopeChipsProps) {
  const name = useId();
  return (
    <fieldset className="flex shrink-0 flex-wrap gap-1.5">
      <legend className="sr-only">Search in</legend>
      {SEARCH_SCOPES.map((chip) => (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events -- the radio inside takes the keys; the label only keeps a press from moving focus off the field
        <label
          key={chip.scope}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            // A press (detail > 0) sets the scope itself and skips the label's own click, which
            // would focus the radio; the arrows' clicks on the radio (detail 0) pass untouched.
            if (event.detail === 0) return;
            event.preventDefault();
            onScopeChange(chip.scope);
          }}
          className={cn(
            'cursor-pointer px-3 py-1.25 has-focus-visible:ring-2 has-focus-visible:ring-para-border-focus @bar-wide/bar:py-0.75',
            chipClasses(chip.scope === scope),
          )}
        >
          <input
            type="radio"
            name={name}
            value={chip.scope}
            checked={chip.scope === scope}
            onChange={() => onScopeChange(chip.scope)}
            className="sr-only"
          />
          {chip.label}
        </label>
      ))}
    </fieldset>
  );
}
