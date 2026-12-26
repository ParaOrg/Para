import { memo } from 'react';

import { IkotNameField } from './ikot-name-field';
import { LoopToggle } from './loop-toggle';
import type { useSavePanel } from './use-save-panel';

// Reads none of the line: each point added or undone re-renders the panel.
const MemoizedLoopToggle = memo(LoopToggle);

interface IkotFieldsProps {
  panel: ReturnType<typeof useSavePanel>;
}

/** Whether the line is an ikot, and its name once it is one. */
export function IkotFields({ panel }: IkotFieldsProps) {
  return (
    <div className="flex shrink-0 flex-col gap-3">
      <MemoizedLoopToggle
        isLoop={panel.isLoop}
        isLocked={panel.loopLocked}
        onChange={panel.setIsLoop}
      />
      {panel.isLoop && (
        <IkotNameField
          value={panel.signboard}
          isLocked={panel.routeLocked}
          onChange={panel.setSignboard}
        />
      )}
    </div>
  );
}
