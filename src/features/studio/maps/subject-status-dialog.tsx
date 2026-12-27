import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { SearchNotice } from './search-notice';
import { BusyButton } from '../common/busy-button';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';
import type { PublicationSubject } from '../data/publication';

const WORDS = {
  approved: {
    act: 'Take down',
    acting: 'Taking down…',
    detail:
      'Its data is kept, and it leaves the public map at the next publish. You can put it back.',
  },
  taken_down: {
    act: 'Put back',
    acting: 'Putting back…',
    detail: 'It returns to the public map at the next publish, if no route or terminal conflicts.',
  },
} satisfies Record<PublicationSubject['status'], { act: string; acting: string; detail: string }>;

interface SubjectStatusDialogProps {
  /** The route or place asked about, as it stood when it was. */
  subject: PublicationSubject;
  /** The answer is on its way to the database: nothing can be pressed, nor the question left. */
  isBusy: boolean;
  /** Why it was not done; it can be tried again. */
  problem: string | null;
  onAnswer: () => void;
  onCancel: () => void;
}

/**
 * Asked before a route or place is taken down or put back (the studio's Figma, E6): what it does, then
 * Cancel, which takes the focus, and the act. It stays until the database has answered, and says
 * there what went wrong.
 */
export function SubjectStatusDialog({
  subject,
  isBusy,
  problem,
  onAnswer,
  onCancel,
}: SubjectStatusDialogProps) {
  const titleId = useId();
  const detailId = useId();
  const isPhone = useIsPhoneScreen();
  const words = WORDS[subject.status];
  return (
    <StudioDialog
      place="question"
      testId="confirm-dialog"
      labelledBy={titleId}
      describedBy={detailId}
      onDismiss={isBusy ? undefined : onCancel}
    >
      <div className="flex flex-col gap-5">
        <DialogTitle
          id={titleId}
          title={`${words.act} “${subject.label}”?`}
          detail={words.detail}
          detailId={detailId}
        />
        {problem && <SearchNotice tone="danger" role="alert" text={problem} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant={isPhone ? 'secondary' : 'plain'}
            label="Cancel"
            disabled={isBusy}
            onClick={onCancel}
          />
          <BusyButton
            variant="primary"
            label={isBusy ? words.acting : words.act}
            isBusy={isBusy}
            disabled={isBusy}
            onClick={onAnswer}
          />
        </div>
      </div>
    </StudioDialog>
  );
}
