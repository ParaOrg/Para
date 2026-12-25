import { useId, useRef, useState, type KeyboardEvent } from 'react';

import { cn } from '@/shared/utils/cn';

import { HotspotDisc } from './hotspot-disc';
import { matchingPlaces } from './signboard-places';
import { SearchIcon } from '../osm-routes/osm-table-icons';
import type { Place } from '../panels/places';

interface HotspotFieldProps {
  places: readonly Place[];
  chosenIds: readonly string[];
  /** The map is beside the form, to pick on too. */
  hasMap: boolean;
  onAdd: (place: Place) => void;
}

/** How many places the list shows: more are found by typing on. */
const MOST_PLACES = 6;

/**
 * Finds a hotspot to add by name (Figma 5485:10417): a combobox, its matches listed under it as it
 * is typed in. The arrow keys move, Enter adds and Escape empties it.
 */
export function HotspotField({ places, chosenIds, hasMap, onAdd }: HotspotFieldProps) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const matches = matchingPlaces(places, new Set(chosenIds), search).slice(0, MOST_PLACES);
  const isOpen = search.trim() !== '';
  const optionId = (index: number) => `${listId}-${index}`;
  const type = (text: string) => {
    setSearch(text);
    setActive(0);
  };
  const add = (place: Place | undefined) => {
    if (!place) return;
    onAdd(place);
    type('');
    input.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') add(matches[active]);
    else if (event.key === 'Escape') type('');
    else if (event.key === 'ArrowDown') setActive(Math.min(active + 1, matches.length - 1));
    else if (event.key === 'ArrowUp') setActive(Math.max(active - 1, 0));
    else return;
    event.preventDefault();
  };

  return (
    <div className="flex w-full flex-col rounded-lg border border-stroke-default has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-stroke-dark">
      <div className="flex items-center gap-2 px-3 py-2.5 text-text-secondary">
        <span aria-hidden className="size-4 shrink-0 *:size-full">
          <SearchIcon />
        </span>
        <input
          ref={input}
          role="combobox"
          aria-label="Add a hotspot"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && matches.length > 0 ? optionId(active) : undefined}
          autoComplete="off"
          placeholder={hasMap ? 'Add a hotspot, or pick one on the map' : 'Add a hotspot'}
          value={search}
          onChange={(event) => type(event.target.value)}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent text-base/5 text-text-primary outline-none placeholder:text-text-secondary lg:text-sm/5"
        />
      </div>
      <ul id={listId} role="listbox" aria-label="Hotspots found" className="px-1 not-empty:pb-1">
        {matches.map((place, index) => (
          // The field keeps the focus and the keys (aria-activedescendant); a press picks.
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- its keys are the field's
          <li
            key={place.key}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => add(place)}
            className={cn(
              'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm/5 text-text-primary hover:bg-bg-surface-secondary',
              index === active && 'bg-bg-surface-secondary',
            )}
          >
            <HotspotDisc kind={place.terminals.length > 0 ? 'terminal' : 'hintuan'} />
            <span className="min-w-0 truncate">{place.label}</span>
          </li>
        ))}
      </ul>
      <p role="status" className="px-3 pb-2.5 text-sm/5 text-text-tertiary empty:hidden">
        {isOpen && matches.length === 0 && 'No hotspot by that name.'}
      </p>
    </div>
  );
}
