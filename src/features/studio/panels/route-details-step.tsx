import { memo, use } from 'react';

import { LOOP_CLOSED_M, isLineMode, type DirectionRow } from '@/features/routes/model/routes';

import { BabaanGuide } from './babaan-guide';
import { DetailsNotices } from './details-notices';
import { DraftAlert } from './draft-alert';
import { DrawingOriginContext } from './drawing-origin';
import type { DrawnLine } from './drawn-line-sections';
import { EditRouteSignboards } from './edit-route-signboards';
import { EndsSection } from './ends-section';
import { LineDetail, type LineStatus } from './line-detail';
import { LineNotice } from './line-notice';
import { RouteFields } from './route-fields';
import { RouteInfoHeading } from './route-info-heading';
import { SaveError } from './save-error';
import { SaveFooter } from './save-footer';
import { SaveTimeline } from './save-timeline';
import { BESIDE_BODY } from './sheet';
import type { useLineStamps } from './use-line-stamps';
import type { useSavePanel, UseSavePanelOptions } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';
import type { useUnpublish } from './use-unpublish';

// Reads none of the line, and each point added or undone re-renders the panel.
const MemoizedRouteInfoHeading = memo(RouteInfoHeading);

interface RouteDetailsStepProps {
  /** The heading's id: the form is named by it. */
  headingId: string;
  draw: UseSavePanelOptions['draw'] & DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  existing: DirectionRow | null;
  directions: DirectionRow[];
  isReturnTrip: boolean;
  /** The form covers a phone's whole screen; else it stands over the map's side. */
  isPhone: boolean;
  status: LineStatus;
  stamps: ReturnType<typeof useLineStamps>;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishing: ReturnType<typeof useUnpublish>;
  saveBlocked: string | null;
  /** Back to the line, which is kept. */
  onBack?: () => void;
  onExit: () => void;
}

/**
 * The second step of a route's form: its two ends and its facts, what the line passes and what to
 * look at before it goes, and the saves.
 */
export function RouteDetailsStep({
  headingId,
  draw,
  panel,
  existing,
  directions,
  isReturnTrip,
  isPhone,
  status,
  stamps,
  stored,
  unpublishing,
  saveBlocked,
  onBack,
  onExit,
}: RouteDetailsStepProps) {
  const { ends, facts, isLoop, routeLocked } = panel;
  const modeLocked = routeLocked || isLineMode(existing?.route.mode); // a saved line stays one
  const { head, tail } = ends;
  const origin = use(DrawingOriginContext);
  return (
    <>
      <div className={isPhone ? 'flex flex-col gap-5' : `${BESIDE_BODY} *:shrink-0`}>
        <MemoizedRouteInfoHeading
          id={headingId}
          status={status}
          isEdit={!!existing}
          isReturnTrip={isReturnTrip}
          isLoop={isLoop}
          isRouteLocked={routeLocked}
          onBack={isPhone ? undefined : onBack}
        />
        {!isLoop && (
          <EndsSection
            draw={draw}
            panel={panel}
            directions={directions}
            onShowMap={isPhone ? onBack : undefined}
          />
        )}
        <RouteFields panel={panel} isModeLocked={modeLocked} />
        {origin?.section}
        {/* A new route only: elsewhere an end changed is the route's, for both its directions, and a
            new place's box would stand at the line's start on the way back. */}
        {!isLoop && !panel.parent && <BabaanGuide />}

        {/* Add signboard, beside the map on an existing direction: a placeholder until it is drawn. */}
        {!isPhone && existing && <EditRouteSignboards direction={existing} />}

        {(isLoop || (head && tail)) && (
          <SaveTimeline
            isLoop={isLoop}
            loopPlacesCount={facts.loopPlacesCount}
            preview={facts.preview}
          />
        )}

        <LineDetail
          points={draw.controlPoints.length}
          metres={draw.metres}
          status={status}
          {...stamps}
        />

        <DetailsNotices segments={draw.segments} panel={panel} />
        {isLoop && facts.loopGapM > LOOP_CLOSED_M && (
          <LineNotice
            kind="warning"
            text={`An ikot ends where it began. This line ends ${Math.round(facts.loopGapM)} m from its start.`}
            action={onBack && { label: 'Go back and close it', onClick: onBack }}
            testId="ikot-open"
          />
        )}

        {panel.error && <SaveError message={panel.error} hasDraft={stored.footer.hasDraft} />}
        <DraftAlert error={unpublishing.error ?? stored.error} {...stored.keeping} />

        {saveBlocked && <p className="text-sm text-content-quaternary">{saveBlocked}</p>}
      </div>

      <SaveFooter
        busyIntent={panel.busy}
        status={status}
        isUnpublishing={unpublishing.isBusy}
        onUnpublish={() => void unpublishing.unpublish(existing?.route.name ?? 'this route')}
        saveBlocked={saveBlocked}
        onExit={onExit}
        onCancel={isPhone ? onBack : undefined}
        {...stored.footer}
      />
    </>
  );
}
