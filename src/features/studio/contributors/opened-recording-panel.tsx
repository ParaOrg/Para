import type { ComponentProps } from 'react';

import type { ContributionStart } from './actions/contribution-start';
import { useAvailableStart } from './actions/use-available-start';
import { OpenedRecording } from './opened-recording';

interface OpenedRecordingPanelProps extends Omit<
  ComponentProps<typeof OpenedRecording>,
  'isStarting' | 'onStart'
> {
  onStart: (start: ContributionStart) => void;
}

/**
 * One recording opened, with its own check that it may still be drawn from. Keyed by the recording:
 * closing it, or opening another, drops a drawing that check has not begun yet.
 */
export function OpenedRecordingPanel({ onStart, onNotice, ...opened }: OpenedRecordingPanelProps) {
  const { startFrom, isStarting } = useAvailableStart({
    onStart,
    onRefused: (text) => onNotice({ kind: 'problem', text }),
  });
  return (
    <OpenedRecording {...opened} isStarting={isStarting} onStart={startFrom} onNotice={onNotice} />
  );
}
