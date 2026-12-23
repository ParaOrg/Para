import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/utils/cn';

import { EndField } from './end-field';
import { FromToBox } from './from-to-box';
import type { PlanEnd } from '../model/nearest-para-places';
import { planEndOf } from '../search/plan-end';
import type { StartLocation } from '../search/start-location';
import { StartSearchList } from '../search/start-search-list';
import { useStartSearch, type StartSources } from '../search/use-start-search';

interface FromSearchProps {
  sources: StartSources;
  /** Their own location, offered before typing. */
  location: StartLocation;
  /** The other end: the place asked for, or one of the nearest in its stead. */
  there: PlanEnd;
  isSwapped: boolean;
  /** The start picked; null until one is. */
  start: PlanEnd | null;
  /** Go here's live region (GoHereBody's). */
  aloudAt: HTMLElement | null;
  onSwap: () => void;
  onStart: (start: PlanEnd) => void;
  /** Escape with nothing to go back to in the field: Go here closed. */
  onClose: () => void;
  /** What the plan finds, once there is a start. */
  children: ReactNode;
}

/**
 * Go here with location off (Figma frame 9b, 5391:3620): the commuter's end of the box is a field
 * that searches a start, focused as it comes, its results under the box. A pick fills it and shows
 * the ways, which stay until it is typed in again: pressed, its name is only selected, to type over.
 * Escape goes back a step: to the start picked, else the text goes, else Go here closes. While it
 * searches it is as tall as the map, so the sheet stands raised however few the results, its field
 * clear of a phone's keyboard.
 */
export function FromSearch(props: FromSearchProps) {
  const { sources, location, there, isSwapped, start, aloudAt, children } = props;
  const { onSwap, onStart, onClose } = props;
  const fieldRef = useRef<HTMLInputElement>(null);
  const [isChanging, setIsChanging] = useState(false);
  const isSearching = !start || isChanging;
  const search = useStartSearch(sources, there, location, (row) => {
    setIsChanging(false);
    onStart(planEndOf(row));
  });
  // As it comes, and as ⇅ takes it to the other end, a new field there, if it had the focus.
  const takesFocus = useRef(true);
  // Before paint, in the press that asked for it: a phone opens its keyboard only then.
  useLayoutEffect(() => {
    if (takesFocus.current) fieldRef.current?.focus({ preventScroll: true });
    takesFocus.current = false;
  }, [isSwapped]);
  const handleSwap = () => {
    takesFocus.current = document.activeElement === fieldRef.current;
    onSwap();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') {
      if (isSearching) search.keyDown(event);
      return;
    }
    event.preventDefault();
    if (start && isChanging) {
      setIsChanging(false);
      location.onForgo();
    } else if (!start && search.query !== '') search.change('');
    else onClose();
  };
  const field = (
    <EndField
      ref={fieldRef}
      aria-label={isSwapped ? 'To' : 'From'}
      placeholder={isSwapped ? 'Search a destination' : 'Search a start'}
      value={isSearching ? search.query : start.name}
      onChange={(event) => {
        setIsChanging(true);
        search.change(event.currentTarget.value);
      }}
      onClick={(event) => {
        if (!isSearching) event.currentTarget.select();
      }}
      onKeyDown={handleKeyDown}
      role="combobox"
      aria-expanded={isSearching && search.listId !== undefined}
      aria-controls={isSearching ? search.listId : undefined}
      aria-activedescendant={isSearching ? search.activeId : undefined}
      aria-autocomplete="list"
      autoComplete="off"
      enterKeyHint="search"
      spellCheck={false}
    />
  );
  return (
    <div className={cn(isSearching && 'min-h-dvh @float:min-h-0')}>
      {isSearching && aloudAt && createPortal(search.notice, aloudAt)}
      {/* The box stays over the results as they scroll under it. */}
      <div className={cn(isSearching && 'sticky top-0 z-1 bg-bg-surface')}>
        <FromToBox
          start={isSwapped ? there.name : field}
          end={isSwapped ? field : there.name}
          onSwap={handleSwap}
        />
      </div>
      {isSearching ? (
        // What scrolls itself into view stops short of the box, over it.
        <div className="*:scroll-mt-28 **:[[role=option]]:scroll-mt-28">
          <StartSearchList
            search={search}
            onFocusField={() => fieldRef.current?.focus()}
            onTouchMove={() => fieldRef.current?.blur()}
          />
        </div>
      ) : (
        children
      )}
    </div>
  );
}
