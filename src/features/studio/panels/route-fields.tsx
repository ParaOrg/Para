import { memo, use } from 'react';

import { DrawingOriginContext } from './drawing-origin';
import { IkotFields } from './ikot-fields';
import { ModeField } from './mode-field';
import type { useSavePanel } from './use-save-panel';
import { ViaField } from './via-field';

// The fields that read none of the line: each point added or undone re-renders the panel, and
// they keep their render unless their own value changes.
const MemoizedViaField = memo(ViaField);
const MemoizedModeField = memo(ModeField);

interface RouteFieldsProps {
  panel: ReturnType<typeof useSavePanel>;
  /** A saved line's mode stays as it is, beside what locks the other facts. */
  isModeLocked: boolean;
}

/** The route's own facts, under its line: whether it is an ikot, and its name, its via and its mode. */
export function RouteFields({ panel, isModeLocked }: RouteFieldsProps) {
  const { isLoop, routeLocked, parent, mode } = panel;
  const origin = use(DrawingOriginContext);
  return (
    <section aria-label="Route facts" className="flex flex-col gap-3">
      <IkotFields panel={panel} />
      <div className="grid grid-cols-2 items-start gap-3">
        <MemoizedViaField
          value={panel.via}
          isLoop={isLoop}
          isLocked={routeLocked}
          onChange={panel.setVia}
        />
        <MemoizedModeField
          mode={mode}
          isLocked={isModeLocked}
          onChange={panel.setMode}
          hint={parent ? undefined : origin?.hintOf(mode)}
        />
      </div>
    </section>
  );
}
