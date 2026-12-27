import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import type { LeaveWords } from './leave-words';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface LeaveDialogProps {
  words: LeaveWords;
  /** Save as draft: absent while the drawing can't be saved yet, and then it is not offered. */
  onSave?: () => void;
  onKeep: () => void;
  onDiscard: () => void;
}

/**
 * Asked before a drawing is left with something to lose (the studio's Figma, E5): save it as a draft,
 * keep drawing, or discard it. Escape, or a press outside, keeps drawing, the answer that loses
 * nothing. A phone has them one under the other, the safe ones first.
 */
export function LeaveDialog({ words, onSave, onKeep, onDiscard }: LeaveDialogProps) {
  const isPhone = useIsPhoneScreen();
  const titleId = useId();
  const detailId = useId();
  const saveRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // Keyed, for a phone has them in another order: without it, one pressed as the window changes
  // width would do what another does.
  const save = onSave && (
    <Button key="save" ref={saveRef} variant="primary" label="Save as draft" onClick={onSave} />
  );
  const keep = (
    <Button
      key="keep"
      ref={keepRef}
      variant={isPhone ? 'secondary' : 'plain'}
      label="Keep drawing"
      onClick={onKeep}
    />
  );
  const discard = (
    <Button
      key="discard"
      variant={isPhone ? 'plain' : 'secondary'}
      label="Discard"
      onClick={onDiscard}
    />
  );
  return (
    <StudioDialog
      labelledBy={titleId}
      describedBy={detailId}
      onDismiss={onKeep}
      place="question"
      startsAtRef={onSave ? saveRef : keepRef}
      testId="leave-dialog"
    >
      <div className="flex flex-col gap-5">
        <DialogTitle id={titleId} title={words.title} detail={words.detail} detailId={detailId} />
        {isPhone ? (
          <div className="flex flex-col gap-2">
            {save}
            {keep}
            {discard}
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            {keep}
            {discard}
            {save}
          </div>
        )}
      </div>
    </StudioDialog>
  );
}
