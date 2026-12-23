import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { InformationIcon } from '@/shared/ui/route-icons';
import type { StandingToast } from '@/shared/ui/standing-toasts';

import type { BoxesLeftState } from './use-boxes-left';
import { boxesLeftWords } from '../data/boxes-left';

/** The boxes left as the map's toasts say them: a problem with Try again; then that it worked. */
export function boxesLeftToasts({
  left,
  saying,
  isUpdated,
  onRetry,
}: BoxesLeftState): StandingToast[] {
  const words = boxesLeftWords(left);
  if (words) {
    const action = { label: 'Try again', onAction: onRetry };
    const icon = <AlertCircleIcon />;
    return [{ id: 'boxes-left', saying, content: { kind: 'problem', icon, ...words, action } }];
  }
  if (!isUpdated) return [];
  const icon = <InformationIcon />;
  return [{ id: 'boxes-updated', saying, content: { kind: 'info', icon, title: 'Boxes checked' } }];
}
