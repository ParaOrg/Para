import { Fragment } from 'react';

import { nameParts } from '@/features/routes/search/name-parts';
import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import { cn } from '@/shared/utils/cn';

import { SearchTile, tileOf } from './search-tile';
import { statusClasses } from '../common/status-look';
import { EditIcon } from '../panels/route-line-icons';

interface SearchRowProps {
  /** The option's id: the field's aria-activedescendant names it while the arrows are on it. */
  id: string;
  facts: SearchRowFacts;
  /** What is typed: bold where it appears in the name. Empty for a recent search. */
  typed: string;
  isActive: boolean;
  /** Shaded with no arrow on it: a pasted spot, the one row there is, which Enter takes. */
  isNext?: boolean;
  onPick: () => void;
  /** Its row in a grid the list shares with what stands beside it (the recent searches' ✕). */
  gridRow?: number;
}

/**
 * One row of the studio's search (Figma 65:420): its tile, the name whole, with what is typed in
 * bold, what it is under it, and a draft's mark at its right. An option of the list: the field
 * keeps focus, its arrows and Enter go through the rows, and a press picks.
 */
export function SearchRow({
  id,
  facts,
  typed,
  isActive,
  isNext = false,
  onPick,
  gridRow,
}: SearchRowProps) {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a combobox's keys stay on its field (useStudioPlaceSearch's arrows and Enter); the row only takes the pointer
    <div
      id={id}
      role="option"
      aria-selected={isActive}
      // Never tabbed to: the field's arrows move through the rows (aria-activedescendant).
      tabIndex={-1}
      // The field keeps focus: a press here must not blur it before the pick lands.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPick}
      style={gridRow === undefined ? undefined : { gridRow }}
      className={cn(
        'flex min-h-14 min-w-0 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-para-surface-hover',
        (isActive || isNext) && 'bg-para-surface-hover',
      )}
    >
      <SearchTile kind={tileOf(facts)} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base/6 font-medium wrap-anywhere text-para-text-primary">
          <MatchedName name={facts.label} typed={typed} />
        </span>
        {facts.detail && (
          <span className="text-sm/5 wrap-anywhere text-para-text-secondary">{facts.detail}</span>
        )}
      </span>
      {facts.note && (
        <span className={cn('flex shrink-0 items-center gap-1', statusClasses('warning'))}>
          <span aria-hidden className="size-3.5 *:size-full">
            <EditIcon />
          </span>
          {facts.note}
        </span>
      )}
    </div>
  );
}

/** A name with what is typed bold where it first appears in it. */
function MatchedName({ name, typed }: { name: string; typed: string }) {
  return nameParts(name, typed).map((part, index) =>
    part.isMatch ? (
      // A name is cut in at most three parts, in order: the index is their key.
      <strong key={index} className="font-bold">
        {part.text}
      </strong>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}
