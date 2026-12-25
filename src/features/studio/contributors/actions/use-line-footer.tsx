import { Button } from '@/design-system/primitives/button';

import { kilometres } from '../contribution-format';

interface UseLineFooterProps {
  metres: number;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onUse: () => void;
  /** Absent where there is no part to take. */
  onTakePart?: () => void;
}

/** Held at the panel's foot (5455:8547): the recording's one line as a drawing, whole or a part of it. */
export function UseLineFooter({ metres, isStarting, onUse, onTakePart }: UseLineFooterProps) {
  return (
    <footer className="flex shrink-0 gap-2 bg-bg-surface px-4 pt-2 pb-4 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-1 *:flex-1">
        <Button
          variant="primary"
          size="small"
          label={`Use this line · ${kilometres(metres)}`}
          disabled={isStarting}
          onClick={onUse}
        />
      </div>
      {onTakePart && (
        <Button variant="secondary" size="small" label="Take a part" onClick={onTakePart} />
      )}
    </footer>
  );
}
