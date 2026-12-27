import type { Ref } from 'react';

import { Button } from '@/design-system/primitives/button';

import { ModeSwitch } from './mode-switch';
import { PlayIcon } from './play-icon';
import { FinishIcon, PauseIcon } from './tracking-icons';
import type { Mode } from '../recorder/recording-rules';

export interface RecordingActionsProps {
  mode: Mode;
  /** Paused: Resume and Finish take the places of the mode switch and Pause. */
  isPaused: boolean;
  onModeSwitch: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Ends the recording and opens the Save form. */
  onFinish: () => void;
  pauseRef?: Ref<HTMLButtonElement>;
}

/** The recorder panel's controls: the mode switch and Pause, or Resume and Finish (5469:32423). */
export function RecordingActions({
  mode,
  isPaused,
  onModeSwitch,
  onPause,
  onResume,
  onFinish,
  pauseRef,
}: RecordingActionsProps) {
  if (isPaused) {
    return (
      <div className="flex gap-2 *:flex-1">
        <Button
          // Pause's key: it is the same button to React, so focus stays on it through a pause.
          key="pause-resume"
          variant="primary"
          size="large"
          firstIcon={<PlayIcon />}
          label="Resume"
          onClick={onResume}
        />
        <Button
          key="finish"
          variant="secondary"
          size="large"
          firstIcon={<FinishIcon />}
          label="Finish"
          onClick={onFinish}
        />
      </div>
    );
  }
  return (
    <div className="flex gap-2 *:last:flex-1">
      <ModeSwitch key="mode" mode={mode} onSwitch={onModeSwitch} />
      <Button
        key="pause-resume"
        ref={pauseRef}
        variant="secondary"
        size="large"
        firstIcon={<PauseIcon />}
        label="Pause"
        onClick={onPause}
      />
    </div>
  );
}
