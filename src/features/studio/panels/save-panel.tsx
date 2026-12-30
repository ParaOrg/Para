import type { MapLibreMap } from 'maplibre-gl';
import { useId, useRef, useState, type FormEvent } from 'react';

import { discardingLine } from './discarding-line';
import type { DrawStep } from './draw-step';
import { DrawingStep } from './drawing-step';
import type { DrawnLine } from './drawn-line-sections';
import { RouteDetailsStep } from './route-details-step';
import type { SaveToast } from './save-toast';
import type { OtherStart } from './start-choices';
import { useLineStamps } from './use-line-stamps';
import { openPickersOf, useNextStepFocus } from './use-next-step-focus';
import { useRouteChanged } from './use-route-changed';
import { useSavePanel, type UseSavePanelOptions } from './use-save-panel';
import { useStoredDraft } from './use-stored-draft';
import { useUnpublish } from './use-unpublish';
import { LeaveDialog } from '../drawing/leave-dialog';
import { leaveWords } from '../drawing/leave-words';
import { whyCannotSave } from '../drawing/toolbar-text';
import type { Drawing } from '../drawing/use-drawing';

const linkedToNone = (): readonly string[] => [];

interface SavePanelProps extends UseSavePanelOptions {
  map?: MapLibreMap | null;
  draw: UseSavePanelOptions['draw'] &
    DrawnLine &
    Pick<Drawing, 'area' | 'target' | 'finishedCount' | 'snapping' | 'unresolved'>;
  /** Starts the route from another line instead, offered while nothing is drawn. */
  onStartFrom?: (start: OtherStart) => void;
  /** The line, or its details, which a save is made from. */
  step?: DrawStep;
  /** On a phone the form is a sheet along the map's foot. */
  isPhone?: boolean;
  /** Why a save can't go yet, said under the form; null when it can. */
  saveBlocked?: string | null;
  /** On to the details: Next, and Save as draft when leaving the line. */
  onNext?: () => void;
  /** Back from the details to the line, which is kept. */
  onBack?: () => void;
  /** The directions linked to a box, by its id: how many routes a place an end can be has. */
  linkedTo?: (boxId: string) => readonly string[];
  /** The route is published and has no draft: Published until its line or a field changes. */
  isPublished?: boolean;
  /** The published route came off the map (Unpublish). */
  onUnpublished?: () => void;
  /** The editor's own draft of the route was dropped (Discard draft). */
  onDiscarded?: (said: SaveToast) => void;
}

/**
 * The route's form, up the whole time its line is drawn (the studio's Figma, D1): its points
 * first, filling themselves in as the line reaches places, then its details, which the save reads.
 * One form for both steps, so that nothing picked or typed is lost between them; RouteFormFrame
 * holds it, over the map's side or along a phone's foot.
 *
 * It asks for a route's two ends, not its name: the name is generated from
 * them and cannot be typed over, so a hotspot renamed once fixes every route through it. An ikot
 * has no ends: it is named by its Ikot name (ADR 0005).
 *
 * Its state and its submit are `useSavePanel`; what each step shows is `DrawingStep` and
 * `RouteDetailsStep`.
 */
export function SavePanel({
  step = 'details',
  isPhone = false,
  saveBlocked = null,
  onNext,
  onBack,
  isPublished = false,
  onUnpublished,
  onDiscarded,
  onStartFrom,
  linkedTo = linkedToNone,
  map = null,
  ...options
}: SavePanelProps) {
  const headingId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const { draw, existing, directions = [] } = options;
  const panel = useSavePanel(options);

  const isChanged = useRouteChanged(draw, existing, panel);
  const stored = useStoredDraft({
    kind: 'route',
    subjectId: panel.parent?.id ?? null,
    isChanged,
    publishForm: () => void panel.submit('publish'),
    onApproved: () => options.onPublished?.(existing?.id ?? panel.parent?.id ?? ''),
    onDiscarded,
  });
  // Draft only when one is stored; published and as it was, Published; else nothing saved yet.
  const status = stored.footer.hasDraft
    ? 'draft'
    : isPublished && !isChanged
      ? 'published'
      : 'unsaved';
  const stamps = useLineStamps('route', panel.parent?.id ?? null);
  const unpublishing = useUnpublish({
    kind: 'route',
    subjectId: isPublished ? (existing?.route.id ?? null) : null,
    onUnpublished,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void panel.submit('draft');
  };
  const handleLeave = () => (isChanged ? setIsLeaving(true) : draw.cancel());
  // The details open on what the save says; a phone's are read before it goes.
  const handleSaveInstead = () => {
    setIsLeaving(false);
    onNext?.();
    if (!isPhone) void panel.submit('draft');
  };
  useNextStepFocus(draw.finishedCount, {
    formRef,
    openPickers: panel.isLoop ? [] : openPickersOf(panel.ends),
    isNameMissing: panel.isLoop && panel.signboard.trim() === '',
  });

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-labelledby={headingId}
      data-testid="route-panel"
      className="flex min-h-0 flex-1 flex-col"
    >
      {step === 'drawing' ? (
        <DrawingStep
          headingId={headingId}
          draw={draw}
          panel={panel}
          directions={directions}
          isEdit={!!existing}
          isReturnTrip={!!options.route}
          isPhone={isPhone}
          nextBlocked={whyCannotSave(draw)}
          onStartFrom={onStartFrom}
          onLeave={handleLeave}
          onNext={() => onNext?.()}
        />
      ) : (
        <RouteDetailsStep
          headingId={headingId}
          map={map}
          draw={draw}
          panel={panel}
          existing={existing}
          directions={directions}
          linkedTo={linkedTo}
          isPhone={isPhone}
          status={status}
          isChanged={isChanged}
          stamps={stamps}
          stored={discardingLine(stored, panel, handleLeave)}
          unpublishing={unpublishing}
          saveBlocked={saveBlocked}
          onBack={() => onBack?.()}
        />
      )}

      {unpublishing.confirmDialog}
      {stored.confirmDialog}
      {isLeaving && (
        <LeaveDialog
          words={leaveWords(draw, panel.isStored)}
          onSave={saveBlocked === null ? handleSaveInstead : undefined}
          onKeep={() => setIsLeaving(false)}
          onDiscard={draw.cancel}
        />
      )}
    </form>
  );
}
