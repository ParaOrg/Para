import { use } from 'react';

import { SmallBar } from './small-bar';
import { SmallSheetContext } from './small-sheet';
import { useSheetPull } from './use-sheet-pull';

interface SheetBarProps {
  title: string;
  detail: string;
  /** Off where the sheet has one height, or keeps the taller one itself. */
  hasFull?: boolean;
}

/** The small bar of a sheet that holds a form or a recording, over what it hides (SheetBody). */
export function SheetBar({ title, detail, hasFull = false }: SheetBarProps) {
  const { isSmall, had, rest, onRest } = use(SmallSheetContext);
  const { onClick, ...pull } = useSheetPull({ had, rest, onRest, hasFull, pressed: had });
  return (
    <div className="absolute inset-x-0 top-0 z-10">
      <SmallBar
        title={title}
        detail={detail}
        isShown={isSmall}
        hasHandle
        onClick={onClick}
        {...pull}
      />
    </div>
  );
}
