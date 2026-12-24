import { useId } from 'react';

import { CardGrabber } from './card-grabber';
import { FoldedCard } from './folded-card';
import { RecordingActions, type RecordingActionsProps } from './recording-actions';
import { RecordingCard, type RecordingStatus } from './recording-card';
import { useCardFold } from './use-card-fold';
import { RECORDING_CARD_ATTR } from '../common/data-attributes';
import type { RecordingFigures } from '../recorder/recording-figures';

export interface RecordingPanelProps extends RecordingActionsProps {
  figures: RecordingFigures;
  /** The phone's position is not coming in. */
  isLocationLost: boolean;
  /** The card folded away: the map has the screen, and the recording goes on. */
  isFolded: boolean;
  onFoldedChange: (isFolded: boolean) => void;
}

/** The recording card with its controls, or folded away: a pill with the mode and the figures. */
export function RecordingPanel({
  figures,
  isLocationLost,
  isFolded,
  onFoldedChange,
  ...actions
}: RecordingPanelProps) {
  const cardId = useId();
  const { grabberRef, openButtonRef } = useCardFold(isFolded);
  const { mode, isPaused } = actions;
  const runningStatus: RecordingStatus = isLocationLost ? 'no-location' : 'recording';
  const status = isPaused ? 'paused' : runningStatus;
  return (
    <>
      <div
        id={cardId}
        hidden={isFolded}
        // Start's morph follows it, through a fold and a change of state (start-morph.ts).
        {...{ [RECORDING_CARD_ATTR]: isPaused ? 'paused' : mode }}
      >
        <RecordingCard
          figures={figures}
          mode={mode}
          status={status}
          grabber={
            <CardGrabber ref={grabberRef} controls={cardId} onFold={() => onFoldedChange(true)} />
          }
        >
          <RecordingActions {...actions} />
        </RecordingCard>
      </div>
      {isFolded && (
        <FoldedCard
          figures={figures}
          mode={mode}
          status={status}
          controls={cardId}
          onOpen={() => onFoldedChange(false)}
          openButtonRef={openButtonRef}
        />
      )}
    </>
  );
}
