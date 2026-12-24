import { useId, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { LngLat } from '@/shared/utils/geo';

import { UsePart } from './use-part';
import { kilometres } from '../contribution-format';

interface UseLineFooterProps {
  line: readonly LngLat[];
  metres: number;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onUse: (line: readonly LngLat[]) => void;
  /** A part's ends are not the recording's, so its drawing starts unnamed. */
  onUsePart: (part: readonly LngLat[]) => void;
}

/** Held at the panel's foot (5455:8547): the recording's one line as a drawing, whole or a part of it. */
export function UseLineFooter({ line, metres, isStarting, onUse, onUsePart }: UseLineFooterProps) {
  const partId = useId();
  const [isTakingPart, setIsTakingPart] = useState(false);
  return (
    <footer className="flex shrink-0 flex-col gap-3 bg-bg-surface px-4 pt-2 pb-4 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {isTakingPart && (
        <UsePart id={partId} line={line} isStarting={isStarting} onUse={onUsePart} />
      )}
      <div className="flex gap-2">
        <div className="flex flex-1 *:flex-1">
          <Button
            variant="primary"
            size="small"
            label={`Use this line · ${kilometres(metres)}`}
            disabled={isStarting}
            onClick={() => onUse(line)}
          />
        </div>
        <Button
          variant="secondary"
          size="small"
          label="Take a part"
          aria-expanded={isTakingPart}
          aria-controls={isTakingPart ? partId : undefined}
          onClick={() => setIsTakingPart((was) => !was)}
        />
      </div>
    </footer>
  );
}
