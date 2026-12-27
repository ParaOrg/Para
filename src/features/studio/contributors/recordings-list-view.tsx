import { useId, type ComponentProps, type ReactNode } from 'react';

import type { ContributionTab } from './contribution-tabs';
import { ContributorsPanelBody } from './contributors-panel-body';
import { RecordingsHeader } from './recordings-header';
import { recordingsLine } from './recordings-line';
import { useReturnFocus } from './use-return-focus';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';

interface RecordingsListViewProps extends ComponentProps<typeof ContributorsPanelBody> {
  counts: Record<ContributionTab, number> | null;
  /** The recording just closed; null when none was. */
  returnToId: string | null;
  isPhone?: boolean;
  /** Under the list's name, when it could not be read again. */
  notice?: ReactNode;
}

/** The Contributors map's list (the studio's Figma, J1): its views and filters, held over the rows. */
export function RecordingsListView({
  counts,
  returnToId,
  isPhone = false,
  notice,
  ...body
}: RecordingsListViewProps) {
  const headingId = useId();
  const listRef = useReturnFocus(returnToId);
  return (
    <div
      ref={listRef}
      role="region"
      aria-labelledby={headingId}
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetBar
        title="Recordings"
        detail={recordingsLine({ ...body, tab: body.filters.tab, counts })}
        hasFull
      />
      <SheetBody>
        <RecordingsHeader
          headingId={headingId}
          filters={body.filters}
          counts={counts}
          countListed={counts && body.rows.length}
          isPhone={isPhone}
          notice={notice}
        />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-b-2xl lg:px-5 lg:pb-5">
          <ContributorsPanelBody {...body} />
        </div>
      </SheetBody>
    </div>
  );
}
