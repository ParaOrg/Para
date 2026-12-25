import type { MapLibreMap } from 'maplibre-gl';
import { useMemo, type ComponentProps, type ReactNode } from 'react';

import { useEscape } from '@/shared/hooks/use-escape';

import { boxAround, type ContributionStart } from './actions/contribution-start';
import { useAvailableStart } from './actions/use-available-start';
import type { WayPoint } from './along-the-way';
import { ContributorsPanel } from './contributors-panel';
import { lineOffer } from './line-offer';
import { MapFoot } from './map-foot';
import { OpenedRecording } from './opened-recording';
import { PlaceCardOnMap } from './place-card-on-map';
import { RecordingStrip } from './recording-strip';
import { TakingPart } from './taking-part';
import type { OpenedRecordingState } from './use-opened-recording';
import { usePlaceOnMap } from './use-place-on-map';
import { usePointedPlace } from './use-pointed-place';
import { partOffer } from './use-taken-part';
import { metresOfWay } from './way-metres';

interface OpenedViewProps extends Pick<
  ComponentProps<typeof OpenedRecording>,
  'contribution' | 'showHidden' | 'onClose' | 'onNotice'
> {
  map: MapLibreMap | null;
  recording: OpenedRecordingState;
  /** The left panel area, where there is room beside the map; null puts the panel over it. */
  beside: HTMLElement | null;
  isStripAtFoot: boolean;
  /** Over the panel, when what it shows could not be read again. */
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
  beside,
  isStripAtFoot,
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
  const { lit, openPlace, isByKeyboard, point, open, close } = place;
  const offer = isTakingPart ? partOffer(lineOffer(contribution, stretches)) : null;
  const isTaking = offer !== null && detail !== null;
  usePlaceOnMap(map, { lit, isActive: !isTaking, onPoint: point, onOpen: open });
  useEscape(close, openPlace !== null && !isTaking);
  const metres = useMemo(
    () => (detail ? metresOfWay(way, stretches, detail) : null),
    [detail, way, stretches],
  );
  const handleDrawHintuan = ({ at }: WayPoint) => {
    if (at) startFrom({ kind: 'hintuan', contributionId: contribution.id, ring: boxAround(at) });
  };

  if (isTaking) {
    return (
      <TakingPart
        {...{ map, beside, isStripAtFoot, notice, contribution, detail, offer, recording }}
        isStarting={isStarting}
        onStart={startFrom}
        onCancel={() => {
          letGo();
          takePart(false);
        }}
      />
    );
  }
  // With no trail there is nothing on the map for a strip to stand for: the list says it all.
  const strip = detail && stretches.length > 0 && (
    <RecordingStrip {...{ contribution, detail, recording, place }} />
  );
  return (
    <>
      <ContributorsPanel beside={beside}>
        {notice}
        <OpenedRecording
          {...panel}
          contribution={contribution}
          recording={recording}
          strip={!isStripAtFoot && strip}
          isStarting={isStarting}
          onStart={startFrom}
          onDrawHintuan={strip ? undefined : handleDrawHintuan}
          onTakePart={() => {
            close();
            takePart(true);
          }}
        />
      </ContributorsPanel>
      {strip && isStripAtFoot && <MapFoot map={map}>{strip}</MapFoot>}
      {map && openPlace?.at && (
        <PlaceCardOnMap
          key={openPlace.key}
          map={map}
          at={openPlace.at}
          isByKeyboard={isByKeyboard}
          contribution={contribution}
          place={openPlace}
          placeOf={placeOf}
          alongM={metres?.get(openPlace.key) ?? null}
          isStarting={isStarting}
          onDrawHintuan={handleDrawHintuan}
          onClose={close}
        />
      )}
    </>
  );
}
