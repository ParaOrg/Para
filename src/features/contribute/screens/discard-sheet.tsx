import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { distanceFigure, figureText, rideTimeText } from '../common/format';
import { Sheet } from '../common/sheet';
import type { RecordingFigures } from '../recorder/recording-figures';

interface DiscardSheetProps {
  figures: RecordingFigures;
  /** Keep it, and every other way out but Discard recording. */
  onKeep: () => void;
  onDiscard: () => void;
}

/** Asked before a recording is thrown away (3f, 5449:8815): focus opens on the safe answer. */
export function DiscardSheet({ figures, onKeep, onDiscard }: DiscardSheetProps) {
  const ids = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const time = rideTimeText(figures.elapsedSeconds);
  const distance = figureText(distanceFigure(figures.distanceM));
  return (
    <Sheet
      isQuestion
      labelledBy={`${ids}-title`}
      describedBy={`${ids}-text`}
      onClose={onKeep}
      initialFocusRef={keepRef}
    >
      <div className="flex flex-col gap-1 px-2 pt-1 text-center">
        <h2 id={`${ids}-title`} className="text-xl/7 font-bold">
          Discard this recording?
        </h2>
        <p id={`${ids}-text`} className="text-base-lower/6 text-content-secondary">
          {time} and {distance} will be deleted from this phone. You can’t get it back.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Button ref={keepRef} variant="primary" size="large" label="Keep it" onClick={onKeep} />
        <Button variant="error" size="large" label="Discard recording" onClick={onDiscard} />
      </div>
    </Sheet>
  );
}
