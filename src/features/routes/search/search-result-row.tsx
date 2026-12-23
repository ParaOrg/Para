import { Fragment, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { nameParts } from './name-parts';
import type { SearchRowFacts } from './search-row-facts-type';
import { SearchTypeIcon } from './search-type-icon';

/** A station's line on a chip in the line's own fill (the proposal's Line badge, RouteBadge's look). */
const LINE_BADGE: Readonly<Record<string, string>> = {
  'LRT-1': 'bg-card-lrt-one-fill text-text-on-fill',
  'LRT-2': 'bg-card-lrt-two-fill text-text-on-fill',
  'MRT-3': 'bg-card-mrt-three-fill text-text-primary',
  PRFS: 'bg-card-ferry-fill text-text-on-fill',
  'EDSA-C': 'bg-card-edsa-carousel-fill text-text-on-fill',
};

interface SearchResultRowProps {
  /** The option's id: the field's aria-activedescendant names it while the arrows are on it. */
  id: string;
  facts: SearchRowFacts;
  /** What is typed: bold where it appears in the name. Empty for a recent search. */
  typed: string;
  /** Bold in the line under the name too: the commuter's, which says where a result is. */
  isDetailMatched?: boolean;
  isActive: boolean;
  onPick: () => void;
  /** It can do nothing just now, and looks it. */
  isDisabled?: boolean;
  /** Room at the end for a button laid over the row beside it (a recent search's ✕). */
  hasEndButton?: boolean;
  /** Drawn in place of the kind's glyph: a recent search's history, a route's vehicle, a school. */
  glyph?: ReactNode;
}

/** A text with what is typed bold where it first appears in it. */
function MatchedText({ text, typed }: { text: string; typed: string }) {
  return nameParts(text, typed).map((part, index) =>
    part.isMatch ? (
      // A text is cut in at most three parts, in order: the index is their key.
      <strong key={index} className="font-bold">
        {part.text}
      </strong>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}

/**
 * One search result (the proposal's SearchResultRow, 5114:2850): its type glyph, the name with
 * the typed text bold, a station's line and a draft's tag, and its kind under it. An option of
 * the list: the field keeps focus, its arrows and ↵ go through the rows, and a press picks.
 */
export function SearchResultRow({
  id,
  facts,
  typed,
  isDetailMatched = false,
  isActive,
  onPick,
  isDisabled = false,
  hasEndButton = false,
  glyph,
}: SearchResultRowProps) {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a combobox's keys stay on its field (useStudioPlaceSearch's arrows and Enter); the row only takes the pointer
    <div
      id={id}
      role="option"
      aria-selected={isActive}
      aria-disabled={isDisabled || undefined}
      // Never tabbed to: the field's arrows move through the rows (aria-activedescendant).
      tabIndex={-1}
      // The field keeps focus: a press here must not blur it before the pick lands.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPick}
      className={cn(
        'flex cursor-pointer items-center gap-3 py-2 pl-4 text-text-primary',
        hasEndButton ? 'pr-11' : 'pr-3',
        isActive && 'bg-bg-surface-secondary',
        isDisabled && 'opacity-60',
      )}
    >
      {glyph ? (
        <span aria-hidden className="block size-6 shrink-0 text-text-primary *:size-full">
          {glyph}
        </span>
      ) : (
        <SearchTypeIcon kind={facts.icon} />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm/5">
            <MatchedText text={facts.label} typed={typed} />
          </span>
          {facts.line && (
            <span
              className={cn(
                'shrink-0 rounded-md px-1.5 text-sm/5 font-semibold',
                LINE_BADGE[facts.line] ?? 'bg-bg-fill-inverse text-text-on-fill',
              )}
            >
              {facts.line}
            </span>
          )}
          {facts.note && (
            <span className="shrink-0 rounded-md bg-bg-surface-secondary px-1.5 text-xs/4 text-text-secondary">
              {facts.note}
            </span>
          )}
        </span>
        {facts.detail && (
          <span className="truncate text-sm/5 text-text-secondary">
            {isDetailMatched ? <MatchedText text={facts.detail} typed={typed} /> : facts.detail}
          </span>
        )}
      </span>
    </div>
  );
}
