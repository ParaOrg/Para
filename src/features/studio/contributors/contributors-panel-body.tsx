import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { ContributionList } from './contribution-list';
import { cutWords, emptyWords } from './empty-words';
import { ListLoading } from './list-loading';
import { RecordIcon } from './recording-icons';
import type { RecordingsFilters } from './use-recordings-filters';
import { PanelEmpty } from '../common/panel-empty';
import { PanelNote } from '../common/panel-note';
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
      <div className="flex flex-col gap-3 text-sm/5 text-para-text-primary">
        <p>Recordings are private: sign in as an editor to see them.</p>
        <Button variant="primary" label="Sign in" onClick={onSignIn} />
        <Button variant="secondary" label="Back to the Playground" onClick={onOpenPlayground} />
      </div>
    );
  }
  if (isLoading) return <ListLoading />;
  if (hasFailed) {
    return (
      <PanelEmpty
        icon={<AlertCircleIcon />}
        tone="danger"
        title="The recordings could not be read"
        detail="Check your connection, then try again. Nothing was lost."
        action={{ label: 'Try again', onPress: onRetry }}
      />
    );
  }
  if (rows.length === 0) {
    return (
      <PanelEmpty
        icon={<RecordIcon />}
        {...emptyWords({ ...filters, days: listedDays }, countRead, isCut)}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {/* Said to everyone, and written where there is room for it. */}
      <p role="status" className="text-sm/5 text-para-text-secondary max-sm:sr-only">
        {rows.length} {rows.length === 1 ? 'recording' : 'recordings'}, newest first
      </p>
      {isCut && <PanelNote tone="info">{cutWords(listedDays)}</PanelNote>}
      <ContributionList
        contributions={rows}
        areStatesSaid={filters.tab === 'all'}
        onOpen={onOpen}
        onPoint={onPoint}
      />
    </div>
  );
}
