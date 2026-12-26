import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { refusalNext, refusalWords, type Refusal } from './entry-point-words';
import { noticeClasses } from '../panels/status-look';

interface EntryPointRefusalProps {
  refusal: Refusal;
  /** Over the map on a phone, where a button and not Esc cancels. */
  isOnMap?: boolean;
}

/** A spot too far from the station, not taken, and what to do now (Figma 5417:3889, 3c). */
export function EntryPointRefusal({ refusal, isOnMap = false }: EntryPointRefusalProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2.5 rounded-xl border border-stroke-secondary bg-bg-surface p-3 text-sm/5"
    >
      <p className={cn('flex items-start gap-2', noticeClasses('danger'))}>
        <span aria-hidden className="size-4.5 shrink-0 *:size-full">
          <AlertCircleIcon />
        </span>
        {refusalWords(refusal)}
      </p>
      <p className="text-text-secondary">{refusalNext(refusal, isOnMap)}</p>
    </div>
  );
}
