import { useId, useState, type FormEvent } from 'react';

import { BoxDetailsStep } from './box-details-step';
import { BoxDrawingStep } from './box-drawing-step';
import { cornersWords, stationWords } from './box-note';
import type { BoxStep } from './box-step';
import { DraftAlert } from './draft-alert';
import { HotspotFormHeader } from './hotspot-form-header';
import type { HotspotFormOptions } from './hotspot-form-options';
import { HotspotSaves } from './hotspot-saves';
import { RouteStatusPill } from './route-status-pill';
import { SaveError } from './save-error';
import { useHotspotForm } from './use-hotspot-form';
import { useUnpublish } from './use-unpublish';
import { PanelNote } from '../common/panel-note';
import { LeaveDialog } from '../drawing/leave-dialog';
import { leaveWords } from '../drawing/leave-words';
import { whyCannotSave } from '../drawing/toolbar-text';
import type { Drawing } from '../drawing/use-drawing';

interface HotspotPanelProps extends HotspotFormOptions {
  draw: HotspotFormOptions['draw'] & Pick<Drawing, 'snapping' | 'unresolved'>;
  /** Its box being drawn, or, once Next is pressed, its names and what it links. */
  step: BoxStep;
  isPhone: boolean;
  /** On to the details. */
  onNext: () => void;
  /** Back to its box, which is kept, and so is what was typed. */
  onBack: () => void;
  /** The published hotspot came off the map (Unpublish). */
  onUnpublished?: () => void;
}

/**
 * A hotspot's form, up the whole time its box is drawn (HotspotFormFrame), in two steps: the box
 * (BoxDrawingStep), then its names and what it links (BoxDetailsStep), with its saves. One form for
 * both, so going back to move a corner loses nothing that was typed.
 */
export function HotspotPanel({
  step,
  isPhone,
  onNext,
  onBack,
  onUnpublished,
  ...options
}: HotspotPanelProps) {
  const { draw, existing, isPublished = false } = options;
  const headingId = useId();
  const form = useHotspotForm(options);
  const { kind, status, stored } = form;
  const unpublishing = useUnpublish({
    kind: 'hotspot',
    subjectId: isPublished ? (existing?.id ?? null) : null,
    onUnpublished,
  });

  const [isLeaving, setIsLeaving] = useState(false);
  const handleLeave = () => (form.isChanged ? setIsLeaving(true) : draw.cancel());
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 'details') form.save('draft');
  };
  // A refusal is said with the details, so that is where a save goes from.
  const handleSaveInstead = () => {
    setIsLeaving(false);
    onNext();
    form.save('draft');
  };
  const tooFew = whyCannotSave(draw);
  // The lines the outline reaches are read before a save can say what it links.
  const isReading = tooFew === null && !form.areLinesRead;
  const blocked = tooFew ?? (isReading ? 'Reading the lines near it…' : null);
  const unnamed = form.names.name.trim() ? null : 'Fill in the ground name first';
  const isPlacingOnPhone = isPhone && draw.entryPoints.isPlacing;
  const facts = (
    <div className="flex items-center gap-2">
      <RouteStatusPill status={status} />
      <p className="text-sm/5 text-para-text-secondary">
        {stationWords(form.station) ?? cornersWords(form.corners)}
      </p>
    </div>
  );

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      data-testid="hotspot-panel"
      className="flex min-h-0 flex-1 flex-col"
    >
      {step === 'drawing' ? (
        <BoxDrawingStep
          headingId={headingId}
          kind={kind}
          isEdit={existing !== null}
          ring={draw.controlPoints}
          refusal={draw.entryPoints.refusal}
          status={status}
          isPhone={isPhone}
          nextBlocked={tooFew}
          onLeave={handleLeave}
          onNext={onNext}
        />
      ) : (
        <>
          <HotspotFormHeader
            id={headingId}
            title={existing?.name ?? (kind === 'terminal' ? 'Terminal details' : 'Hintuan details')}
            backLabel="Back to the box"
            onBack={onBack}
            isDisabled={form.busy !== null}
            isPhone={isPhone}
            pill={<RouteStatusPill status={status} />}
          />
          <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-4 pt-3 pb-1 lg:px-5 lg:pt-5">
            {!isPhone && facts}
            <BoxDetailsStep draw={draw} existing={existing} form={form} isPhone={isPhone} />
            {form.error && <SaveError message={form.error} hasDraft={stored.footer.hasDraft} />}
            <DraftAlert error={unpublishing.error ?? stored.error} {...stored.keeping} />
            {isReading && <PanelNote tone="busy">Reading the lines near it…</PanelNote>}
          </div>
          {!isPlacingOnPhone && (
            <HotspotSaves
              busyIntent={form.busy}
              saveBlocked={blocked ?? unnamed}
              isUnpublishing={unpublishing.isBusy}
              onUnpublish={
                status === 'published'
                  ? () => void unpublishing.unpublish(existing?.name ?? `this ${kind}`)
                  : undefined
              }
              {...stored.footer}
            />
          )}
        </>
      )}

      {unpublishing.confirmDialog}
      {stored.confirmDialog}
      {isLeaving && (
        <LeaveDialog
          words={leaveWords(draw)}
          onSave={blocked === null ? handleSaveInstead : undefined}
          onKeep={() => setIsLeaving(false)}
          onDiscard={draw.cancel}
        />
      )}
    </form>
  );
}
