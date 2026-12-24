import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextField } from '@/design-system/primitives/text-field';

import { Sheet, SheetHeader } from '../common/sheet';
import { UPLOAD_LIMITS } from '../recorder/recording-limits';
import type { RideEnd } from '../storage/recording-schema';

interface NamesSheetProps {
  names: Record<RideEnd, string>;
  /** As it is typed: however the sheet closes, what was typed is kept. */
  onChange: (end: RideEnd, name: string) => void;
  onClose: () => void;
}

/** Where the ride began and ended, in the contributor's words, over the names Para filled in. */
export function NamesSheet({ names, onChange, onClose }: NamesSheetProps) {
  const titleId = useId();
  const startRef = useRef<HTMLInputElement>(null);
  return (
    <Sheet labelledBy={titleId} onClose={onClose} initialFocusRef={startRef}>
      <SheetHeader id={titleId} title="Start and end" onClose={onClose} />
      <TextField
        ref={startRef}
        label="Start point name"
        maxLength={UPLOAD_LIMITS.nameLength}
        value={names.start}
        onChange={(event) => onChange('start', event.target.value)}
        onClear={() => onChange('start', '')}
      />
      <TextField
        label="End point name"
        maxLength={UPLOAD_LIMITS.nameLength}
        value={names.end}
        onChange={(event) => onChange('end', event.target.value)}
        onClear={() => onChange('end', '')}
      />
      <div className="flex *:flex-1">
        <Button variant="primary" size="large" label="Done" onClick={onClose} />
      </div>
    </Sheet>
  );
}
