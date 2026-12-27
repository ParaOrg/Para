import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';

import { useEscape } from '@/shared/hooks/use-escape';

import { boxAround, type ContributionStart } from './actions/contribution-start';
import { useAvailableStart } from './actions/use-available-start';
import type { WayPoint } from './along-the-way';
import { ContributorsPanel } from './contributors-panel';
import { lineOffer } from './line-offer';
import { MapFoot } from './map-foot';
import { OpenedRecording } from './opened-recording';
import type { OpenedRecordingProps } from './opened-recording-props';
import { PlaceCardOnMap } from './place-card-on-map';
import { PlaceSheet } from './place-sheet';
import { RecordingStrip } from './recording-strip';
import { TakingPart } from './taking-part';
import type { OpenedRecordingState } from './use-opened-recording';
import type { PanelPlace } from './use-panel-place';
import { usePlaceOnMap } from './use-place-on-map';
import { usePointedPlace } from './use-pointed-place';
import { partOffer } from './use-taken-part';
import { metresOfWay } from './way-metres';

interface OpenedViewProps extends Pick<
  OpenedRecordingProps,
  'contribution' | 'showHidden' | 'onClose' | 'onNotice'
> {
  map: MapLibreMap | null;
  recording: OpenedRecordingState;
  /** Before the map in the page, over the whole of it. */
  host: HTMLElement | null;
  place: PanelPlace;
  /** In the panel, when what it shows could not be read again. */
  notice: ReactNode;
  onStart: (start: ContributionStart) => void;
}

/**
 * One recording opened: its panel, its strip and what is pointed at on the map, with the one check
 * that it may still be drawn from. Keyed by the recording: closing it, or opening another, drops a
 * drawing that check has not begun yet.
 */
export function OpenedView({
  map,
  contribution,
  recording,
  host,
  place: panelPlace,
  notice,
  onStart,
  ...panel
}: OpenedViewProps) {
  const { detail, stretches, way, placeOf, isTakingPart, takePart } = recording;
  const { startFrom, isStarting, letGo } = useAvailableStart({
    onStart,
    onRefused: (text) => panel.onNotice({ kind: 'problem', text }),
  });
  const place = usePointedPlace(way);
  const { lit, openPlace, openings, isByKeyboard, point, open, close } = place;
  const offer = isTakingPart ? partOffer(lineOffer(contribution, stretches)) : null;
  const isTaking = offer !== null && detail !== null;
  usePlaceOnMap(map, { lit, isActive: !isTaking, onPoint: point, onOpen: open });
  useEscape(close, openPlace !== null && !isTaking);
  const handleDrawHintuan = ({ at }: WayPoint) => {
    if (at) startFrom({ kind: 'hintuan', contributionId: contribution.id, ring: boxAround(at) });
  };

  if (isTaking) {
    return (
      <TakingPart
        {...{ map, host, notice, contribution, detail, offer, recording }}
        panelPlace={panelPlace}
        isStarting={isStarting}
        onStart={startFrom}
        onCancel={() => {
          letGo();
          takePart(false);
        }}
      />
    );
  }
  const { isPhone, strip: stripPlace } = panelPlace;
  // With no trail there is nothing on the map for a strip to stand for: the list says it all.
  const strip = detail && stretches.length > 0 && (
    <RecordingStrip
      {...{ contribution, detail, recording }}
      // A phone's sheet becomes the place once it opens: only a press opens it there.
      place={isPhone ? { ...place, point: (key) => point(key, 'focus') } : place}
      isInPanel={stripPlace === null}
    />
  );
  const shown = openPlace && {
    contribution,
    place: openPlace,
    placeOf,
    alongM: (detail && metresOfWay([openPlace], stretches, detail).get(openPlace.key)) ?? null,
    isStarting,
    onDrawHintuan: handleDrawHintuan,
    onClose: close,
  };
  const isPlaceInSheet = isPhone && shown !== null;
  return (
    <>
      <ContributorsPanel
        host={host}
        place={panelPlace}
        holds={isPlaceInSheet ? 'place' : 'recording'}
        chosen={`${recording.openings}, ${openings}`}
        hasStrip={!!strip}
      >
        {isPlaceInSheet && <PlaceSheet key={shown.place.key} {...shown} />}
        {/* Kept under the place, which it is gone back to as it was left. */}
        <div className={isPlaceInSheet ? 'hidden' : 'contents'}>
          <OpenedRecording
            {...panel}
            contribution={contribution}
            recording={recording}
            strip={stripPlace === null && strip}
            isPhone={isPhone}
            notice={notice}
            litKey={lit?.key ?? null}
            isStarting={isStarting}
            onStart={startFrom}
            onDrawHintuan={strip ? undefined : handleDrawHintuan}
            onTakePart={() => {
              close();
              takePart(true);
            }}
          />
        </div>
      </ContributorsPanel>
      {strip && stripPlace && (
        <MapFoot map={map} place={stripPlace} holds="places">
          {strip}
        </MapFoot>
      )}
      {map && !isPhone && shown?.place.at && (
        <PlaceCardOnMap
          key={shown.place.key}
          map={map}
          at={shown.place.at}
          isByKeyboard={isByKeyboard}
          {...shown}
        />
      )}
    </>
  );
}
