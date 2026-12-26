import { EyeOpenIcon } from '@/design-system/primitives/field-icons';
import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { RouteStatus } from './route-line-facts';
import { EditIcon } from './route-line-icons';
import { statusClasses } from '../common/status-look';

const LOOK = {
  published: { word: 'Public', tone: 'success', icon: <EyeOpenIcon /> },
  draft: { word: 'Draft', tone: 'warning', icon: <EditIcon /> },
  unsaved: { word: 'Not saved', tone: 'neutral', icon: <InformationIcon /> },
} as const;

interface RouteStatusPillProps {
  status: RouteStatus | 'unsaved';
}

/** Whether what is open is on the public map, has a draft, or is not saved yet; nothing until that is known. */
export function RouteStatusPill({ status }: RouteStatusPillProps) {
  if (status === 'unknown') return null;
  const { word, tone, icon } = LOOK[status];
  return (
    <span
      data-testid="route-status"
      className={cn('flex shrink-0 items-center gap-1 pl-1.5', statusClasses(tone))}
    >
      <span aria-hidden className="size-3.5 *:size-full">
        {icon}
      </span>
      {word}
    </span>
  );
}
