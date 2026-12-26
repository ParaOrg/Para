import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { DrawCount } from './draw-count';
import { ICON_TOOL, STRIP, STRIP_GROUP, STRIP_RULE } from './draw-toolbar-look';
import { LeaveDialog } from './leave-dialog';
import { leaveWords } from './leave-words';
import { PickBar } from './pick-bar';
import { SnapDraw } from './snap-draw';
import { StripNote } from './strip-note';
import { StripTool } from './strip-tool';
import { commandKeys, whyCannotSave, type ExtendEnds } from './toolbar-text';
import { UndoRedo } from './undo-redo';
import { useDrawKeys } from './use-draw-keys';
import type { Drawing } from './use-drawing';

interface DrawToolbarProps {
  draw: Drawing;
  /**
   * Done. Over the map it opens the save form; beside the form it finishes the line, and the form
   * takes the focus. Absent once a hotspot is at its details,
   * where only the form saves.
   */
  onDone?: () => void;
  /** The form stands beside the map, and its Exit is the way out: the strip has no ✕. */
  isBeside?: boolean;
  /** Out of sight while the details stand over the map: only the note under it is left. */
  isAway?: boolean;
  /** Whether the keyboard shortcuts may act. False while a panel is open. */
  keys?: boolean;
  /**
   * While extending: the places the direction being extended runs from and
   * to, and whether its stored line runs the other way round, so the two
   * keep buttons can say which part they keep in the jeep's own order.
   */
  ends?: ExtendEnds | null;
}

/**
 * The drawing's strip (Figma 5448:3118), over the top of the map: Undo, Redo | Move, Snap, Draw |
 * Done, and under it the hint for the picked tool. On a narrow map, a phone's, it stays at the
 * foot, where a thumb is, clear of the map's own buttons at the right. What is drawn so far is read out to a screen reader (draw-count.tsx).
 *
 * Serves both a route trace and a hotspot outline. The outline needs three corners, has no router
 * to wait for, and has no tools because every edge is already straight.
 *
 * The buttons answer to keys as well (use-draw-keys.ts), but only while `keys` is true: the
 * studio turns them off the moment a panel opens, so Enter in the save form submits the form and
 * Ctrl+Z in a field is the browser's own undo. Escape only clears the selection; it never
 * cancels, because cancel discards the whole trace, and that should not be one stray key away.
 */
export function DrawToolbar({ ends = null, ...strip }: DrawToolbarProps) {
  if (strip.draw.picking) return <PickBar draw={strip.draw} ends={ends} />;
  return <Strip {...strip} />;
}

function Strip({
  draw,
  onDone,
  isBeside = false,
  isAway = false,
  keys = true,
}: Omit<DrawToolbarProps, 'ends'>) {
  const points = draw.controlPoints.length;
  const [isLeaving, setIsLeaving] = useState(false);
  const doneReason = whyCannotSave(draw);
  const canDone = doneReason === null;
  const noun = draw.area ? 'hotspot' : 'route';

  useDrawKeys({
    draw,
    isOn: keys,
    points,
    canDone: canDone && onDone !== undefined,
    isArea: draw.area !== null,
    onDone: () => onDone?.(),
  });

  const handleSaveInstead = () => {
    setIsLeaving(false);
    onDone?.();
  };

  return (
    <div
      data-testid="draw-toolbar"
      data-draw-strip
      className="group/strip pointer-events-none absolute right-4 bottom-[calc(1rem+max(0.5rem+env(safe-area-inset-bottom),var(--dock-foot,0px)))] left-[calc(1rem+var(--panel-room,0px))] z-10 flex flex-col-reverse items-center gap-2 @wide:top-[calc(1rem+var(--map-safe-top))] @wide:bottom-auto @wide:flex-col @wide:gap-4"
    >
      <DrawCount draw={draw} />
      <div className={cn(STRIP, isAway && 'hidden')}>
        <div className={STRIP_GROUP}>
          <UndoRedo draw={draw} />
        </div>
        {(!draw.area || onDone) && (
          // On a phone the tools take a row of their own, under Undo, Redo and the ✕.
          <div className={cn(STRIP_GROUP, !draw.area && 'order-1 @wide:order-none')}>
            {!draw.area && <SnapDraw draw={draw} />}
            {!draw.area && onDone && <span aria-hidden className={STRIP_RULE} />}
            {onDone && (
              <StripTool
                what={doneReason ?? (isBeside ? 'Finish the line' : `Save this ${noun}`)}
                keys={canDone ? commandKeys(['↵']) : []}
              >
                {(tooltipId) => (
                  <Button
                    variant="primary"
                    size="small"
                    label="Done"
                    onClick={onDone}
                    disabled={!canDone}
                    aria-describedby={tooltipId}
                  />
                )}
              </StripTool>
            )}
          </div>
        )}
        {!isBeside && (
          <div className={STRIP_GROUP}>
            <button
              type="button"
              onClick={points > 0 ? () => setIsLeaving(true) : draw.cancel}
              aria-label={`Discard this ${noun}`}
              title={`Discard this ${noun}`}
              className={ICON_TOOL}
            >
              <span aria-hidden className="size-5 *:size-full">
                <CloseIcon />
              </span>
            </button>
          </div>
        )}
      </div>
      <StripNote draw={draw} />

      {isLeaving && (
        <LeaveDialog
          words={leaveWords(draw)}
          onSave={canDone && onDone ? handleSaveInstead : undefined}
          onKeep={() => setIsLeaving(false)}
          onDiscard={draw.cancel}
        />
      )}
    </div>
  );
}
