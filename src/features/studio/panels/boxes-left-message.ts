import type { BoxesLeftState } from './use-boxes-left';
import type { StudioMessage } from '../common/messages';
import { boxesLeftWords, checkingBoxesWords } from '../data/boxes-left';

/** The boxes left as the studio's message: a problem with Try again; that it is under way; then that it worked. */
export function boxesLeftMessage({
  left,
  isUpdated,
  isRetrying,
  onRetry,
}: Omit<BoxesLeftState, 'saying'>): StudioMessage | null {
  if (isRetrying) return { tone: 'busy', text: checkingBoxesWords(left) };
  const words = boxesLeftWords(left);
  if (words) {
    const action = { label: 'Try again', onAction: onRetry };
    return { tone: 'problem', text: words.title, detail: words.body, action };
  }
  return isUpdated ? { tone: 'done', text: 'Boxes checked' } : null;
}
