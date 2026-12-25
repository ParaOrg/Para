import { useId, type ReactNode } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { controlPointsOf } from './actions/contribution-start';
import type { ContributionStart } from './actions/contribution-start';
import { RecordingActions } from './actions/recording-actions';
import { UseLineFooter } from './actions/use-line-footer';
import { isCutAtLimit, type WayPoint } from './along-the-way';
import { minutes } from './contribution-format';
import type { ContributorsNotice } from './contributors-notice';
import { CutNotice } from './cut-notice';
import { lineOffer } from './line-offer';
import { RecordingHeading } from './recording-heading';
import { RecordingNumbers } from './recording-numbers';
import { RecordingReading } from './recording-reading';
import { timeByMode } from './recording-stretches';
import { RideRows } from './ride-rows';
import type { OpenedRecordingState } from './use-opened-recording';
import { partOffer } from './use-taken-part';
import { WayList } from './way-list';
import type { Contribution } from '../data/contributions-read';

interface OpenedRecordingProps {
  contribution: Contribution;
  recording: Pick<
    OpenedRecordingState,
    | 'detail'
    | 'isAvailable'
    | 'isReading'
    | 'hasFailed'
    | 'retry'
    | 'stretches'
    | 'way'
    | 'placeOf'
    | 'highlightedPiece'
    | 'highlight'
  >;
  /** The strip, on a screen with no room for it along the map's foot. */
  strip?: ReactNode;
  /** Whether hidden recordings are listed: hiding one then leaves it open. */
  showHidden: boolean;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onStart: (start: ContributionStart) => void;
  /** From a row along the way, where there is no strip to open its card from. */
  onDrawHintuan?: (place: WayPoint) => void;
  onTakePart: () => void;
  onClose: () => void;
  onNotice: (notice: ContributorsNotice) => void;
}

/** One recording opened from the list (6b, 5455:8547): what it holds, and what may be done with it. */
export function OpenedRecording({
  contribution: c,
  recording,
  strip,
  showHidden,
  isStarting,
  onStart,
  onDrawHintuan,
  onTakePart,
  onClose,
  onNotice,
}: OpenedRecordingProps) {
  const headingId = useId();
  const { detail, isAvailable, stretches, way } = recording;
  const isSettled = detail !== null || recording.hasFailed;
  const offer = lineOffer(c, stretches);
  const start = (line: readonly LngLat[]) =>
    onStart({
      kind: 'direction',
      contributionId: c.id,
      points: controlPointsOf(line),
      startName: c.startName,
      endName: c.endName,
    });
  const phone = c.phoneCode === null ? [] : [`Phone ${c.phoneCode}`];
  const foot = [
    ...phone,
    `${c.pointCount.toLocaleString('en-PH')} points`,
    ...(c.lostSeconds > 0 ? [`no signal ${minutes(c.lostSeconds)}`] : []),
  ].join(' · ');

  return (
    <div role="region" aria-labelledby={headingId} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <RecordingHeading
          headingId={headingId}
          contribution={c}
          onBack={onClose}
          menu={
            <RecordingActions
              contribution={c}
              showHidden={showHidden}
              onClose={onClose}
              onNotice={onNotice}
            />
          }
        />
        {isCutAtLimit(c) && <CutNotice />}
        <RecordingNumbers
          contribution={c}
          flagged={detail ? detail.marks.length : null}
          times={detail && timeByMode(detail, stretches)}
        />
        {c.description && <p className="text-sm/5 text-text-primary">“{c.description}”</p>}
        <RecordingReading
          recording={recording}
          withdrawnAt={c.consentWithdrawnAt}
          noLine={offer.kind === 'none' ? offer.why : null}
        />
        {strip}
        <RideRows
          stretches={stretches}
          offer={offer}
          vehicle={c.vehicle}
          isStarting={isStarting}
          onUse={start}
          highlightedPiece={recording.highlightedPiece}
          onHighlight={recording.highlight}
        />
        {way.length > 0 && (
          <WayList
            contribution={c}
            way={way}
            placeOf={recording.placeOf}
            isStarting={isStarting}
            onDrawHintuan={onDrawHintuan}
          />
        )}
        <p className="text-xs/4 text-text-tertiary">{foot}</p>
      </div>
      {isAvailable && isSettled && offer.kind === 'line' && (
        <UseLineFooter
          metres={offer.metres}
          isStarting={isStarting}
          onUse={() => start(offer.line)}
          onTakePart={partOffer(offer) ? onTakePart : undefined}
        />
      )}
    </div>
  );
}
