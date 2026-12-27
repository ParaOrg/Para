import type { ReactNode } from 'react';

import { EyeClosedIcon } from '@/design-system/primitives/field-icons';
import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { STATE_LOOK, type RecordingState } from './recording-state';
import { statusClasses } from '../common/status-look';
import { StudioIcon } from '../common/studio-icon';

const SIGN: Record<RecordingState, ReactNode> = {
  waiting: <StudioIcon sign="clock" />,
  used: <StudioIcon sign="tick" />,
  withdrawn: <InformationIcon />,
  refused: <InformationIcon />,
  hidden: <EyeClosedIcon />,
};

interface RecordingStatePillProps {
  state: RecordingState;
}

/** What a recording's state is, in a word (the studio's Figma, J1). */
export function RecordingStatePill({ state }: RecordingStatePillProps) {
  const { words, tone } = STATE_LOOK[state];
  return (
    <span className={cn('flex shrink-0 items-center gap-1', statusClasses(tone))}>
      <span aria-hidden className="size-3.5 shrink-0 *:size-full">
        {SIGN[state]}
      </span>
      {words}
    </span>
  );
}
