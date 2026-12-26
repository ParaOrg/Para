import { useId, useRef, useState, type KeyboardEvent } from 'react';

import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';
import { cn } from '@/shared/utils/cn';

import { HotspotDisc } from './hotspot-disc';
import { kindOfPlace, matchingPlaces } from './signboard-places';
import { FIELD_BOX } from '../common/field-look';
import type { Place } from '../panels/places';

interface HotspotFieldProps {
  places: readonly Place[];
  chosenIds: readonly string[];
  onAdd: (place: Place) => void;
}

/** How many places the list shows: more are found by typing on. */
const MOST_PLACES = 6;

/**
 * Finds a hotspot to add by name (Figma 69:1690): a combobox, its matches listed under it as it
 * is typed in. The arrow keys move, Enter adds and Escape empties it.
 */
export function HotspotField({ places, chosenIds, onAdd }: HotspotFieldProps) {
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
    <div className={cn(FIELD_BOX, 'flex w-full flex-col rounded-xl')}>
      <div className="flex h-12 items-center gap-2 px-2.75 @wide:h-11">
        <span aria-hidden className="size-5 shrink-0 text-para-icon-secondary *:size-full">
          <MagnifierIcon />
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
          placeholder="Add a hotspot"
          value={search}
          onChange={(event) => type(event.target.value)}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent text-base/6 font-medium text-para-text-primary outline-none placeholder:text-para-text-secondary"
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
              'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm/5 text-para-text-primary hover:bg-para-surface-hover',
              index === active && 'bg-para-surface-hover',
            )}
          >
            <HotspotDisc kind={kindOfPlace(place)} />
            <span className="min-w-0 truncate">{place.label}</span>
          </li>
        ))}
      </ul>
      <p role="status" className="px-3 pb-2.5 text-sm/5 text-para-text-secondary empty:hidden">
        {isOpen && matches.length === 0 && 'No hotspot by that name.'}
      </p>
    </div>
  );
}
