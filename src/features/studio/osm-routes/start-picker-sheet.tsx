import { useEffect, type ReactNode, type Ref } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { ReadingSheet } from '../common/reading-sheet';

interface StartPickerSheetProps {
  /** The panel's title and its name: "Start from an OSM route". */
  title: string;
  /** What its small bar says of the list, or of the route chosen. */
  smallLine: string;
  /** What its arrow does: closes the picker, or goes back to the list from a chosen route. */
  backLabel: string;
  onBack: () => void;
  height: SheetHeight;
  ref: Ref<HTMLDivElement>;
  children: ReactNode;
}

/**
 * The panel a "start from" picker stands in (Figma 72:531), the studio's own over the map: a sheet
 * on a phone. The OSM and old Para pickers share it.
 */
export function StartPickerSheet({ title, children, ...sheet }: StartPickerSheetProps) {
  // Opened from an empty drawing, what it was pressed on is gone with it: closed, New has the focus,
  // not the page. Last, once the sheet has given back what it held.
  useEffect(
    () => () => {
      queueMicrotask(() => {
        if (document.activeElement === document.body)
          document.querySelector<HTMLButtonElement>('[data-start-here] button')?.focus();
      });
    },
    [],
  );
  return (
    // The Playground's New and Drafts, and the search's card, read the mark: they step aside.
    <div data-start-picker className="contents">
      <ReadingSheet {...sheet} testId="card" label={title} title={title}>
        <div className="flex flex-col gap-4">{children}</div>
      </ReadingSheet>
    </div>
  );
}
