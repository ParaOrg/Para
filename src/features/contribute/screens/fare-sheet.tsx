import { useId, useRef, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextField } from '@/design-system/primitives/text-field';

import { fareFieldValue, fareFromText, fareTyped } from './fare-text';
import { Sheet, SheetHeader } from '../common/sheet';

interface FareSheetProps {
  /** The fare said so far; undefined for none. */
  farePhp: number | undefined;
  /** A fare that reads, or none, as the sheet closes: however it closes, what was typed is kept. */
  onChange: (farePhp: number | undefined) => void;
  onClose: () => void;
}

/**
 * What the ride cost (3c, 5449:8097). A fare it cannot read is said on Done and never kept; closed
 * another way, the fare stays what it was.
 */
export function FareSheet({ farePhp, onChange, onClose }: FareSheetProps) {
  const ids = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(farePhp === undefined ? '' : String(farePhp));
  const [isChecked, setIsChecked] = useState(false);
  const fare = fareFromText(typed);

  const handleClose = () => {
    if (!fare.error) onChange(fare.farePhp);
    onClose();
  };
  const handleDone = () => {
    if (fare.error) {
      setIsChecked(true);
      fieldRef.current?.focus();
      return;
    }
    handleClose();
  };

  return (
    <Sheet labelledBy={`${ids}-title`} onClose={handleClose} initialFocusRef={fieldRef}>
      <SheetHeader id={`${ids}-title`} title="Fare" onClose={handleClose} />
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          handleDone();
        }}
      >
        <div className="flex flex-col gap-2">
          <TextField
            ref={fieldRef}
            label="What you paid, in pesos"
            inputMode="decimal"
            autoComplete="off"
            maxLength={10}
            value={fareFieldValue(typed)}
            error={isChecked ? fare.error : undefined}
            aria-describedby={`${ids}-hint`}
            onChange={(event) => setTyped(fareTyped(event.target.value))}
          />
          <p id={`${ids}-hint`} className="text-sm/5 text-content-tertiary">
            ₱0 if the ride was free.
          </p>
        </div>
        <div className="flex *:flex-1">
          <Button variant="primary" size="large" type="submit" label="Done" />
        </div>
      </form>
    </Sheet>
  );
}
