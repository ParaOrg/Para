import { useState } from 'react';

import { BlockQuestion } from './block-question';
import { DeleteQuestion } from './delete-question';
import { HideQuestion } from './hide-question';
import { RecordingMenu, type RecordingMenuAction } from './recording-menu';
import { NoAnswerError } from '../../data/answer-limit';
import type { Contribution } from '../../data/contributions-read';
import { useHideContributionMutation } from '../../data/use-contribution-changes';
import { useBlockContributorMutation, useContributorQuery } from '../../data/use-contributor-query';
import type { ContributorsNotice } from '../contributors-notice';

interface RecordingActionsProps {
  contribution: Contribution;
  /** Whether hidden recordings are listed: hiding one then leaves it open. */
  showHidden: boolean;
  onClose: () => void;
  onNotice: (notice: ContributorsNotice) => void;
}

/** What may be done to the opened recording and its phone: the menu, and the one question it asks. */
export function RecordingActions({
  contribution: { id, contributorId, phoneCode, hiddenAt },
  showHidden,
  onClose,
  onNotice,
}: RecordingActionsProps) {
  const [question, setQuestion] = useState<'hide' | 'block' | 'delete' | null>(null);
  const phone = useContributorQuery(contributorId);
  const hiding = useHideContributionMutation();
  const blocking = useBlockContributorMutation(contributorId ?? '');
  const closeQuestion = () => setQuestion(null);
  const say = (text: string) => onNotice({ kind: 'done', text });
  const handleError = (error: Error) => onNotice({ kind: 'problem', text: error.message });

  // It may have been done all the same: the list read again then closes the recording, and the
  // question with it, so what the question says of it is said here too.
  const handleQuestionFailed = (error: unknown) => {
    if (error instanceof NoAnswerError) handleError(error);
  };

  // Awaited, not given callbacks: closing the recording first must not lose how it ended.
  const handleChoose = (action: RecordingMenuAction) => {
    if (action === 'show')
      hiding
        .mutateAsync({ id, isHiding: false, note: '' })
        .then(() => say('Recording shown again.'), handleError);
    else if (action === 'unblock')
      blocking
        .mutateAsync({ isBlocking: false, note: '' })
        .then(() => say(`Phone ${phoneCode ?? ''} unblocked.`), handleError);
    else if (action === 'retry') void phone.refetch();
    else setQuestion(action);
  };

  return (
    <>
      <RecordingMenu
        isHidden={hiddenAt !== null}
        phone={
          contributorId === null || phoneCode === null
            ? null
            : {
                code: phoneCode,
                read: { info: phone.data, isFetching: phone.isFetching, hasFailed: phone.isError },
              }
        }
        onChoose={handleChoose}
      />
      {question === 'hide' && (
        <HideQuestion
          contributionId={id}
          onCancel={closeQuestion}
          onHidden={() => {
            closeQuestion();
            say('Recording hidden. Turn on Hidden to see it again.');
            // Out of the list it was opened from, so it closes too.
            if (!showHidden) onClose();
          }}
          onFailed={handleQuestionFailed}
        />
      )}
      {question === 'block' && contributorId !== null && phoneCode !== null && (
        <BlockQuestion
          contributorId={contributorId}
          phoneCode={phoneCode}
          sent={phone.data?.uploadCount ?? 0}
          onCancel={closeQuestion}
          onBlocked={() => {
            closeQuestion();
            say(`Phone ${phoneCode} blocked. Its next recordings are refused.`);
          }}
        />
      )}
      {question === 'delete' && (
        <DeleteQuestion
          contributionId={id}
          onCancel={closeQuestion}
          onDeleted={() => {
            closeQuestion();
            onClose();
            say('Recording deleted from Para.');
          }}
          onFailed={handleQuestionFailed}
        />
      )}
    </>
  );
}
