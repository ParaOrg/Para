import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { NO_PICKS, type ModePicks } from '@/features/routes/model/mode-filter';

import { noneWords } from './route-list-words';
import { PanelEmpty } from '../common/panel-empty';
import { RowsLoading } from '../common/rows-loading';
import { SearchIcon } from '../osm-routes/osm-table-icons';

interface RouteListEmptyProps {
  /** Routes pass here, though none of the vehicles picked. */
  hasOthers: boolean;
  isLoading: boolean;
  hasFailed: boolean;
  picks: ModePicks;
  onPicks: (picks: ModePicks) => void;
  onRetry: () => void;
}

/** The list with no route to show: still loading, not loaded, or none of the vehicles picked. */
export function RouteListEmpty({
  hasOthers,
  isLoading,
  hasFailed,
  picks,
  onPicks,
  onRetry,
}: RouteListEmptyProps) {
  if (hasOthers) {
    return (
      <PanelEmpty
        icon={<SearchIcon />}
        title={noneWords(picks)}
        detail="Other vehicles do pass here."
        action={{ label: 'Show all routes', onPress: () => onPicks(NO_PICKS) }}
      />
    );
  }
  if (isLoading) return <RowsLoading words="Reading the saved routes…" rows={3} />;
  if (!hasFailed) return null;
  return (
    <PanelEmpty
      tone="danger"
      icon={<AlertCircleIcon />}
      title="Routes didn’t load"
      detail="Check your connection and try again."
      action={{ label: 'Try again', onPress: onRetry }}
    />
  );
}
