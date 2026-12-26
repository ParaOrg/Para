import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';

import { sliceLine } from '@/shared/utils/geo';

import type { ContributionStart } from './actions/contribution-start';
import { lineStart } from './actions/line-start';
import { ContributorsPanel } from './contributors-panel';
import { MapFoot } from './map-foot';
import { PartOnMap } from './part-on-map';
import { rideName } from './recording-pins';
import { TakePartPanel } from './take-part-panel';
import { TakenPartStrip } from './taken-part-strip';
import type { OpenedRecordingState } from './use-opened-recording';
import type { PanelPlace } from './use-panel-place';
import { useTakenPart, type partOffer } from './use-taken-part';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

interface TakingPartProps {
  map: MapLibreMap | null;
  host: HTMLElement | null;
  panelPlace: PanelPlace;
  /** In the panel, when what it shows could not be read again. */
  notice: ReactNode;
  contribution: Contribution;
  detail: ContributionDetail;
  offer: NonNullable<ReturnType<typeof partOffer>>;
  recording: Pick<OpenedRecordingState, 'way' | 'stretches'>;
  isStarting: boolean;
  onStart: (start: ContributionStart) => void;
  onCancel: () => void;
}

/** Taking a part of a recording's ride, in the panel, on the strip and on the map at once. */
export function TakingPart({
  map,
  host,
  panelPlace,
  notice,
  contribution,
  detail,
  offer,
  recording: { way, stretches },
  isStarting,
  onStart,
  onCancel,
}: TakingPartProps) {
  const taken = useTakenPart(offer, way, detail, isStarting);
  const { isPhone, strip: stripPlace } = panelPlace;
  const strip = <TakenPartStrip taken={taken} isInPanel={stripPlace === null} />;
  // A part's ends are not the recording's own, so it starts unnamed.
  const handleUse = () =>
    onStart(
      lineStart(contribution, {
        line: sliceLine(taken.line, taken.part.fromM, taken.part.toM),
        stretches,
        marks: taken.inside.map(({ key }) => key),
        isPart: true,
      }),
    );
  return (
    <>
      <ContributorsPanel host={host} place={panelPlace} holds="recording" hasStrip>
        <TakePartPanel
          contribution={contribution}
          taken={taken}
          rideName={stretches.length > 1 && offer.ride ? rideName(offer.ride.ride) : null}
          strip={stripPlace ? null : strip}
          isPhone={isPhone}
          notice={notice}
          isStarting={isStarting}
          onUse={handleUse}
          onCancel={onCancel}
        />
      </ContributorsPanel>
      {stripPlace && (
        <MapFoot map={map} place={stripPlace} holds="part">
          {strip}
        </MapFoot>
      )}
      {map && <PartOnMap map={map} taken={taken} />}
    </>
  );
}
