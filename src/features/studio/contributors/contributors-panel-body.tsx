import { Button } from '@/design-system/primitives/button';
import { InformationIcon } from '@/shared/ui/route-icons';

import { ContributionList } from './contribution-list';
import { cutWords, emptyWords } from './empty-words';
import { ListLoading } from './list-loading';
import { ListMessage } from './list-message';
import { RecordIcon } from './recording-icons';
import type { RecordingsFilters } from './use-recordings-filters';
import type { Contribution, ContributionPeriod } from '../data/contributions-read';

interface ContributorsPanelBodyProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenPlayground: () => void;
  isLoading: boolean;
  hasFailed: boolean;
  onRetry: () => void;
  filters: RecordingsFilters;
  /** The period the rows are of: a shorter one than chosen while another list stands in for it. */
  listedDays: ContributionPeriod;
  /** The recordings the filters leave, in order. */
  rows: readonly Contribution[];
  /** How many the period holds before the ride and the view narrow them. */
  countRead: number;
  /** The period held more than the newest read. */
  isCut: boolean;
  onOpen: (id: string) => void;
  onPoint: (id: string | null) => void;
}

const NOTE = 'px-4 pt-2.5 pb-1.5 text-xs/4 text-text-tertiary';

/** The list under its header: sign in, reading, failed, none, or the recordings. */
export function ContributorsPanelBody({
  isSignedIn,
  onSignIn,
  onOpenPlayground,
  isLoading,
  hasFailed,
  onRetry,
  filters,
  listedDays,
  rows,
  countRead,
  isCut,
  onOpen,
  onPoint,
}: ContributorsPanelBodyProps) {
  if (!isSignedIn) {
    return (
      <div className="flex flex-col gap-3 p-4 text-sm/5 text-text-secondary">
        <p>Recordings are private: sign in as an editor to see them.</p>
        <Button variant="primary" label="Sign in" onClick={onSignIn} />
        <Button variant="secondary" label="Back to the Playground" onClick={onOpenPlayground} />
      </div>
    );
  }
  if (isLoading) return <ListLoading />;
  if (hasFailed) {
    return (
      <ListMessage
        icon={<InformationIcon />}
        isError
        title="The recordings could not be read"
        detail="Check your connection, then try again. Nothing was lost."
        action={{ label: 'Try again', onAction: onRetry }}
      />
    );
  }
  if (rows.length === 0) {
    return (
      <ListMessage
        icon={<RecordIcon />}
        {...emptyWords({ ...filters, days: listedDays }, countRead, isCut)}
      />
    );
  }
  return (
    <>
      <p role="status" className={NOTE}>
        {rows.length} {rows.length === 1 ? 'recording' : 'recordings'}, newest first
      </p>
      {isCut && <p className={NOTE}>{cutWords(listedDays)}</p>}
      <ContributionList contributions={rows} onOpen={onOpen} onPoint={onPoint} />
    </>
  );
}
