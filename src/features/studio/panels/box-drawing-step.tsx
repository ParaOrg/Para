import { Button } from '@/design-system/primitives/button';
import { coarsePointer } from '@/features/routes/map/tap';
import type { HotspotKind } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

import { boxNote, cornersWords } from './box-note';
import { FormHeader } from './form-header';
import { boxWords } from './form-small-words';
import type { LineStatus } from './line-detail';
import { RouteStatusPill } from './route-status-pill';
import { PanelNote } from '../common/panel-note';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';
import { EntryPointRefusal } from '../drawing/entry-point-refusal';
import type { Refusal } from '../drawing/entry-point-words';

interface BoxDrawingStepProps {
  /** The heading's id: the form is named by it. */
  headingId: string;
  kind: HotspotKind;
  /** It is saved already, and its box is being changed. */
  isEdit: boolean;
  ring: LngLat[];
  /** An entry point of its station dragged too far away: its signs are on the map in this step too. */
  refusal: Refusal | null;
  status: LineStatus;
  isPhone: boolean;
  /** Why the box can't go on to its details yet; null when it can. */
  nextBlocked: string | null;
  /** Leaves the drawing, asking first when that would lose something: the arrow and Discard. */
  onLeave: () => void;
  onNext: () => void;
}

/**
 * The first step of a hotspot's form (the studio's Figma, G1): how many corners its box has, what
 * to do next, and the way on to its names.
 */
export function BoxDrawingStep({
  headingId,
  kind,
  isEdit,
  ring,
  refusal,
  status,
  isPhone,
  nextBlocked,
  onLeave,
  onNext,
}: BoxDrawingStepProps) {
  const note = boxNote(ring, coarsePointer());
  const small = boxWords(ring.length, status);
  return (
    <>
      <SheetBar title={small.title} detail={small.line} />
      <FormHeader
        id={headingId}
        title={`${isEdit ? 'Edit' : 'New'} ${kind}`}
        backLabel="Leave the drawing"
        onBack={onLeave}
        isPhone={isPhone}
      />
      <SheetBody>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-4 sm:pb-4 lg:gap-6 lg:px-5 lg:pt-5 lg:pb-5">
          <div className="flex items-center gap-2">
            <RouteStatusPill status={status} />
            <p className="text-sm/5 text-para-text-secondary">{cornersWords(ring.length)}</p>
          </div>
          {refusal ? (
            <EntryPointRefusal refusal={refusal} />
          ) : (
            <PanelNote tone={note.tone}>{note.text}</PanelNote>
          )}
          <div className="flex gap-2 *:flex-1">
            <Button variant="secondary" label="Discard" onClick={onLeave} />
            <Button
              variant="primary"
              label="Next: details"
              onClick={onNext}
              disabled={nextBlocked !== null}
              title={nextBlocked ?? undefined}
            />
          </div>
        </div>
      </SheetBody>
    </>
  );
}
