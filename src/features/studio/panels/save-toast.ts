import type { StudioMessage } from '../common/messages';

/** What a save, a publish or a problem says, held by the workshop (useSaveFlow). */
export interface SaveToast {
  kind: 'success' | 'problem';
  text: string;
}

/** It as the studio's message (useMessage): a success goes by itself, a problem stays. */
export function saveMessage(toast: SaveToast | null, onDismiss: () => void): StudioMessage | null {
  if (!toast) return null;
  return { tone: toast.kind === 'problem' ? 'problem' : 'done', text: toast.text, onDismiss };
}
