import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { refusalNext, refusalWords, type Refusal } from './entry-point-words';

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
      <p className="flex items-start gap-2 rounded-xl-lower bg-surface-error px-3 py-2.5 text-text-error">
        <span aria-hidden className="size-4.5 shrink-0 *:size-full">
          <AlertCircleIcon />
        </span>
        {refusalWords(refusal)}
      </p>
      <p className="text-text-secondary">{refusalNext(refusal, isOnMap)}</p>
    </div>
  );
}
