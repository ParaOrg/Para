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
 * Asked before a drawing is left with something to lose (Figma 5448:7252): save it as a draft,
 * keep drawing, or discard it. Escape keeps drawing, the answer that loses nothing.
 */
export function LeaveDialog({ words, onSave, onKeep, onDiscard }: LeaveDialogProps) {
  return (
    <AskDialog title={words.title} detail={words.detail} testId="leave-dialog" onEscape={onKeep}>
      {onSave && <Button variant="primary" label="Save as draft" onClick={onSave} />}
      <Button variant="secondary" label="Keep drawing" onClick={onKeep} />
      <Button variant="plain" tone="error" label="Discard" onClick={onDiscard} />
    </AskDialog>
  );
}
