import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';

import { sliceLine } from '@/shared/utils/geo';

import { controlPointsOf, type ContributionStart } from './actions/contribution-start';
import { ContributorsPanel } from './contributors-panel';
import { MapFoot } from './map-foot';
import { PartOnMap } from './part-on-map';
import { rideName } from './recording-pins';
import { TakePartPanel } from './take-part-panel';
import { TakenPartStrip } from './taken-part-strip';
import type { OpenedRecordingState } from './use-opened-recording';
import { useTakenPart, type partOffer } from './use-taken-part';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

interface TakingPartProps {
  map: MapLibreMap | null;
  beside: HTMLElement | null;
  isStripAtFoot: boolean;
  /** Over the panel, when what it shows could not be read again. */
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
  beside,
  isStripAtFoot,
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
  const strip = <TakenPartStrip taken={taken} />;
  // A part's ends are not the recording's own, so it starts unnamed.
  const handleUse = () =>
    onStart({
      kind: 'direction',
      contributionId: contribution.id,
      points: controlPointsOf(sliceLine(taken.line, taken.part.fromM, taken.part.toM)),
      startName: '',
      endName: '',
    });
  return (
    <>
      <ContributorsPanel beside={beside}>
        {notice}
        <TakePartPanel
          contribution={contribution}
          taken={taken}
          rideName={stretches.length > 1 && offer.ride ? rideName(offer.ride.ride) : null}
          strip={isStripAtFoot ? null : strip}
          isStarting={isStarting}
          onUse={handleUse}
          onCancel={onCancel}
        />
      </ContributorsPanel>
      {isStripAtFoot && <MapFoot map={map}>{strip}</MapFoot>}
      {map && <PartOnMap map={map} taken={taken} />}
    </>
  );
}
