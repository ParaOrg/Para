import { Button } from '@/design-system/primitives/button';

import { manilaTime } from './contribution-format';
import type { OpenedRecordingState } from './use-opened-recording';
import { UPLOAD_UNAVAILABLE } from '../data/upload-available';

const NOTE = 'text-sm/5 text-text-secondary';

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
      <p role="status" className={NOTE}>
        {withdrawnAt !== null && `Consent withdrawn ${manilaTime(withdrawnAt)}. `}
        {UPLOAD_UNAVAILABLE}
      </p>
    );
  }
  return (
    <>
      {isReading && (
        <p role="status" className={NOTE}>
          Reading its line…
        </p>
      )}
      {hasFailed && !detail && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className={NOTE}>
            Its line could not be read whole, so its rides, stops and hintos are not shown.
          </p>
          <Button variant="secondary" size="small" label="Try again" onClick={retry} />
        </div>
      )}
      {(detail !== null || hasFailed) && noLine !== null && <p className={NOTE}>{noLine}</p>}
    </>
  );
}
