import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { CloseIcon } from '@/shared/ui/route-icons';

import { DrawCount } from './draw-count';
import { ICON_TOOL, STRIP, STRIP_PLACE, STRIP_RULE } from './draw-toolbar-look';
import type { ExtendEnds } from './extend-words';
import { LeaveDialog } from './leave-dialog';
import { leaveWords } from './leave-words';
import { PickBar } from './pick-bar';
import { PickHint } from './pick-hint';
import { SnapDraw } from './snap-draw';
import { StripNote } from './strip-note';
import { StripTool } from './strip-tool';
import { commandKeys, whyCannotSave } from './toolbar-text';
import { UndoRedo } from './undo-redo';
import { useDrawKeys } from './use-draw-keys';
import type { Drawing } from './use-drawing';

interface DrawToolbarProps {
  draw: Drawing;
  /**
   * Done: the line is finished, and what is saved with it opens. Absent for a hotspot beside its form, which has nothing to finish: every
   * click on its map adds a corner, and only the form saves.
   */
  onDone?: () => void;
  /** The form stands beside the map, and its Exit is the way out: the strip has no ✕. */
  isBeside?: boolean;
  /** Out of sight while the details stand over the map; its keys still act on the line. */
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
 * The drawing's strip (the studio's Figma, D2), over the top of the map: Undo, Redo | Move, Snap, Draw |
 * Done, and under it the hint for the picked tool; on a phone over the sheet at the foot, where a
 * thumb is. While Extend has a spot to pick there is only the hint.
 *
 * Serves both a route trace and a hotspot outline, which needs three corners and has no tools,
 * because every edge is already straight.
 *
 * The buttons answer to keys as well (use-draw-keys.ts), but only while `keys` is true: the
 * studio turns them off the moment a panel opens, so Enter in the save form submits the form and
 * Ctrl+Z in a field is the browser's own undo. Escape only clears the selection; it never
 * cancels, because cancel discards the whole trace, and that should not be one stray key away.
 */
export function DrawToolbar({ ends = null, ...strip }: DrawToolbarProps) {
  const { picking } = strip.draw;
  if (picking && !strip.isBeside) return <PickBar draw={strip.draw} ends={ends} />;
  if (picking) return <PickHint spot={picking.spot} />;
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
      className={`group/strip ${STRIP_PLACE} ${isAway ? 'invisible' : ''}`}
    >
      <DrawCount draw={draw} />
      <div className={STRIP}>
        <UndoRedo draw={draw} />
        {!draw.area && (
          <>
            <span aria-hidden className={STRIP_RULE} />
            <SnapDraw draw={draw} />
          </>
        )}
        {onDone && (
          <>
            <span aria-hidden className={STRIP_RULE} />
            <StripTool
              what={doneReason ?? (isBeside ? 'Finish the line' : `Save this ${noun}`)}
              keys={canDone ? commandKeys(['↵']) : []}
            >
              {(tooltipId) => (
                <Button
                  variant="primary"
                  label="Done"
                  onClick={onDone}
                  disabled={!canDone}
                  aria-describedby={tooltipId}
                />
              )}
            </StripTool>
          </>
        )}
        {!isBeside && (
          <button
            type="button"
            onClick={points > 0 ? () => setIsLeaving(true) : draw.cancel}
            aria-label={`Discard this ${noun}`}
            title={`Discard this ${noun}`}
            className={ICON_TOOL}
          >
            <span aria-hidden className="*:size-full">
              <CloseIcon />
            </span>
          </button>
        )}
      </div>
      <StripNote draw={draw} isBeside={isBeside} />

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
