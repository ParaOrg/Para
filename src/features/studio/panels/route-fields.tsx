import { memo } from 'react';

import { IkotNameField } from './ikot-name-field';
import { LoopToggle } from './loop-toggle';
import { ModeField } from './mode-field';
import type { useSavePanel } from './use-save-panel';
import { ViaField } from './via-field';

// The fields that read none of the line: each point added or undone re-renders the panel, and
// they keep their render unless their own value changes.
const MemoizedLoopToggle = memo(LoopToggle);
const MemoizedViaField = memo(ViaField);
const MemoizedModeField = memo(ModeField);

interface RouteFieldsProps {
  panel: ReturnType<typeof useSavePanel>;
  /** A saved line's mode stays as it is, beside what locks the other facts. */
  isModeLocked: boolean;
}

/** The route's own facts, under its line: whether it is an ikot, and its name, its via and its mode. */
export function RouteFields({ panel, isModeLocked }: RouteFieldsProps) {
  const { isLoop, routeLocked } = panel;
  return (
    <section aria-label="Route facts" className="flex flex-col gap-3">
      <MemoizedLoopToggle isLoop={isLoop} isLocked={panel.loopLocked} onChange={panel.setIsLoop} />
      {isLoop && (
        <IkotNameField
          value={panel.signboard}
          isLocked={routeLocked}
          onChange={panel.setSignboard}
        />
      )}
      <div className="grid grid-cols-2 items-start gap-3">
        <MemoizedViaField
          value={panel.via}
          isLoop={isLoop}
          isLocked={routeLocked}
          onChange={panel.setVia}
        />
        <MemoizedModeField mode={panel.mode} isLocked={isModeLocked} onChange={panel.setMode} />
      </div>
    </section>
  );
}
