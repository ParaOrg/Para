import { isLineMode, type DirectionRow } from '@/features/routes/model/routes';

import { BabaanGuide } from './babaan-guide';
import { DetailsNotices } from './details-notices';
import type { DrawnLine } from './drawn-line-sections';
import { EditRouteSignboards } from './edit-route-signboards';
import { EndChooser } from './end-chooser';
import { EndsSection } from './ends-section';
import { FormFacts } from './form-facts';
import { FormHeader } from './form-header';
import { FormMessages } from './form-messages';
import { LineDetail, type LineStatus } from './line-detail';
import { RouteDetailsFoot } from './route-details-foot';
import { RouteFields } from './route-fields';
import { RouteStatusPill } from './route-status-pill';
import { SaveTimeline } from './save-timeline';
import { StreetLine } from './street-line';
import { useEndChoice } from './use-end-choice';
import type { useLineStamps } from './use-line-stamps';
import type { useSavePanel, UseSavePanelOptions } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';
import type { useUnpublish } from './use-unpublish';
import { directionTitle } from '../common/direction-title';
import { kmWords } from '../common/direction-words';

interface RouteDetailsStepProps {
  /** The heading's id: the form is named by it. */
  headingId: string;
  draw: UseSavePanelOptions['draw'] & DrawnLine;
  panel: ReturnType<typeof useSavePanel>;
  existing: DirectionRow | null;
  directions: DirectionRow[];
  /** The directions linked to a box, by its id. */
  linkedTo: (boxId: string) => readonly string[];
  /** The form is a phone's sheet; else it stands over the map's side. */
  isPhone: boolean;
  status: LineStatus;
  /** The line or a field is not as it is stored. */
  isChanged: boolean;
  stamps: ReturnType<typeof useLineStamps>;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishing: ReturnType<typeof useUnpublish>;
  saveBlocked: string | null;
  /** Back to the line, which is kept. */
  onBack: () => void;
}

/**
 * The second step of a route's form (the studio's Figma, E1): its two ends and its facts, what the
 * line passes and what to look at before it goes, over the saves, which stay in sight. Choosing an
 * end takes its place, and comes back to it.
 */
export function RouteDetailsStep({
  headingId,
  draw,
  panel,
  existing,
  directions,
  linkedTo,
  isPhone,
  status,
  isChanged,
  stamps,
  stored,
  unpublishing,
  saveBlocked,
  onBack,
}: RouteDetailsStepProps) {
  const { ends, facts, isLoop, routeLocked, refusal } = panel;
  const { choosing, choose, stopChoosing } = useEndChoice(ends);
  if (choosing && !isLoop) {
    return (
      <EndChooser
        headingId={headingId}
        kind={choosing}
        ends={ends}
        directions={directions}
        linkedTo={linkedTo}
        isPhone={isPhone}
        onDone={stopChoosing}
      />
    );
  }

  const points = draw.controlPoints.length;
  const counted = `${points} ${points === 1 ? 'point' : 'points'}`;
  const pill = <RouteStatusPill status={status} publishedWord="Published" />;
  // Approve would only be refused again. With something changed, a save is a way on too.
  const isConflict = !!stored.keeping.onKeep && !!stored.footer.onDiscard && !isChanged;
  return (
    <>
      <FormHeader
        id={headingId}
        title={existing ? directionTitle(existing) : 'Route details'}
        backLabel="Back to the line"
        onBack={onBack}
        isDisabled={panel.busy !== null}
        isPhone={isPhone}
        pill={pill}
      />
      <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 pt-3 pb-1 *:shrink-0 lg:px-5 lg:pt-4">
        {!isPhone && <FormFacts pill={pill}>{`${counted} · ${kmWords(draw.metres)}`}</FormFacts>}
        <FormMessages
          failure={panel.error}
          onTryAgain={panel.tryAgain}
          stored={stored}
          unpublishError={unpublishing.error}
          onKeep={isConflict ? undefined : stored.keeping.onKeep}
        />
        <RouteFields
          panel={panel}
          isModeLocked={routeLocked || isLineMode(existing?.route.mode)} // a saved line stays one
          isEdit={!!existing}
          ends={
            <EndsSection ends={ends} refusal={refusal} isLocked={routeLocked} onChoose={choose} />
          }
        />
        <DetailsNotices segments={draw.segments} panel={panel} />
        {(isLoop || (ends.head && ends.tail)) && (
          <SaveTimeline
            isLoop={isLoop}
            loopPlacesCount={facts.loopPlacesCount}
            preview={facts.preview}
          />
        )}
        <StreetLine segments={draw.segments} />
        {!isPhone && existing && <EditRouteSignboards direction={existing} />}
        {/* A new route only: elsewhere an end changed is the route's, for both its directions, and a
            new place's box would stand at the line's start on the way back. */}
        {!isLoop && !panel.parent && <BabaanGuide />}
        {existing && (
          <LineDetail points={points} metres={draw.metres} status={status} {...stamps} />
        )}
      </div>

      <RouteDetailsFoot
        isConflict={isConflict}
        panel={panel}
        routeName={existing?.route.name ?? 'this route'}
        status={status}
        stored={stored}
        unpublishing={unpublishing}
        saveBlocked={saveBlocked}
        onBack={onBack}
      />
    </>
  );
}
