import type { ConfirmQuestion } from './confirm-dialog';

/** What the sidebar and a locked card ask before they act on a stored draft. */

export const DISCARD_QUESTION: ConfirmQuestion = {
  title: 'Discard this draft?',
  detail: 'What is published stays as it is.',
  confirmLabel: 'Discard draft',
  isDestructive: true,
};

export const DISCARD_OTHERS_QUESTION: ConfirmQuestion = {
  title: "Discard another editor's draft?",
  detail: 'It has not been changed for a while. What is published stays as it is.',
  confirmLabel: 'Discard draft',
  isDestructive: true,
};

export const KEEP_QUESTION: ConfirmQuestion = {
  title: 'Keep your draft as it is?',
  detail: 'Approving it then replaces the changes another editor published since.',
  confirmLabel: 'Keep my draft',
};
