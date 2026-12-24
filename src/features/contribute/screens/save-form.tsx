import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/design-system/primitives/button';
import type { Fix } from '@/features/routes/model/ride-recording';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

import { RoomProblem } from './room-problem';
import { SaveRows } from './save-rows';
import { SaveSheets, type SaveSheet } from './save-sheets';
import { SaveSummary } from './save-summary';
import { useSaveCountdown } from './use-save-countdown';
import { useSaveDetails } from './use-save-details';
import type { RecordingFigures } from '../recorder/recording-figures';
import type { RecordingDetails } from '../recorder/recording-state';
import type { RideLimitStage } from '../recorder/ride-limit';
import type { StopNotesData } from '../stop-notes/stop-notes-view';
import type { Recording } from '../storage/recording-schema';

interface SaveFormProps {
  /** The recording as it stopped. */
  recording: Recording;
  /** Its fixes that count. */
  fixes: readonly Fix[];
  figures: RecordingFigures;
  /** Its flagged stops, and its trail: notes are written there, and stops deleted. */
  stopNotes: StopNotesData;
  /** Past the longest a ride may be it cannot go on; the form says so when that is what ended it. */
  limitStage: RideLimitStage;
  /** Resume: back to recording, for a stop that was a mistake. */
  onKeepRecording: () => void;
  /** Save recording, and the form's ten minutes running out: saves with what was said. */
  onSave: (details: RecordingDetails) => void;
  /** Discard's question answered: the recording is thrown away. */
  onDiscard: () => void;
}

/**
 * Save recording (3a, 5449:7739): the ride as it was recorded, then a row for each thing that may
 * be said of it, each opening a sheet over the form. Nothing is asked for, so a save is one tap.
 *
 * Left alone for ten minutes it saves with what was said, so a phone put away after a ride does
 * not keep a recording open; never while something is open over it.
 */
export function SaveForm({
  recording,
  fixes,
  figures,
  stopNotes,
  limitStage,
  onKeepRecording,
  onSave,
  onDiscard,
}: SaveFormProps) {
  const ids = useId();
  const headingRef = useFocusHeading();
  const openerRef = useRef<HTMLElement | null>(null);
  const [openSheet, setOpenSheet] = useState<SaveSheet | null>(null);
  const { trail } = stopNotes;
  const saveDetails = useSaveDetails(
    trail?.startAt ?? null,
    trail?.endAt ?? null,
    openSheet === 'names',
  );
  const save = () => onSave(saveDetails.details);
  const touch = useSaveCountdown(save, openSheet !== null);
  const failedFixWrites = recording.failedFixWrites ?? 0;
  const canResume = limitStage !== 'over' && limitStage !== 'ended';

  // Focus back on what opened it, by hand: the form went inert as the sheet opened, so its button
  // had already lost focus and the sheet has nothing to give back. The last stop deleted, the
  // stops' row is no button any more: focus goes to the heading.
  const handleClose = () => {
    flushSync(() => setOpenSheet(null));
    touch();
    const opener = openerRef.current;
    (opener?.isConnected ? opener : headingRef.current)?.focus();
  };

  return (
    <>
      <section
        aria-labelledby={`${ids}-heading`}
        inert={openSheet !== null}
        onPointerDownCapture={touch}
        onKeyDownCapture={touch}
        // The button pressed, not the one with focus: Safari gives a tapped button none.
        onClickCapture={({ target }) => {
          openerRef.current = target instanceof Element ? target.closest('button') : null;
        }}
        className="absolute inset-0 z-20 flex flex-col bg-surface font-sn-pro text-content-primary"
      >
        <header className="shrink-0 px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-3">
          <h1
            id={`${ids}-heading`}
            ref={headingRef}
            tabIndex={-1}
            className="text-3xl/9 font-bold focus:outline-none"
          >
            Save recording
          </h1>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-4 *:shrink-0">
          {failedFixWrites > 0 && <RoomProblem id={`${ids}-room`} />}
          <SaveSummary
            recording={recording}
            fixes={fixes}
            figures={figures}
            trail={trail}
            isEndedByLimit={limitStage === 'ended'}
          />
          <SaveRows
            saveDetails={saveDetails}
            stopCount={stopNotes.marks.length}
            onOpen={setOpenSheet}
          />
        </div>
        <div className="flex shrink-0 flex-col gap-1 bg-surface px-4 pt-3 pb-[max(2.125rem,env(safe-area-inset-bottom))]">
          <Button variant="primary" size="large" label="Save recording" onClick={save} />
          <div className="flex gap-2 *:flex-1">
            {canResume && (
              <Button variant="plain" size="small" label="Resume" onClick={onKeepRecording} />
            )}
            <Button
              variant="plain"
              size="small"
              tone="error"
              label="Discard"
              onClick={() => setOpenSheet('discard')}
            />
          </div>
        </div>
      </section>
      {openSheet && (
        <SaveSheets
          open={openSheet}
          saveDetails={saveDetails}
          stopNotes={stopNotes}
          figures={figures}
          onClose={handleClose}
          onDiscard={onDiscard}
        />
      )}
    </>
  );
}
