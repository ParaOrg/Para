import type { BoxesLeftState } from './use-boxes-left';
import type { StudioMessage } from '../common/messages';
import { boxesLeftWords } from '../data/boxes-left';

/** The boxes left as the studio's message: a problem with Try again; then that it worked. */
export function boxesLeftMessage({
  left,
  isUpdated,
  onRetry,
}: Omit<BoxesLeftState, 'saying'>): StudioMessage | null {
  const words = boxesLeftWords(left);
  if (words) {
    const action = { label: 'Try again', onAction: onRetry };
    return { tone: 'problem', text: words.title, detail: words.body, action };
  }
  return isUpdated ? { tone: 'done', text: 'Boxes checked' } : null;
}
