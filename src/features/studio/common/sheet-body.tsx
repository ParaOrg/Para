import { use, type ReactNode } from 'react';

import { SmallSheetContext } from './small-sheet';

interface SheetBodyProps {
  /** Out of reach for a reason of its own too: a card stands over the sheet. */
  isCovered?: boolean;
  children: ReactNode;
}

/**
 * What a phone's sheet holds, out of reach and unread under its small bar, and otherwise as it was
 * left. Not around a form's header or its questions: those stand over the map, not in the sheet.
 */
export function SheetBody({ isCovered = false, children }: SheetBodyProps) {
  const { isSmall } = use(SmallSheetContext);
  return (
    <div inert={isSmall || isCovered} className="contents">
      {children}
    </div>
  );
}
