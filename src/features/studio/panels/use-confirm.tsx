import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import { ConfirmDialog, type ConfirmQuestion } from './confirm-dialog';

interface UseConfirm {
  /** Asks, and answers true for yes. No while another question of its own is still open. */
  confirm: (question: ConfirmQuestion) => Promise<boolean>;
  /** The question while it is open: the component that asks draws it. */
  confirmDialog: ReactNode;
}

interface OpenQuestion {
  question: ConfirmQuestion;
  answer: (isYes: boolean) => void;
}

/**
 * A yes or no asked in the middle of a step, awaited as `window.confirm` was. The dialog is closed
 * and the focus back where it was by the time the answer is heard, so what the step then disables
 * or closes finds the page as it was before the question.
 */
export function useConfirm(): UseConfirm {
  const [open, setOpen] = useState<OpenQuestion | null>(null);
  // Asked at the call itself: two presses may both reach here before the first draws its dialog.
  const isOpenRef = useRef(false);

  const confirm = (question: ConfirmQuestion): Promise<boolean> => {
    if (isOpenRef.current) return Promise.resolve(false);
    isOpenRef.current = true;
    return new Promise((resolve) => setOpen({ question, answer: resolve }));
  };
  const handleAnswer = (isYes: boolean) => {
    isOpenRef.current = false;
    flushSync(() => setOpen(null));
    open?.answer(isYes);
  };

  return {
    confirm,
    confirmDialog: open && <ConfirmDialog question={open.question} onAnswer={handleAnswer} />,
  };
}
