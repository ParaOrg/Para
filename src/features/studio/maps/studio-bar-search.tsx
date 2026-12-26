import type { RefObject } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { cn } from '@/shared/utils/cn';

import { SearchOpener } from './search-opener';
import { StudioSearchDrop } from './studio-search-drop';
import { StudioSearchField } from './studio-search-field';
import { optionId } from './studio-search-results';
import { useSearchFold } from './use-search-fold';
import type { useStudioPlaceSearch } from './use-studio-place-search';

interface StudioBarSearchProps {
  search: ReturnType<typeof useStudioPlaceSearch>;
  fieldRef: RefObject<HTMLInputElement | null>;
  openerRef: RefObject<HTMLButtonElement | null>;
  areas: AreaSource;
  spots: SpotSource;
  /** Focus came into the field or its list: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
  /** Given signed in on the workshop: the routes and places to take down are listed. */
  onSubjectChanged?: () => void;
}

/**
 * The studio search in the Studio bar (Figma 66:4930): the field after "Para Studio", 260 wide.
 * In a bar with no room for it (under `--container-bar-search`) it folds into a magnifier at the
 * bar's right; pressed, or "/", the field spreads across the bar (useSearchFold), on a phone with
 * a back arrow in front (66:6709). Its list hangs from it (StudioSearchDrop).
 */
export function StudioBarSearch({
  search,
  fieldRef,
  openerRef,
  onFocus,
  ...drop
}: StudioBarSearchProps) {
  const { rootRef, isSpread, spread, foldBack, handleBlur } = useSearchFold({
    fieldRef,
    openerRef,
    onSpread: search.handleFieldClick,
    onFold: search.handleClose,
  });
  const isOpen = search.isTyping || search.isRecent;
  const hasList = search.isTyping ? search.groups.length > 0 : isOpen && search.recents.length > 0;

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
      className="flex min-w-0 flex-1 items-center gap-1 @bar-wide/bar:relative"
    >
      {isSpread && (
        <span className="flex @bar-wide/bar:hidden">
          <IconButton
            variant="plain"
            size="small"
            icon={<ArrowLeftIcon />}
            label="Close search"
            tooltip="top"
            onClick={foldBack}
          />
        </span>
      )}
      <div className="flex min-w-11 flex-1 items-center justify-end @bar-search/bar:justify-start">
        <SearchOpener ref={openerRef} isSpread={isSpread} onOpen={spread} />
        <div
          className={cn(
            'min-w-0 flex-1',
            isSpread ? 'block' : 'hidden max-w-65 @bar-search/bar:block',
          )}
        >
          <StudioSearchField
            ref={fieldRef}
            isSpread={isSpread}
            value={search.query}
            onChange={(event) => search.handleQueryChange(event.target.value)}
            onClear={() => {
              search.handleClear();
              // The ✕ goes once the field is empty: focus must not go with it.
              fieldRef.current?.focus();
            }}
            onKeyDown={(event) => {
              // Opened from the magnifier, Esc never clears (✕ does): it closes the list, then
              // folds the field, the last pick left as it is.
              const isFoldingEscape = isSpread && event.key === 'Escape';
              if (!isFoldingEscape || isOpen) search.handleKeyDown(event);
              if (!isFoldingEscape || event.defaultPrevented) return;
              event.preventDefault();
              foldBack();
            }}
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
      </div>
      {isOpen && (
        <StudioSearchDrop
          search={search}
          {...drop}
          onRecentsCleared={() => fieldRef.current?.focus()}
        />
      )}
      {/* Mounted for as long as the search is, so a screen reader hears its text change. */}
      <p role="status" className="sr-only">
        {search.announcement}
      </p>
    </div>
  );
}
