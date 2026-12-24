import { useEffect } from 'react';

import { canDeleteFrom } from './drawing-edits';
import { isBehindDialog } from './is-behind-dialog';
import { isTyping } from './toolbar-text';
import type { Drawing } from './use-drawing';

interface UseDrawKeysOptions {
  draw: Drawing;
  /** Whether the keys may act: off while a panel is open. Behind a dialog none does. */
  isOn: boolean;
  points: number;
  canDone: boolean;
  isArea: boolean;
  onDone: () => void;
}

/**
 * The drawing's keys, the toolbar's buttons by keyboard, as Figma's:
 * Ctrl/⌘+Z undoes the last edit, whatever it was; Ctrl/⌘+Shift+Z or Ctrl+Y
 * redoes; Ctrl/⌘+Enter is Done; V is Move, S is Snap, D is Draw, F flips
 * between Snap and Draw (a route's only); Escape deselects every point,
 * hiding the handles and closing the bar; Delete or Backspace is the point
 * bar's Delete, of every point selected, or the entry point selected's; both
 * with Shift held too, as a Shift+click leaves it. Plain Enter is no shortcut:
 * it stays a focused button's, once a press. A key typed in a field is the field's, and one
 * pressed in a dialog is the dialog's.
 */
export function useDrawKeys({ draw, isOn, points, canDone, isArea, onDone }: UseDrawKeysOptions) {
  const entryPoint = draw.entryPoints.selectedId;
  useEffect(() => {
    // Enter held down on Done goes on repeating, by then on what Done moved the focus to: a button
    // it would press, or a field whose form it would save.
    const handleHeldEnter = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && event.repeat) event.preventDefault();
    };
    window.addEventListener('keydown', handleHeldEnter);
    return () => window.removeEventListener('keydown', handleHeldEnter);
  }, []);
  useEffect(() => {
    if (!isOn) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.altKey || isBehindDialog()) return;
      const isCommandHeld = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (isCommandHeld && ((event.shiftKey && key === 'z') || (!event.shiftKey && key === 'y'))) {
        // Redo, by either computer's habit: Ctrl/⌘+Shift+Z, or Windows' Ctrl+Y.
        event.preventDefault();
        if (draw.canRedo) draw.redo();
      } else if (isCommandHeld && !event.shiftKey && key === 'z') {
        // Same as the button: nothing to undo is nothing to do, but the
        // browser's own undo must not run on the map either way.
        event.preventDefault();
        if (draw.canUndo) draw.undo();
      } else if (isCommandHeld && !event.shiftKey && event.key === 'Enter') {
        event.preventDefault();
        if (canDone && !event.repeat) onDone();
      } else if (isCommandHeld) {
        // The keys below are plain keys only: Ctrl+S, Ctrl+D or Ctrl+Delete stay the browser's.
        return;
      } else if (event.key === 'Escape') {
        // Not an Escape something over the map already answered (a toggletip's note closing).
        if (event.defaultPrevented) return;
        // Deselects, as a pen tool's Escape does: the handles hide, the bar closes.
        draw.hideHandles();
        draw.select(null);
      } else if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        draw.selected.length > 0
      ) {
        // The bar's own Delete, Put back after it included; a hotspot keeps its three corners.
        event.preventDefault();
        if (canDeleteFrom(isArea, points, draw.selected.length)) draw.deleteSelected();
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && entryPoint !== null) {
        event.preventDefault();
        if (!event.repeat) draw.entryPoints.remove(entryPoint);
      } else if (event.shiftKey) {
        // Escape and Delete work with Shift still held from selecting; the letters are plain only.
        return;
      } else if (!isArea && key === 'v') {
        event.preventDefault();
        draw.setMoving(true);
      } else if (!isArea && (key === 's' || key === 'd' || key === 'f')) {
        event.preventDefault();
        draw.setFreehand(key === 'f' ? !draw.freehand : key === 'd');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOn, points, canDone, isArea, draw, entryPoint, onDone]);
}
