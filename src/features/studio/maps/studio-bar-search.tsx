import type { RefObject } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { cn } from '@/shared/utils/cn';

import { MagnifierIcon } from './search-icons';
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
 * The studio search in the Studio bar (option A of "Proposal: Search in the top bar", Figma
 * 5300:3087): the field 24 after "Para Studio", filling the room up to the view switch, at most
 * 360. With under 240 of room (`--container-bar-search`, a window under about 1230) or on a phone,
 * it folds into a magnifier; pressed, or "/", the field spreads across the bar (useSearchFold),
 * on a phone with a back arrow in front. It reads two widths: the bar's own (`bar`, a phone
 * under 768) and the room the bar leaves it (`search`). Its list hangs from it (StudioSearchDrop).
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
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2 @3xl/bar:relative',
        isSpread && '-ml-1 @3xl/bar:ml-0',
      )}
    >
      {isSpread && (
        <span className="flex @3xl/bar:hidden">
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
      <div className="@container/search flex min-w-8 flex-1 items-center justify-end @3xl/bar:min-w-0 @3xl/bar:justify-start">
        <button
          ref={openerRef}
          type="button"
          aria-label="Search places"
          aria-expanded={isSpread}
          title="Search places"
          onClick={spread}
          className={cn(
            'size-8 shrink-0 rounded-full bg-surface-secondary p-1.5 text-content-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface',
            // On a phone 8 from the account, which the bar sets 12 from what comes before it.
            isSpread ? 'hidden' : '-mr-1 block @3xl/bar:mr-0 @3xl/bar:@bar-search/search:hidden',
          )}
        >
          <MagnifierIcon />
        </button>
        <div
          className={cn(
            'min-w-0 flex-1',
            isSpread ? 'block' : 'hidden max-w-90 @3xl/bar:@bar-search/search:block',
          )}
        >
          <StudioSearchField
            ref={fieldRef}
            value={search.query}
            onChange={(event) => search.handleQueryChange(event.target.value)}
            onClear={() => {
              search.handleClear();
              // The ✕ goes once the field is empty: focus must not go with it.
              fieldRef.current?.focus();
            }}
            onKeyDown={(event) => {
              search.handleKeyDown(event);
              // An Esc the search has no use for folds the spread field away.
              if (!isSpread || event.key !== 'Escape' || event.defaultPrevented) return;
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
