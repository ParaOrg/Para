import type { KeyboardEvent } from 'react';

import { EntranceSign } from '@/features/routes/cards/entrance-sign';
import { DeleteIcon } from '@/shared/ui/delete-icon';
import { cn } from '@/shared/utils/cn';

import { EntryPointWay } from './entry-point-way';
import { PanelWarning } from './panel-warning';
import type { EntryPointWarnings, FromMiddle } from '../drawing/entry-point-checks';
import {
  boundWord,
  entryPointName,
  farWords,
  nearWords,
  placeWords,
} from '../drawing/entry-point-words';
import {
  entranceFor,
  type DrawnEntryPoint,
  type EntryPointBound,
  type EntryPointLine,
} from '../drawing/station-entry-points';
import { rowId } from '../drawing/use-focus-after';

interface EntryPointRowProps {
  line: EntryPointLine;
  point: DrawnEntryPoint;
  from: FromMiddle;
  warnings: EntryPointWarnings | undefined;
  isSelected: boolean;
  onSelect: () => void;
  onBoundChange: (bound: EntryPointBound) => void;
  onDelete: () => void;
}

/**
 * One entry point in a station's sidebar (Figma 5417:3889, 3a): its sign and where it stands, which
 * select it on the map, the way it serves, and what looks wrong with it. A ferry's always serves
 * both ways, so it has no choice. Delete or Backspace on any of its controls deletes it.
 */
export function EntryPointRow({
  line,
  point,
  from,
  warnings,
  isSelected,
  onSelect,
  onBoundChange,
  onDelete,
}: EntryPointRowProps) {
  const { id, bound } = point;
  const isFerry = line === 'PRFS';
  const where = placeWords(from);
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    // Not the page's Delete too (use-draw-keys.ts), which takes the one selected, perhaps another.
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) onDelete();
  };
  return (
    <li
      data-testid="entry-point-row"
      className={cn(
        'flex flex-col gap-2.5 rounded-xl border bg-bg-surface p-3',
        isSelected
          ? 'border-brand-surface inset-ring inset-ring-brand-surface'
          : 'border-stroke-secondary',
      )}
    >
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          id={rowId(id)}
          aria-pressed={isSelected}
          aria-label={entryPointName(bound, from)}
          aria-keyshortcuts="Delete Backspace"
          onClick={onSelect}
          onKeyDown={handleKeyDown}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm/5 text-text-secondary"
        >
          <EntranceSign entrance={entranceFor(line, bound)} isDecorative />
          <span className="min-w-0">{isFerry ? `${boundWord(bound)} · ${where}` : where}</span>
        </button>
        <button
          type="button"
          aria-label={`Delete ${entryPointName(bound, from)}`}
          onClick={onDelete}
          onKeyDown={handleKeyDown}
          className="size-5 shrink-0 text-text-primary *:size-full"
        >
          <DeleteIcon />
        </button>
      </div>
      {!isFerry && (
        <EntryPointWay
          line={line}
          bound={bound}
          onChange={onBoundChange}
          onKeyDown={handleKeyDown}
        />
      )}
      {warnings && warnings.far !== null && <PanelWarning text={farWords(warnings.far)} />}
      {warnings && warnings.near !== null && (
        <PanelWarning text={nearWords(bound, warnings.near)} />
      )}
    </li>
  );
}
