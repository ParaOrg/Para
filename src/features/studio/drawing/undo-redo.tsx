import type { ReactNode } from 'react';

import { RedoIcon, UndoIcon } from './draw-toolbar-icons';
import { ICON_TOOL } from './draw-toolbar-look';
import { StripTool } from './strip-tool';
import { commandKeys } from './toolbar-text';
import type { Drawing } from './use-drawing';

interface UndoRedoProps {
  draw: Pick<Drawing, 'undo' | 'canUndo' | 'redo' | 'canRedo'>;
}

/** Undo | Redo, the strip's first two buttons: icons only, so each is named for a screen reader. */
export function UndoRedo({ draw }: UndoRedoProps) {
  return (
    <div className="flex gap-1">
      <HistoryButton
        label="Undo"
        what="Take back the last edit"
        keys={commandKeys(['Z'])}
        icon={<UndoIcon />}
        isDisabled={!draw.canUndo}
        onClick={draw.undo}
      />
      <HistoryButton
        label="Redo"
        what="Put it back"
        keys={commandKeys(['Shift', 'Z'])}
        icon={<RedoIcon />}
        isDisabled={!draw.canRedo}
        onClick={draw.redo}
      />
    </div>
  );
}

interface HistoryButtonProps {
  label: 'Undo' | 'Redo';
  what: string;
  keys: readonly string[];
  icon: ReactNode;
  isDisabled: boolean;
  onClick: () => void;
}

function HistoryButton({ label, what, keys, icon, isDisabled, onClick }: HistoryButtonProps) {
  return (
    <StripTool what={what} keys={keys}>
      {(tooltipId) => (
        <button
          type="button"
          onClick={onClick}
          disabled={isDisabled}
          aria-label={label}
          aria-describedby={tooltipId}
          className={ICON_TOOL}
        >
          {icon}
        </button>
      )}
    </StripTool>
  );
}
