import { useId, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import type { DrawnFromRecording } from './contribution-start';
import { cameAlong, inWords, marksInWords } from './from-recording-words';
import { StudioIcon } from '../../common/studio-icon';

interface FromRecordingProps {
  source: DrawnFromRecording;
  onForget: () => void;
}

/**
 * In the form of a route drawn from a recording (the studio's Figma, J10): the names its phone gave
 * the two ends, as hints for choosing them, what came along with the line and what did not.
 */
export function FromRecording({
  source: { names, ride, marks, leftBehind },
  onForget,
}: FromRecordingProps) {
  const headingId = useId();
  const looked = marksInWords(marks);
  return (
    <section aria-labelledby={headingId} className="flex shrink-0 flex-col gap-3 text-sm/5">
      <h3 id={headingId} className="font-semibold text-para-text-primary">
        From the recording
      </h3>
      {names && (
        <p className="text-para-text-primary">
          Start: {names.start || 'not given'}
          <br />
          End: {names.end || 'not given'}
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        <Line isKept>{cameAlong(names, ride)}</Line>
        {looked && <Line isKept>{looked}, to look at only</Line>}
        {leftBehind.length > 0 && <Line>Left behind: {inWords(leftBehind)}</Line>}
      </ul>
      <div>
        <Button variant="secondary" size="small" label="Not from a recording" onClick={onForget} />
      </div>
    </section>
  );
}

function Line({ isKept = false, children }: { isKept?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <span
        aria-hidden
        className={`size-4.5 shrink-0 *:size-full ${isKept ? 'text-para-icon-success' : 'text-para-icon-secondary'}`}
      >
        <StudioIcon sign={isKept ? 'tick' : 'dash'} />
      </span>
      <span className={isKept ? 'text-para-text-primary' : 'text-para-text-secondary'}>
        {children}
      </span>
    </li>
  );
}
