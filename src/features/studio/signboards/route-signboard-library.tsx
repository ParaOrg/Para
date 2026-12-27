import type { DirectionRow } from '@/features/routes/model/routes';

import { SignboardLibrary, type LibraryWay, type SignboardLibraryProps } from './signboard-library';
import { useDirectionSignboards, type MapHotspots } from './use-direction-signboards';
import { waySwitches } from './way-switch';

interface RouteSignboardLibraryProps
  extends Omit<SignboardLibraryProps, 'way'>, Pick<MapHotspots, 'hotspotsAlong'> {
  /** The way the route card has on show: what a signboard is switched on for. */
  direction: DirectionRow;
}

/** The signboard library opened from a route's card, each signboard with a switch for its way. */
export function RouteSignboardLibrary({
  direction,
  hotspotsAlong,
  ...library
}: RouteSignboardLibraryProps) {
  const { hotspots, directions, library: door } = library;
  const boards = useDirectionSignboards(direction, { hotspots, hotspotsAlong }, door);

  /** Not possible, the card says so. */
  const switchOn: LibraryWay['switchOn'] = (signboard) => {
    if (boards.status === 'ready' && boards.lockedReason === null) boards.switchOn(signboard);
    else
      door.setRefusal({
        directionId: direction.id,
        fileNames: signboard.fileNames,
        text: `It is in the library, but it was not switched on. ${
          boards.status === 'ready'
            ? boards.lockedReason
            : 'This route’s signboards were not read yet. Switch it on from All signboards.'
        }`,
      });
  };

  return (
    <SignboardLibrary
      {...library}
      way={{ switchOf: waySwitches(boards, direction, directions, door.refusal), switchOn }}
    />
  );
}
