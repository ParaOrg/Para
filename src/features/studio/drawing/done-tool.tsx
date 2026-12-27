import { Button } from '@/design-system/primitives/button';

import { StripTool } from './strip-tool';
import { commandKeys } from './toolbar-text';

interface DoneToolProps {
  /** What it does, in its tooltip. */
  what: string;
  /** Why it can't be pressed yet; null when it can. */
  blocked: string | null;
  onDone: () => void;
}

/** The strip's Done, with what it does, or why it can't yet, in its tooltip. */
export function DoneTool({ what, blocked, onDone }: DoneToolProps) {
  const canDone = blocked === null;
  return (
    <StripTool what={blocked ?? what} keys={canDone ? commandKeys(['↵']) : []}>
      {(tooltipId) => (
        <Button
          variant="primary"
          label="Done"
          onClick={onDone}
          disabled={!canDone}
          aria-describedby={tooltipId}
        />
      )}
    </StripTool>
  );
}
