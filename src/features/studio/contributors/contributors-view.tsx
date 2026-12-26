import { useCallback, useMemo, useState } from 'react';

import { noop } from '@/shared/utils/noop';

import { rowsOf, tabCounts } from './contribution-tabs';
import type { ContributorsNotice } from './contributors-notice';
import { ContributorsPanel } from './contributors-panel';
import type { StudioContributorsProps } from './contributors-props';
import { MapCard } from './map-card';
import { ON_THE_MAP_AT_FIRST } from './on-the-map';
import { OpenedView } from './opened-view';
import { RecordingsListView } from './recordings-list-view';
import { StaleNotice } from './stale-notice';
import { staleWords } from './stale-words';
import { useContributionLayers } from './use-contribution-layers';
import { useListedPins } from './use-listed-pins';
import { useOpenedRecording } from './use-opened-recording';
import { useOwnRoutes } from './use-own-routes';
import { usePanelPlace } from './use-panel-place';
import { useRecordingsFilters } from './use-recordings-filters';
import { useMessage } from '../common/messages';
import type { Contribution } from '../data/contributions-read';
import { useContributionsQuery } from '../data/use-contributions-query';

const NONE: readonly Contribution[] = [];

/**
 * The Contributors map: the recordings of a period on the studio's map and in the list beside it,
 * both from the one query, and one of them opened with its whole line.
 */
export function ContributorsView({
  map,
  hotspots,
  leftPanel,
  isSignedIn,
  onSignIn,
  onOpenPlayground,
  onStart,
}: StudioContributorsProps) {
  const filters = useRecordingsFilters();
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ContributorsNotice | null>(null);
  const [shown, setShown] = useState(ON_THE_MAP_AT_FIRST);
  const { panel, isStripAtFoot } = usePanelPlace();
  const list = useContributionsQuery(filters.days, filters.showHidden, isSignedIn);
  const { standIn } = list;
  // What was read before stands while reading it again fails. Signed out, nothing of it does, nor
  // does a stand-in with nothing in it, which would say there is none of what was not read.
  const held = isSignedIn && !(standIn && list.data?.contributions.length === 0) ? list.data : null;
  const hasList = !!held;
  const all = held?.contributions ?? NONE;
  // Memoized: the map draws the list again whenever its rows are not the same ones.
  const rows = useMemo(
    () => rowsOf(all, filters.tab, filters.ride),
    [all, filters.tab, filters.ride],
  );
  const recording = useOpenedRecording(hasList ? all : null, hotspots);
  const { opened, open } = recording;
  const listed = useListedPins(rows, shown);

  const handleOpen = useCallback(
    (id: string) => {
      open(id);
      setPointedId(null);
      setNotice(null);
    },
    [open],
  );
  const handleRetry = () => {
    void list.refetch();
    if (recording.hasFailed) recording.retry();
  };
  const handleDismiss = useCallback(() => setNotice(null), []);
  useMessage(
    'contributors',
    notice && {
      tone: notice.kind === 'done' ? 'done' : 'problem',
      text: notice.text,
      onDismiss: handleDismiss,
    },
    notice,
  );
  const isStale =
    hasList &&
    (standIn !== null || list.isError || (recording.hasFailed && recording.detail !== null));

  useOwnRoutes(map, shown.routes);
  useContributionLayers(map, {
    contributions: rows,
    areUploadsShown: shown.recordings || opened !== null,
    pointedId,
    opened,
    detail: recording.detail,
    pins: opened ? recording.pins : listed.pins,
    highlightedPiece: recording.highlightedPiece,
    panel,
    isStripAtFoot,
    // Not while a part is taken: a press beside its line would leave it.
    onOpen: recording.isTakingPart ? noop : handleOpen,
  });
  const beside = panel === 'beside' ? leftPanel : null;
  const stale = isStale && (
    <StaleNotice
      words={staleWords(filters, standIn)}
      isReading={list.isFetching}
      onRetry={handleRetry}
    />
  );

  return (
    <>
      {opened ? (
        <OpenedView
          key={opened.id}
          map={map}
          contribution={opened}
          recording={recording}
          beside={beside}
          isStripAtFoot={isStripAtFoot}
          notice={stale}
          showHidden={filters.showHidden}
          onStart={onStart}
          onClose={() => recording.close(opened.id)}
          onNotice={setNotice}
        />
      ) : (
        <ContributorsPanel beside={beside}>
          {stale}
          <RecordingsListView
            counts={hasList ? tabCounts(all, filters.ride) : null}
            returnToId={recording.closedId}
            isSignedIn={isSignedIn}
            onSignIn={onSignIn}
            onOpenPlayground={onOpenPlayground}
            isLoading={list.isPending && !hasList}
            hasFailed={list.isError && !hasList}
            onRetry={() => void list.refetch()}
            filters={filters}
            listedDays={standIn?.days ?? filters.days}
            rows={rows}
            countRead={all.length}
            isCut={held?.isCut ?? false}
            onOpen={handleOpen}
            onPoint={setPointedId}
          />
        </ContributorsPanel>
      )}
      {all.length > 0 && !opened && (
        <MapCard
          shown={shown}
          onChange={(id, isShown) => setShown((now) => ({ ...now, [id]: isShown }))}
          isReading={listed.isReading}
          hasFailed={listed.hasFailed}
          onRetry={listed.retry}
          isFolding={panel !== 'beside'}
        />
      )}
    </>
  );
}
