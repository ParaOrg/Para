import type { Ref } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { BabaanGuide } from './babaan-guide';
import { NewPlaceForm } from './new-place-form';
import { PlacePicker } from './place-picker';
import type { Place } from './places';

interface SaveEndsFieldsProps {
  places: Place[];
  /** The picker line each end shows (`choiceOfBox`), '' for none. */
  headChoice: string;
  tailChoice: string;
  /** The end a new place is being made for, if any. */
  making: 'Head' | 'Tail' | null;
  /** The line's end nearer the route's head, and the other. */
  nearHead: LngLat | undefined;
  nearTail: LngLat | undefined;
  hotspots: HotspotRow[];
  directions: DirectionRow[];
  /** The ends belong to the route, so a return trip and a retried new route keep them. */
  isLocked: boolean;
  /**
   * A new route, not Edit route nor a return trip: only there is the last stop picked afresh, so
   * only there does the babaan guide show. Elsewhere a Destination changed is the route's, for both
   * directions, and a new place's box would stand at the line's start on the way back.
   */
  isNewRoute: boolean;
  headRef: Ref<HTMLSelectElement>;
  tailRef: Ref<HTMLSelectElement>;
  onHeadChange: (choice: string) => void;
  onTailChange: (choice: string) => void;
  onPlaceSaved: (place: HotspotRow) => void;
  onPlaceCancel: () => void;
}

/**
 * A route's two ends on the sidebar, labelled as the studio says them: Origin (the head) and
 * Destination (the tail). And the form that makes a new place for one, and, for a new route,
 * the babaan guide: how the last stop, where riders get off, gets its box.
 */
export function SaveEndsFields({
  places,
  headChoice,
  tailChoice,
  making,
  nearHead,
  nearTail,
  hotspots,
  directions,
  isLocked,
  isNewRoute,
  headRef,
  tailRef,
  onHeadChange,
  onTailChange,
  onPlaceSaved,
  onPlaceCancel,
}: SaveEndsFieldsProps) {
  return (
    <>
      <PlacePicker
        label="Origin"
        places={places}
        value={headChoice}
        isDisabled={isLocked}
        onChange={onHeadChange}
        ref={headRef}
        testId="save-head"
      />
      <PlacePicker
        label="Destination"
        places={places}
        value={tailChoice}
        isDisabled={isLocked}
        onChange={onTailChange}
        ref={tailRef}
        testId="save-tail"
      />

      {making && nearHead && nearTail && (
        <NewPlaceForm
          key={making}
          end={making}
          centre={making === 'Head' ? nearHead : nearTail}
          defaultKind={making === 'Head' ? 'terminal' : 'hintuan'}
          hotspots={hotspots}
          directions={directions}
          onSaved={onPlaceSaved}
          onCancel={onPlaceCancel}
        />
      )}

      {isNewRoute && <BabaanGuide />}
    </>
  );
}
