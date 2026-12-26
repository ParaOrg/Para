import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { SearchNotice } from './search-notice';
import { BusyButton } from '../common/busy-button';
import { StudioDialog } from '../common/studio-dialog';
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
 * Asked before a route or place is taken down or put back (Figma 65:2067): what it does, then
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
  const words = WORDS[subject.status];
  return (
    <StudioDialog
      place="confirm"
      testId="confirm-dialog"
      labelledBy={titleId}
      describedBy={detailId}
      onDismiss={isBusy ? undefined : onCancel}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-base/6 font-bold wrap-anywhere">
            {words.act} “{subject.label}”?
          </h2>
          <p id={detailId} className="text-sm/5 text-para-text-secondary">
            {words.detail}
          </p>
        </div>
        {problem && <SearchNotice tone="danger" role="alert" text={problem} />}
        <div className="flex justify-end gap-2 max-sm:*:flex-1">
          <Button variant="secondary" label="Cancel" disabled={isBusy} onClick={onCancel} />
          <BusyButton
            variant={subject.status === 'approved' ? 'error' : 'primary'}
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
