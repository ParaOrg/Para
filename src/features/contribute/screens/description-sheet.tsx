import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { TextAreaField } from '@/design-system/primitives/text-area-field';

import { Sheet, SheetHeader } from '../common/sheet';
import { UPLOAD_LIMITS } from '../recorder/recording-limits';

interface DescriptionSheetProps {
  description: string;
  /** As it is typed: however the sheet closes, what was typed is kept. */
  onChange: (description: string) => void;
  onClose: () => void;
}

/** Anything else about the ride, in the contributor's words. */
export function DescriptionSheet({ description, onChange, onClose }: DescriptionSheetProps) {
  const titleId = useId();
  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      <SheetHeader id={titleId} title="Description" onClose={onClose} />
      <TextAreaField
        label="Signboard, landmarks, anything that helps"
        maxLength={UPLOAD_LIMITS.descriptionLength}
        value={description}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="flex *:flex-1">
        <Button variant="primary" size="large" label="Done" onClick={onClose} />
      </div>
    </Sheet>
  );
}
