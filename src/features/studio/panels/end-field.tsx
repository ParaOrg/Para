import { useId, type RefObject } from 'react';

import { FIELD_CONTROL, FIELD_TRAILING, FieldFrame } from '@/design-system/primitives/field-frame';
import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

interface EndFieldProps {
  /** Where the focus goes back to once a place is picked. */
  fieldRef: RefObject<HTMLElement | null>;
  /** The studio's word for the end: Origin for the route's head, Destination for its tail. */
  label: 'Origin' | 'Destination';
  /** The place picked, by name; null for none. */
  place: string | null;
  /** Its line in the chooser (`choiceOfBox`), '' for none. */
  choice: string;
  placeholder: string;
  /** What to know about the place filled in. */
  hint: string | null;
  isLocked: boolean;
  /** Something is wrong with it, said here or under another field. */
  isInvalid: boolean;
  error?: string;
  onOpen: () => void;
}

/** One end of a route among its details (the studio's Figma, E1): its place, and the way to choose another. */
export function EndField({
  fieldRef,
  label,
  place,
  choice,
  placeholder,
  hint,
  isLocked,
  isInvalid,
  error,
  onOpen,
}: EndFieldProps) {
  const id = useId();
  return (
    <div>
      <FieldFrame
        id={id}
        label={label}
        error={error}
        isInvalid={isInvalid}
        errorId={`${id}-error`}
        isDisabled={isLocked}
        trailing={
          <span
            aria-hidden
            className={cn(FIELD_TRAILING, 'pointer-events-none absolute inset-y-0 right-0')}
          >
            <span className="size-5 *:size-full">
              <ChevronDownIcon />
            </span>
          </span>
        }
      >
        <button
          ref={(node) => {
            fieldRef.current = node;
          }}
          id={id}
          type="button"
          // The label alone would name it, and leave the place unsaid.
          aria-label={`${label}: ${place ?? placeholder}`}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          disabled={isLocked}
          value={choice}
          data-testid={label === 'Origin' ? 'save-head' : 'save-tail'}
          onClick={onOpen}
          className={cn(
            FIELD_CONTROL,
            'w-full truncate pr-11 text-left',
            !place && 'text-para-text-secondary',
          )}
        >
          {place ?? placeholder}
        </button>
      </FieldFrame>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm/5 text-para-text-secondary">
          {hint}
        </p>
      )}
    </div>
  );
}
