import type { DirectionRow } from '@/features/routes/model/routes';

import type { LibraryWay } from './library-way';
import { SignboardLibrary, type SignboardLibraryProps } from './signboard-library';
import { useDirectionSignboards, type MapHotspots } from './use-direction-signboards';
import { waySwitches, wayTitle } from './way-switch';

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

  const { refusal } = door;
  const isReady = boards.status === 'ready';
  return (
    <SignboardLibrary
      {...library}
      way={{
        title: wayTitle(direction, directions),
        // A database without the library has nothing of the way's to wait for: the window says so.
        status: boards.status === 'no-library' ? 'ready' : boards.status,
        retry: () => {
          if (boards.status === 'failed') boards.retry();
        },
        fitting: isReady ? boards.fitting : [],
        lockedReason: isReady ? boards.lockedReason : null,
        problem: refusal?.directionId === direction.id ? refusal.text : null,
        switchOf: waySwitches(boards, direction, directions, refusal),
        switchOn,
      }}
    />
  );
}
