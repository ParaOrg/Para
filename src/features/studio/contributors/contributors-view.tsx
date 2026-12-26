import { useCallback, useState } from 'react';

import { noop } from '@/shared/utils/noop';

import { tabCounts } from './contribution-tabs';
import type { ContributorsNotice } from './contributors-notice';
import { ContributorsPanel } from './contributors-panel';
import type { StudioContributorsProps } from './contributors-props';
import { MapCard } from './map-card';
import { MapChoicesSheet } from './map-choices-sheet';
import { OpenedView } from './opened-view';
import { RecordingsListView } from './recordings-list-view';
import { StaleNotice } from './stale-notice';
import { staleWords } from './stale-words';
import { useContributionLayers } from './use-contribution-layers';
import { useListedRecordings } from './use-listed-recordings';
import { useOnTheMap } from './use-on-the-map';
import { useOpenedRecording } from './use-opened-recording';
import { useOwnRoutes } from './use-own-routes';
import { usePanelPlace } from './use-panel-place';
import { useRecordingsFilters } from './use-recordings-filters';
import { useMessage } from '../common/messages';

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
  const place = usePanelPlace();
  const { list, standIn, hasList, isCut, all, rows } = useListedRecordings(filters, isSignedIn);
  const recording = useOpenedRecording(hasList ? all : null, hotspots);
  const { opened, open } = recording;
  const onTheMap = useOnTheMap(rows, recording);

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

  useOwnRoutes(map, onTheMap.shown.routes);
  useContributionLayers(map, {
    contributions: rows,
    // The one opened too, until its own line is read and drawn.
    areUploadsShown: onTheMap.shown.recordings || (opened !== null && !recording.detail),
    pointedId,
    opened,
    detail: recording.detail,
    pins: onTheMap.pins,
    highlightedPiece: recording.highlightedPiece,
    place,
    // Not while a part is taken: a press beside its line would leave it.
    onOpen: recording.isTakingPart ? noop : handleOpen,
  });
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
          host={leftPanel}
          place={place}
          notice={stale}
          showHidden={filters.showHidden}
          onStart={onStart}
          onClose={() => recording.close(opened.id)}
          onNotice={setNotice}
        />
      ) : (
        <ContributorsPanel host={leftPanel} place={place} holds="list">
          <RecordingsListView
            notice={stale}
            isPhone={place.isPhone}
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
            isCut={isCut}
            onOpen={handleOpen}
            onPoint={setPointedId}
          />
        </ContributorsPanel>
      )}
      {all.length > 0 &&
        (place.isPhone ? (
          <MapChoicesSheet {...onTheMap.choices} />
        ) : (
          <MapCard {...onTheMap.choices} isFolding={place.strip !== 'beside'} />
        ))}
    </>
  );
}
