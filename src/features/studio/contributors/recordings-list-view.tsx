import { useId, type ComponentProps } from 'react';

import type { ContributionTab } from './contribution-tabs';
import { ContributorsPanelBody } from './contributors-panel-body';
import { RecordingsHeader } from './recordings-header';
import { useReturnFocus } from './use-return-focus';

interface RecordingsListViewProps extends ComponentProps<typeof ContributorsPanelBody> {
  counts: Record<ContributionTab, number> | null;
  /** The recording just closed; null when none was. */
  returnToId: string | null;
}

/** The Contributors map's list (6a, 5455:8343): its views and filters, held over the rows. */
export function RecordingsListView({ counts, returnToId, ...body }: RecordingsListViewProps) {
  const headingId = useId();
  const listRef = useReturnFocus(returnToId);
  return (
    <div
      ref={listRef}
      role="region"
      aria-labelledby={headingId}
      className="flex min-h-0 flex-1 flex-col"
    >
      <RecordingsHeader headingId={headingId} filters={body.filters} counts={counts} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ContributorsPanelBody {...body} />
      </div>
    </div>
  );
}
