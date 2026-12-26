import { use, useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { DirectionRow } from '@/features/routes/model/routes';
import { cn } from '@/shared/utils/cn';

import { BroughtBackNotice } from './brought-back-notice';
import { DrawHeader } from './draw-header';
import { DrawSummary } from './draw-summary';
import { DrawingOriginContext } from './drawing-origin';
import { drawingTitle, lineBetween } from './drawing-title';
import { DrawnLineSections, type DrawnLine } from './drawn-line-sections';
import { IkotFields } from './ikot-fields';
import { LineNotices } from './line-notices';
import { LineSourceContext } from './line-source-context';
import { SheetToggle } from './sheet-toggle';
import type { OtherStart } from './start-choices';
import { StraightNotice } from './straight-notice';
import { useLinePoints } from './use-line-points';
import type { useSavePanel } from './use-save-panel';
import { lineRuns } from '../drawing/line-runs';
import { distanceAlong } from '../drawing/point-places';

interface DrawingStepProps {
  /** The heading's id: the form is named by it. */
  headingId: string;
  draw: DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  directions: DirectionRow[];
  isEdit: boolean;
  isReturnTrip: boolean;
  isPhone: boolean;
  /** Why the line can't go on to its details yet; null when it can. */
  nextBlocked: string | null;
  onStartFrom?: (start: OtherStart) => void;
  /** Leaves the drawing: the ✕ and Discard. */
  onLeave: () => void;
  onNext: () => void;
  /** What went wrong with the draft, said over the buttons. */
  children?: ReactNode;
}

/**
 * The first step of a route's form (the studio's Figma, D1 and D2): its points and what the line
 * is, with the way on to its details. On a phone a low sheet says it in two rows and opens on the
 * points; with nothing drawn there is only the list to show.
 */
export function DrawingStep({
  headingId,
  draw,
  panel,
  directions,
  isEdit,
  isReturnTrip,
  isPhone,
  nextBlocked,
  onStartFrom,
  onLeave,
  onNext,
  children,
}: DrawingStepProps) {
  const [openChoice, setIsOpen] = useState<boolean | null>(null);
  const { isLoop, ends, signboard } = panel;
  const origin = use(DrawingOriginContext);
  const points = draw.controlPoints.length;
  const lineSource = use(LineSourceContext);
  // With nothing drawn the points are the other ways to start: the sheet opens on them, as it does
  // on the places to check in a line that came from another map.
  // A phone's card of what is selected stands over the sheet, which is low and out of reach under
  // it. The card at the top stays in sight, and so does its way out.
  const isUnderCard = isPhone && draw.selected.length > 0;
  const isOpen = (openChoice ?? (points === 0 || lineSource !== null)) && !isUnderCard;
  const isListShown = !isPhone || isOpen;
  const facts = useLinePoints(draw, panel);
  const start = ends.start.place?.label ?? facts.at(0)?.name ?? null;
  const end = ends.end.place?.label ?? null;

  // What was pressed goes out of sight with the list: the map has the keyboard's focus.
  const showMap = () => {
    setIsOpen(false);
    draw.focusMap();
  };

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col overflow-y-auto',
        isPhone
          ? 'gap-4 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]'
          : 'gap-6 p-4 lg:p-5',
      )}
    >
      <DrawHeader
        id={headingId}
        title={drawingTitle({ isEdit, isReturnTrip, isLoop, ikotName: signboard, isPhone })}
        length={points > 1 ? distanceAlong(draw.metres) : null}
        isPhone={isPhone}
        isReturnTrip={isReturnTrip}
        onClose={onLeave}
      />
      <div inert={isUnderCard} className="contents">
        {isPhone && <SheetToggle isOpen={isOpen} onOpenChange={setIsOpen} />}
        <BroughtBackNotice draw={draw} />
        {isListShown && lineSource}
        {isListShown ? (
          <DrawnLineSections
            draw={draw}
            panel={panel}
            points={facts}
            directions={directions}
            isEdit={isEdit}
            onStartFrom={onStartFrom}
            isPhone={isPhone}
            onShowMap={isPhone ? showMap : undefined}
          >
            {isLoop && <IkotFields panel={panel} />}
            <StraightNotice draw={draw} />
            <LineNotices panel={panel} />
          </DrawnLineSections>
        ) : isLoop ? (
          <IkotFields panel={panel} />
        ) : (
          <DrawSummary
            title={countedPoints(points, lineRuns(draw.segments).byHandM)}
            detail={isLoop ? null : lineBetween(start, end)}
            onOpen={() => setIsOpen(true)}
          />
        )}
        {!isListShown && <LineNotices panel={panel} />}
        {origin?.section}
        {children}
        {points > 0 && (
          <div className="flex shrink-0 gap-2 *:flex-1 [&>*]:w-full">
            {!isPhone && <Button variant="secondary" label="Discard" onClick={onLeave} />}
            <Button
              variant="primary"
              label="Next: details"
              onClick={onNext}
              disabled={nextBlocked !== null}
              title={nextBlocked ?? undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function countedPoints(points: number, straightM: number): string {
  if (points === 0) return 'Nothing drawn yet';
  const counted = `${points} ${points === 1 ? 'point' : 'points'}`;
  return straightM > 0 ? `${counted} · ${distanceAlong(straightM)} straight` : counted;
}
