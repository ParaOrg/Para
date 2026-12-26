import { Button } from '@/design-system/primitives/button';

import { kilometres } from '../contribution-format';
import { PANEL_FOOT } from '../panel-look';

interface UseLineFooterProps {
  /** How long the line is; null while it is read, or once it may not be: neither button does a thing. */
  metres: number | null;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  isPhone: boolean;
  onUse: () => void;
  /** Absent where there is no part to take. */
  onTakePart?: () => void;
}

/** Held at the panel's foot (the studio's Figma, J3): the recording's line as a drawing, or a part of it. */
export function UseLineFooter({
  metres,
  isStarting,
  isPhone,
  onUse,
  onTakePart,
}: UseLineFooterProps) {
  const isOff = metres === null;
  const words = isPhone && !isOff ? 'Use line' : 'Use this line';
  return (
    <footer className={PANEL_FOOT}>
      <div className="flex gap-2 max-lg:*:px-3">
        {/* On a tablet the panel just holds both, on a line each. */}
        <div className="flex flex-1 *:flex-1 max-lg:px-0! max-lg:*:px-2">
          <Button
            variant="primary"
            label={isOff ? words : `${words} · ${kilometres(metres)}`}
            disabled={isOff || isStarting}
            onClick={onUse}
          />
        </div>
        {(isOff || onTakePart) && (
          <Button variant="secondary" label="Take a part" disabled={isOff} onClick={onTakePart} />
        )}
      </div>
    </footer>
  );
}
