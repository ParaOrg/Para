import type { DirectionRow } from '@/features/routes/model/routes';

import { shownTo } from './signboard-routes';
import type { WaySwitch } from './signboard-way-switch';
import type { DirectionSignboards } from './use-direction-signboards';
import type { SwitchRefusal } from './use-signboard-library';
import { directionTitle } from '../common/direction-title';
import type { Signboard } from '../data/signboard-library-read';
import { directionTabs } from '../panels/direction-tabs';

/** Whom a direction's boards are shown to, named as its tab names it. */
export const shownToOn = (direction: DirectionRow, directions: readonly DirectionRow[]): string =>
  shownTo(
    directionTabs(direction, directions).find((tab) => tab.direction.id === direction.id)?.label,
  );

/** The way the library was opened for: "For Tala to SM Fairview, northbound". */
export function wayTitle(direction: DirectionRow, directions: readonly DirectionRow[]): string {
  const label = directionTabs(direction, directions).find(
    (tab) => tab.direction.id === direction.id,
  )?.label;
  // "To SM Fairview" says no more than the title.
  const way = label && !label.startsWith('To ') ? `, ${label.toLowerCase()}` : '';
  return `For ${directionTitle(direction)}${way}`;
}

/** The switch of any signboard for one way; null while that way's list can't be changed. */
export function waySwitches(
  boards: DirectionSignboards,
  direction: DirectionRow,
  directions: readonly DirectionRow[],
  refusal: SwitchRefusal | null,
): (signboard: Signboard) => WaySwitch | null {
  return (signboard) => {
    if (boards.status !== 'ready') return null;
    const row = boards.shown.find((shown) => shown.signboard?.id === signboard.id);
    return {
      label: shownToOn(direction, directions),
      isOn: row !== undefined,
      // Its own alone: the last one refused may have been another board's.
      problem: refusal?.fileNames.some((name) => signboard.fileNames.includes(name))
        ? boards.problem
        : null,
      lockedReason: boards.lockedReason,
      onSwitch: () => (row ? boards.switchOff(row) : boards.switchOn(signboard)),
    };
  };
}
