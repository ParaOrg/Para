import type { ComponentProps, KeyboardEvent, RefObject } from 'react';

import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { cn } from '@/shared/utils/cn';

import { optionId } from './option-id';
import { SearchOpener } from './search-opener';
import { StudioSearchField } from './studio-search-field';
import { StudioSearchPanel } from './studio-search-panel';
import { useSearchFold } from './use-search-fold';

/**
 * The search open: on a phone the whole screen, over the bar (Figma 65:250); else a card 400 wide
 * over the bar's foot, its field where the resting one stands (65:6).
 */
const OPEN =
  'absolute inset-x-0 top-0 z-10 flex h-[calc(100dvh-env(safe-area-inset-top))] flex-col gap-2 bg-para-surface-raised px-3 py-2 font-sn-pro ' +
  '@bar-wide/bar:inset-x-auto @bar-wide/bar:top-1.5 @bar-wide/bar:-left-2 @bar-wide/bar:h-auto @bar-wide/bar:max-h-[calc(100dvh-1.5rem)] @bar-wide/bar:w-100 @bar-wide/bar:rounded-2xl @bar-wide/bar:p-2 @bar-wide/bar:shadow-large';

type StudioBarSearchProps = Omit<
  ComponentProps<typeof StudioSearchPanel>,
  'onPicked' | 'onReturnFocus'
> & {
  fieldRef: RefObject<HTMLInputElement | null>;
  openerRef: RefObject<HTMLButtonElement | null>;
  /** Focus came into the field or its list: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
};

/**
 * The studio search in the Studio bar (Figma 66:4930): the field after "Para Studio", 260 wide,
 * which opens into a card with its list. In a bar with no room for the field (under
 * `--container-bar-search`) it folds into a magnifier at the bar's right; pressed, or "/", the
 * search opens (useSearchFold): the same card on a tablet, the whole screen on a phone, with a
 * back arrow in front. There Esc and a pick fold it again.
 */
export function StudioBarSearch({
  search,
  fieldRef,
  openerRef,
  onFocus,
  ...panel
}: StudioBarSearchProps) {
  const { rootRef, isSpread, spread, foldBack, handleBlur } = useSearchFold({
    fieldRef,
    openerRef,
    onSpread: search.handleFieldClick,
    onFold: search.handleClose,
  });
  const isListOpen = search.isTyping || search.isRecent;
  const isOpen = isListOpen || isSpread;
  const hasList = search.isTyping
    ? search.groups.length > 0
    : search.isRecent && search.recents.length > 0;
  const returnFocus = () => fieldRef.current?.focus();
  // Picked: the map is what to look at, so a search that covers the bar gives it back.
  const handlePicked = () => {
    if (isSpread) foldBack();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Opened from the magnifier, Esc folds it back, what is typed left as it is (✕ clears it).
    if (isSpread && event.key === 'Escape') {
      event.preventDefault();
      foldBack();
    } else if (search.handleKeyDown(event)) handlePicked();
  };

  return (
    <div
      ref={rootRef}
      role="search"
      data-testid="studio-search"
      data-search-spread={isSpread || undefined}
      onFocus={(event) => {
        // The magnifier's own focus opens nothing: the list waits for the field.
        if (openerRef.current?.contains(event.target)) return;
        onFocus();
        search.handleFocus();
      }}
      onBlur={(event) => {
        search.handleBlur(event);
        handleBlur(event);
      }}
      className="flex min-w-11 flex-1 items-center justify-end @bar-wide/bar:relative @bar-search/bar:justify-start"
    >
      <SearchOpener ref={openerRef} isSpread={isSpread} onOpen={spread} />
      {/* The field stays the same element open and at rest, so the caret stays in it. */}
      <div
        data-testid="studio-search-stage"
        className={cn(
          isOpen ? OPEN : 'max-w-65 min-w-0 flex-1',
          !isSpread && 'hidden @bar-search/bar:block',
          !isSpread && isOpen && '@bar-search/bar:flex',
        )}
      >
        <div className="flex shrink-0 items-center gap-1">
          {isSpread && (
            <button
              type="button"
              aria-label="Close search"
              title="Close search"
              onClick={foldBack}
              className="size-11 shrink-0 rounded-lg p-3 text-para-icon-primary outline-none *:size-full hover:bg-para-surface-hover focus-visible:ring-2 focus-visible:ring-para-border-focus active:bg-para-surface-pressed @bar-wide/bar:hidden"
            >
              <ArrowLeftIcon />
            </button>
          )}
          <StudioSearchField
            ref={fieldRef}
            isOpen={isOpen}
            value={search.query}
            onChange={(event) => search.handleQueryChange(event.target.value)}
            onClear={() => {
              search.handleClear();
              // The ✕ goes once the field is empty: focus must not go with it.
              returnFocus();
            }}
            onKeyDown={handleKeyDown}
            onClick={search.handleFieldClick}
            role="combobox"
            aria-expanded={hasList}
            aria-controls={hasList ? search.listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              search.activeIndex >= 0 ? optionId(search.listId, search.activeIndex) : undefined
            }
            autoComplete="off"
            enterKeyHint="search"
            spellCheck={false}
          />
        </div>
        {isListOpen && (
          <StudioSearchPanel
            search={search}
            {...panel}
            onPicked={handlePicked}
            onReturnFocus={returnFocus}
          />
        )}
      </div>
      {/* Mounted for as long as the search is, so a screen reader hears its text change. */}
      <p role="status" className="sr-only">
        {search.announcement}
      </p>
    </div>
  );
}
