import { useId } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { lineStart, marksOnRide } from './actions/line-start';
import { RecordingActions } from './actions/recording-actions';
import { UseLineFooter } from './actions/use-line-footer';
import { isCutAtLimit } from './along-the-way';
import { contributionName, minutes } from './contribution-format';
import { CutNotice } from './cut-notice';
import { HiddenNotice } from './hidden-notice';
import { lineOffer } from './line-offer';
import type { OpenedRecordingProps } from './opened-recording-props';
import { PANEL_BODY } from './panel-look';
import { RecordingHeading } from './recording-heading';
import { RecordingNumbers } from './recording-numbers';
import { RecordingReading } from './recording-reading';
import { timeByMode, type Stretch } from './recording-stretches';
import { recordingLine } from './recordings-line';
import { RideRows } from './ride-rows';
import { partOffer } from './use-taken-part';
import { WayList } from './way-list';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';

/** One recording opened from the list (the studio's Figma, J3): what it holds, and what may be done with it. */
export function OpenedRecording({
  contribution: c,
  recording,
  strip,
  isPhone,
  notice,
  litKey,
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
  // Read, or it failed: until then, and once it may not be used, its two buttons are off.
  const isSettled = isAvailable && (detail !== null || recording.hasFailed);
  const offer = lineOffer(c, stretches);
  const hasWalk = stretches.some(({ mode }) => mode === 'walk');
  const line = isSettled && offer.kind === 'line' ? offer : null;
  /** The whole line, or one ride of it: null for a line all ridden, or whose trail was not read. */
  const start = (line: readonly LngLat[], ride: Stretch | null) =>
    onStart(lineStart(c, { line, stretches, marks: marksOnRide(way, ride) }));
  const phone = c.phoneCode === null ? [] : [`Phone ${c.phoneCode}`];
  const foot = [
    ...phone,
    `${c.pointCount.toLocaleString('en-PH')} points`,
    ...(c.lostSeconds > 0 ? [`no signal ${minutes(c.lostSeconds)}`] : []),
  ].join(' · ');

  return (
    <div role="region" aria-labelledby={headingId} className="flex min-h-0 flex-1 flex-col">
      <SheetBar title={contributionName(c)} detail={recordingLine(c)} hasFull />
      <SheetBody>
        <div className={PANEL_BODY}>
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
          {notice}
          {c.hiddenAt !== null && (
            <HiddenNotice
              id={c.id}
              hiddenAt={c.hiddenAt}
              hiddenNote={c.hiddenNote}
              onNotice={onNotice}
            />
          )}
          {isCutAtLimit(c) && <CutNotice />}
          <RecordingNumbers
            contribution={c}
            flagged={detail ? detail.marks.length : null}
            times={detail && timeByMode(detail, stretches)}
            isPhone={isPhone}
          />
          {strip}
          {c.description && (
            <p className="text-sm/5 wrap-break-word text-para-text-primary">“{c.description}”</p>
          )}
          <RecordingReading
            recording={recording}
            withdrawnAt={c.consentWithdrawnAt}
            noLine={offer.kind === 'none' ? offer.why : null}
          />
          <RideRows
            stretches={stretches}
            offer={offer}
            vehicle={c.vehicle}
            isStarting={isStarting}
            onUse={start}
            highlightedPiece={recording.highlightedPiece}
            onHighlight={recording.highlight}
          />
          <WayList
            contribution={c}
            way={way}
            placeOf={recording.placeOf}
            litKey={litKey}
            isStarting={isStarting}
            onDrawHintuan={onDrawHintuan}
          />
          <p className="text-xs/4 font-medium text-para-text-secondary">{foot}</p>
        </div>
        {(line !== null || !isSettled) && (
          <UseLineFooter
            metres={line && line.metres}
            isStarting={isStarting}
            isPhone={isPhone}
            onUse={() => line && start(line.line, hasWalk ? line.ride : null)}
            onTakePart={line && partOffer(line) ? onTakePart : undefined}
          />
        )}
      </SheetBody>
    </div>
  );
}
