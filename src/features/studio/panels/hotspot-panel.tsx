import { useId, useState, type FormEvent } from 'react';

import { BoxBoundField } from './box-bound-field';
import { DraftAlert } from './draft-alert';
import { EntryPointsSection } from './entry-points-section';
import type { HotspotFormOptions } from './hotspot-form-options';
import { HotspotInformation } from './hotspot-information';
import { LineDetail } from './line-detail';
import { PassesThrough } from './passes-through';
import { SaveFooter } from './save-footer';
import { BESIDE_BODY } from './sheet';
import { TerminalChecklist } from './terminal-checklist';
import { useHotspotForm } from './use-hotspot-form';
import { useLineStamps } from './use-line-stamps';
import { useUnpublish } from './use-unpublish';
import { LeaveDialog } from '../drawing/leave-dialog';
import { leaveWords } from '../drawing/leave-words';

interface HotspotPanelProps extends HotspotFormOptions {
  /** Back to the map, when the form covers it. Absent beside the map, where Exit ends the drawing. */
  onCancel?: () => void;
  /** Why a save can't go yet, said under the form; null when it can. Beside the map only. */
  saveBlocked?: string | null;
  /** The published hotspot came off the map (Unpublish). */
  onUnpublished?: () => void;
}

/**
 * A hotspot's sidebar: beside the map on a computer the whole time its outline is drawn, over it
 * at Done on a phone, as a route's is (SavePanel), wrapped by the caller in SaveBesideFrame or
 * SaveSheetFrame. Its Information, which way a hintuan serves (BoxBoundField) or a train's or
 * ferry's station's entry points (EntryPointsSection), then what it links,
 * then its Line detail and the same footer. Name is the only required field.
 *
 * Terminal: a checklist of every direction, pre-ticked with the ones that
 * start inside the outline; the owner decides (TerminalChecklist). Hintuan:
 * a read-only preview of the directions that will stop there — its outline and
 * its bound decide, and this shows exactly what the save will write
 * (PassesThrough).
 */
export function HotspotPanel({
  onCancel,
  saveBlocked = null,
  onUnpublished,
  ...options
}: HotspotPanelProps) {
  const { draw, existing, isPublished = false } = options;
  const headingId = useId();
  const isBeside = !onCancel;
  const form = useHotspotForm(options);
  const { kind, status, stored } = form;
  const stamps = useLineStamps('hotspot', existing?.id ?? null);
  const unpublishing = useUnpublish({
    kind: 'hotspot',
    subjectId: isPublished ? (existing?.id ?? null) : null,
    onUnpublished,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    form.save('draft');
  };
  const [isLeaving, setIsLeaving] = useState(false);
  // A new outline is nowhere else, so leaving it is asked about even when this form changed nothing.
  const isUnsaved = form.isChanged || (!existing && draw.controlPoints.length > 0);
  const handleExit = () => (isUnsaved ? setIsLeaving(true) : draw.cancel());
  const handleSaveInstead = () => {
    setIsLeaving(false);
    form.save('draft');
  };
  // The lines the outline reaches are read before a save can say what it links.
  const blocked = saveBlocked ?? (form.areLinesRead ? null : 'Reading the lines near it…');

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      data-testid="hotspot-panel"
      className={isBeside ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      <div className={isBeside ? BESIDE_BODY : 'flex flex-col gap-5'}>
        <HotspotInformation
          headingId={headingId}
          kind={kind}
          isSaved={existing !== null}
          hasDraft={stored.footer.hasDraft}
          isBeside={isBeside}
          {...form.names}
        />

        {form.boxBound && <BoxBoundField {...form.boxBound} />}
        <EntryPointsSection entryPoints={draw.entryPoints} ring={draw.controlPoints} />

        {kind === 'terminal' ? (
          <TerminalChecklist {...form.checklist} />
        ) : (
          <PassesThrough {...form.passes} />
        )}

        <LineDetail points={form.corners} pointsTerm="Corners" status={status} {...stamps} />

        {form.error && (
          <p role="alert" className="text-sm text-content-error">
            {form.error}
          </p>
        )}
        <DraftAlert error={unpublishing.error ?? stored.error} {...stored.keeping} />
        {blocked && <p className="text-sm text-content-quaternary">{blocked}</p>}
      </div>

      <SaveFooter
        busyIntent={form.busy}
        status={status}
        isUnpublishing={unpublishing.isBusy}
        onUnpublish={() => unpublishing.unpublish(existing?.name ?? `this ${kind}`)}
        saveBlocked={blocked}
        onExit={handleExit}
        onCancel={onCancel}
        {...stored.footer}
      />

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
