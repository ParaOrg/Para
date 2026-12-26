import { Button } from '@/design-system/primitives/button';

import { AskDialog } from './ask-dialog';
import type { LeaveWords } from './leave-words';

interface LeaveDialogProps {
  words: LeaveWords;
  /** Save as draft: absent while the drawing can't be saved yet, and then it is not offered. */
  onSave?: () => void;
  onKeep: () => void;
  onDiscard: () => void;
}

/**
 * Asked before a drawing is left with something to lose (the studio's Figma, D12): save it as a draft,
 * keep drawing, or discard it. Escape keeps drawing, the answer that loses nothing.
 */
export function LeaveDialog({ words, onSave, onKeep, onDiscard }: LeaveDialogProps) {
  return (
    <AskDialog title={words.title} detail={words.detail} testId="leave-dialog" onEscape={onKeep}>
      <div className="flex flex-wrap justify-end gap-2">
        {onSave && (
          // A phone has no room for three in a row: this one takes a row of its own.
          <div className="flex w-full flex-col sm:w-auto">
            <Button variant="secondary" label="Save as draft" onClick={onSave} />
          </div>
        )}
        <Button variant="plain" label="Keep drawing" onClick={onKeep} />
        <Button variant="error" label="Discard" onClick={onDiscard} />
      </div>
    </AskDialog>
  );
}
