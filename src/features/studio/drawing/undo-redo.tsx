import { RedoIcon, UndoIcon } from './draw-toolbar-icons';
import { ICON_TOOL, PILL } from './draw-toolbar-look';
import { withCommand } from './toolbar-text';
import type { Drawing } from './use-drawing';

interface UndoRedoProps {
  draw: Drawing;
}

/**
 * Undo | Redo, the drawing toolbar's first pill (4304:21645): icons only, so
 * each is named for a screen reader and titled with its key. They step through
 * every edit, not only the points placed (use-history.ts).
 */
export function UndoRedo({ draw }: UndoRedoProps) {
  return (
    <div className={PILL}>
      <button
        type="button"
        onClick={draw.undo}
        disabled={!draw.canUndo}
        aria-label="Undo"
        title={`Undo the last edit (${withCommand('Z')})`}
        className={ICON_TOOL}
      >
        <UndoIcon />
      </button>
      <button
        type="button"
        onClick={draw.redo}
        disabled={!draw.canRedo}
        aria-label="Redo"
        title={`Redo the edit undone (${withCommand('Shift+Z')})`}
        className={ICON_TOOL}
      >
        <RedoIcon />
      </button>
    </div>
  );
}
