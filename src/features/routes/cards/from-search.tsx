import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/utils/cn';

import { EndField } from './end-field';
import { FromToBox } from './from-to-box';
import type { PlanEnd } from '../model/nearest-para-places';
import { planEndOf } from '../search/plan-end';
import type { SearchRow } from '../search/search-rows';
import { StartSearchList } from '../search/start-search-list';
import { useStartSearch, type StartSources } from '../search/use-start-search';

/** What Go here looks for a start with, with location off. */
export interface StartSearch {
  sources: StartSources;
  /** The place's own row: not offered as its own start in Recents. */
  goal: SearchRow;
}

interface FromSearchProps extends StartSearch {
  /** The other end's name: the place asked for. */
  placeName: string;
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
 * the ways; pressed or typed in again, it goes back to the search. Escape goes back a step: to the
 * start picked, else the text goes, else Go here closes. While it searches it is as tall as the
 * map, so the sheet stands raised however few the results, its field clear of a phone's keyboard.
 */
export function FromSearch(props: FromSearchProps) {
  const { sources, goal, placeName, isSwapped, start, aloudAt, children } = props;
  const { onSwap, onStart, onClose } = props;
  const fieldRef = useRef<HTMLInputElement>(null);
  const [isChanging, setIsChanging] = useState(false);
  const isSearching = !start || isChanging;
  const search = useStartSearch(sources, goal, (row) => {
    setIsChanging(false);
    onStart(planEndOf(row));
  });
  // Before paint, in the press that asked for it: a phone opens its keyboard only then.
  useLayoutEffect(() => fieldRef.current?.focus({ preventScroll: true }), []);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') {
      if (isSearching) search.keyDown(event);
      return;
    }
    event.preventDefault();
    if (start && isChanging) setIsChanging(false);
    else if (!start && search.query !== '') search.change('');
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
      onPointerDown={() => setIsChanging(true)}
      // Not told to the sheet, which would rise to full: the field is at its top already.
      onFocus={(event) => event.stopPropagation()}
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
          start={isSwapped ? placeName : field}
          end={isSwapped ? field : placeName}
          onSwap={onSwap}
        />
      </div>
      {isSearching ? (
        <StartSearchList
          search={search}
          onFocusField={() => fieldRef.current?.focus()}
          onTouchMove={() => fieldRef.current?.blur()}
        />
      ) : (
        children
      )}
    </div>
  );
}
