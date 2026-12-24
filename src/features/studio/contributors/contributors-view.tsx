import { useCallback, useMemo, useState } from 'react';

import { rowsOf, tabCounts, withoutPlacesOf } from './contribution-tabs';
import type { ContributorsNotice } from './contributors-notice';
import { ContributorsPanel } from './contributors-panel';
import type { StudioContributorsProps } from './contributors-props';
import { ContributorsToast } from './contributors-toast';
import { MapCard } from './map-card';
import { ON_THE_MAP_AT_FIRST } from './on-the-map';
import { OpenedRecordingPanel } from './opened-recording-panel';
import { RecordingsListView } from './recordings-list-view';
import { StaleNotice } from './stale-notice';
import { useContributionLayers } from './use-contribution-layers';
import { useListedPins } from './use-listed-pins';
import { useOpenedRecording } from './use-opened-recording';
import { useOwnRoutes } from './use-own-routes';
import { useRecordingsFilters } from './use-recordings-filters';
import type { Contribution } from '../data/contributions-read';
import { useContributionsQuery, useRefusedIds } from '../data/use-contributions-query';
import { useIsWideScreen } from '../panels/use-is-wide-screen';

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
  const isBeside = useIsWideScreen();
  const list = useContributionsQuery(filters.days, filters.showHidden, isSignedIn);
  const refused = useRefusedIds();
  // What was read before stands while reading it again fails. Signed out, nothing of it does.
  const hasList = isSignedIn && !!list.data;
  const read = hasList ? list.data.contributions : null;
  // Memoized, both: the map draws the list again whenever its rows are not the same ones.
  const all = useMemo(() => withoutPlacesOf(read ?? NONE, refused), [read, refused]);
  const rows = useMemo(
    () => rowsOf(all, filters.tab, filters.ride),
    [all, filters.tab, filters.ride],
  );
  const recording = useOpenedRecording(read && all, hotspots);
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
  const isStale = hasList && (list.isError || (recording.hasFailed && recording.detail !== null));

  useOwnRoutes(map, shown.routes);
  useContributionLayers(map, {
    contributions: rows,
    areUploadsShown: shown.recordings || opened !== null,
    pointedId,
    opened,
    detail: recording.detail,
    pins: opened ? recording.pins : listed.pins,
    highlightedPiece: recording.highlightedPiece,
    isBeside,
    onOpen: handleOpen,
  });

  return (
    <>
      <ContributorsPanel beside={isBeside ? leftPanel : null}>
        {isStale && <StaleNotice isReading={list.isFetching} onRetry={handleRetry} />}
        {opened ? (
          <OpenedRecordingPanel
            key={opened.id}
            contribution={opened}
            recording={recording}
            showHidden={filters.showHidden}
            onStart={onStart}
            onClose={() => recording.close(opened.id)}
            onNotice={setNotice}
          />
        ) : (
          <RecordingsListView
            counts={hasList ? tabCounts(all, filters.ride) : null}
            returnToId={recording.closedId}
            isSignedIn={isSignedIn}
            onSignIn={onSignIn}
            onOpenPlayground={onOpenPlayground}
            isLoading={list.isPending}
            hasFailed={list.isError && !hasList}
            onRetry={() => void list.refetch()}
            filters={filters}
            rows={rows}
            countRead={all.length}
            isCut={list.data?.isCut ?? false}
            onOpen={handleOpen}
            onPoint={setPointedId}
          />
        )}
      </ContributorsPanel>
      {all.length > 0 && !opened && (
        <MapCard
          shown={shown}
          onChange={(id, isShown) => setShown((now) => ({ ...now, [id]: isShown }))}
          isReading={listed.isReading}
          hasFailed={listed.hasFailed}
          onRetry={listed.retry}
          isFolding={!isBeside}
        />
      )}
      <ContributorsToast notice={notice} onDismiss={handleDismiss} />
    </>
  );
}
