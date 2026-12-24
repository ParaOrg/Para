import type { ComponentProps } from 'react';

import {
  FullScreenLibrary,
  StudioTripCard,
  useBackSteps,
  useSignboardLibrary,
} from '@/features/studio';

type PhoneTripProps = Omit<ComponentProps<typeof StudioTripCard>, 'signboardLibrary'>;

/** The studio's trip on a phone: the trip card, and the signboard library over the whole screen. */
export function PhoneTrip(props: PhoneTripProps) {
  const library = useSignboardLibrary();
  const { screen } = library;
  useBackSteps(screen !== null, library.back);
  return (
    <>
      <StudioTripCard {...props} signboardLibrary={library} />
      {screen && (
        <FullScreenLibrary
          library={library}
          screen={screen}
          direction={props.trip.direction}
          directions={props.saved.directions}
          hotspots={props.hotspots.hotspots}
          hotspotsAlong={props.hotspots.hotspotsAlong}
        />
      )}
    </>
  );
}
