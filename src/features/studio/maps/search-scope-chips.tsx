import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { SEARCH_SCOPES, type SearchScope } from './search-groups';

interface SearchScopeChipsProps {
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
}

/**
 * The scope chips under the field (the proposal's ScopeChip, 5114:2780): a radio group named
 * "Search in", one chip on. Native radios, so Tab reaches the group once and the arrows move
 * along it; a press keeps the caret in the field, so typing goes on where it was.
 */
export function SearchScopeChips({ scope, onScopeChange }: SearchScopeChipsProps) {
  const name = useId();
  return (
    <fieldset className="flex gap-1.5 px-3 pt-2 pb-1">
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
            'cursor-pointer rounded-full px-3 py-1 text-sm/5 font-medium has-focus-visible:ring-2 has-focus-visible:ring-brand-surface',
            chip.scope === scope
              ? 'bg-bg-fill-inverse text-text-on-fill'
              : 'bg-bg-fill-secondary text-text-primary',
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
