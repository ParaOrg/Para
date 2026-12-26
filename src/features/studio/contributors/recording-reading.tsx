import { manilaTime } from './contribution-format';
import type { OpenedRecordingState } from './use-opened-recording';
import { BusySpinner } from '../common/busy-spinner';
import { PanelNote } from '../common/panel-note';
import { UPLOAD_UNAVAILABLE } from '../data/upload-available';

interface RecordingReadingProps {
  recording: Pick<
    OpenedRecordingState,
    'detail' | 'isAvailable' | 'isReading' | 'hasFailed' | 'retry'
  >;
  /** When its contributor withdrew their consent, if they did. */
  withdrawnAt: number | null;
  /** Why it has no line to use, once that is known; null when it has one. */
  noLine: string | null;
}

/** Why a recording's rides and stops are not shown, or not yet; nothing once they are. */
export function RecordingReading({ recording, withdrawnAt, noLine }: RecordingReadingProps) {
  const { detail, isAvailable, isReading, hasFailed, retry } = recording;
  if (!isAvailable) {
    return (
      <PanelNote tone="locked">
        {withdrawnAt !== null && `Consent withdrawn ${manilaTime(withdrawnAt)}. `}
        {UPLOAD_UNAVAILABLE}
      </PanelNote>
    );
  }
  return (
    <>
      {isReading && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm/5 text-para-text-secondary *:first:size-4"
        >
          <span aria-hidden className="*:size-full">
            <BusySpinner />
          </span>
          Reading its line…
        </p>
      )}
      {hasFailed && !detail && (
        <PanelNote tone="problem" action={{ label: 'Try again', onPress: retry }}>
          Its line could not be read whole, so its rides, stops and hintos are not shown.
        </PanelNote>
      )}
      {(detail !== null || hasFailed) && noLine !== null && (
        <PanelNote tone="info">{noLine}</PanelNote>
      )}
    </>
  );
}
