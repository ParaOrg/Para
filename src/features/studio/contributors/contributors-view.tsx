import { useCallback, useMemo, useState } from 'react';

import { useAvailableStart } from './actions/use-available-start';
import { rowsOf, tabCounts } from './contribution-tabs';
import type { ContributorsNotice } from './contributors-notice';
import { ContributorsPanel } from './contributors-panel';
import type { StudioContributorsProps } from './contributors-props';
import { ContributorsToast } from './contributors-toast';
import { MapCard } from './map-card';
import { ON_THE_MAP_AT_FIRST } from './on-the-map';
import { OpenedRecording } from './opened-recording';
import { RecordingsListView } from './recordings-list-view';
import { useContributionLayers } from './use-contribution-layers';
import { useListedPins } from './use-listed-pins';
import { useOpenedRecording } from './use-opened-recording';
import { useOwnRoutes } from './use-own-routes';
import { useRecordingsFilters } from './use-recordings-filters';
import type { Contribution } from '../data/contributions-read';
import { useContributionsQuery } from '../data/use-contributions-query';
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
  const [returnToId, setReturnToId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ContributorsNotice | null>(null);
  const [shown, setShown] = useState(ON_THE_MAP_AT_FIRST);
  const isBeside = useIsWideScreen();
  const list = useContributionsQuery(filters.days, filters.showHidden, isSignedIn);
  const all = list.data?.contributions ?? NONE;
  // Memoized: the map draws the list again whenever its rows are not the same ones.
  const rows = useMemo(
    () => rowsOf(all, filters.tab, filters.ride),
    [all, filters.tab, filters.ride],
  );
  const recording = useOpenedRecording(all, hotspots);
  const { opened, open } = recording;
  const listed = useListedPins(rows, shown);
  const { startFrom, isStarting } = useAvailableStart({
    onStart,
    onRefused: (text) => setNotice({ kind: 'problem', text }),
  });

  const handleOpen = useCallback(
    (id: string) => {
      open(id);
      setPointedId(null);
      setNotice(null);
    },
    [open],
  );
  const handleClose = () => {
    setReturnToId(opened?.id ?? null);
    open(null);
  };
  const handleDismiss = useCallback(() => setNotice(null), []);
  const hasList = isSignedIn && !!list.data && !list.isError;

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
        {opened && hasList ? (
          <OpenedRecording
            key={opened.id}
            contribution={opened}
            recording={recording}
            showHidden={filters.showHidden}
            isStarting={isStarting}
            onStart={startFrom}
            onClose={handleClose}
            onNotice={setNotice}
          />
        ) : (
          <RecordingsListView
            counts={hasList ? tabCounts(all, filters.ride) : null}
            returnToId={returnToId}
            isSignedIn={isSignedIn}
            onSignIn={onSignIn}
            onOpenPlayground={onOpenPlayground}
            isLoading={list.isPending}
            hasFailed={list.isError}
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
      {all.length > 0 && hasList && !opened && (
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
