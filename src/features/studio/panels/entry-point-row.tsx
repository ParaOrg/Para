import { useEffect, useRef, type KeyboardEvent } from 'react';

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
  wayWords,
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
 * One entry point in a station's sidebar (the studio's Figma, G4): its sign and where it stands, which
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
  // Picked by its sign on the map, its row may be out of sight in the list.
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isSelected) rowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);
  const handleKeyDown = (e: KeyboardEvent) => {
    // With Ctrl, ⌘ or Alt held the key is the browser's, as on the sign.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    // Not the page's Delete too (use-draw-keys.ts), which takes the one selected, perhaps another.
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) onDelete();
  };
  return (
    <li
      ref={rowRef}
      data-testid="entry-point-row"
      data-entry-point={id}
      className={cn(
        'flex flex-col gap-2 rounded-xl border bg-para-surface-default p-3',
        isSelected
          ? 'border-para-border-selected inset-ring inset-ring-para-border-selected'
          : 'border-para-border-default',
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
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm/5 text-para-text-primary"
        >
          {!isFerry && <EntranceSign entrance={entranceFor(line, bound)} isDecorative />}
          <span className="min-w-0">{isFerry ? `${boundWord(bound)} · ${where}` : where}</span>
        </button>
        <button
          type="button"
          aria-label={`Delete ${entryPointName(bound, from)}`}
          title="Delete this entry point (Delete or Backspace)"
          onClick={onDelete}
          onKeyDown={handleKeyDown}
          className="size-8 shrink-0 rounded-lg p-1.5 text-para-text-primary *:size-full hover:bg-para-surface-hover"
        >
          <DeleteIcon />
        </button>
      </div>
      {!isFerry && (
        <EntryPointWay
          line={line}
          bound={bound}
          label={wayWords(from)}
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
