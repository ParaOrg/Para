import type { DirectionRow } from '@/features/routes/model/routes';

import type { WaySwitch } from './signboard-page';
import { shownTo } from './signboard-routes';
import type { DirectionSignboards } from './use-direction-signboards';
import type { Signboard } from '../data/signboard-library-read';
import { directionTabs } from '../panels/direction-tabs';

/** Whom a direction's boards are shown to, named as its tab names it. */
export const shownToOn = (direction: DirectionRow, directions: readonly DirectionRow[]): string =>
  shownTo(
    directionTabs(direction, directions).find((tab) => tab.direction.id === direction.id)?.label,
  );

/** The switch of any signboard for one way; null while that way's list can't be changed. */
export function waySwitches(
  boards: DirectionSignboards,
  direction: DirectionRow,
  directions: readonly DirectionRow[],
): (signboard: Signboard) => WaySwitch | null {
  return (signboard) => {
    if (boards.status !== 'ready') return null;
    const row = boards.shown.find((shown) => shown.signboard?.id === signboard.id);
    return {
      label: shownToOn(direction, directions),
      isOn: row !== undefined,
      problem: boards.problem,
      onSwitch: () => (row ? boards.switchOff(row) : boards.switchOn(signboard)),
    };
  };
}
