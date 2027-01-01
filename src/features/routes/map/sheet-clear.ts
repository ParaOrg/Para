import type { Snap } from '@/shared/ui/sheet-gesture';
import { prefersReducedMotion } from '@/shared/utils/motion';

import { framedAbove, heightOutOfFit } from './sheet-follow-camera';
import { clearOfDock, framedAt, roomBeside, showsAt, type Room } from './sheet-room';

/** Whether the map follows its sheet (sheet-follow.ts), which marks its container so. */
const followsSheet = (map: HTMLElement): boolean => map.dataset.followsSheet !== undefined;

/**
 * The camera is about to glide to a point on the map — a hintuan picked on a
 * trip, one of its ends, another box of a place. The sheet stays at the
 * height it was left at, the owner's pick, since the card can settle
 * anywhere. Returns where the point should sit (clearOfDock), from the map's
 * middle: beside the sheet in the corner, above it along the bottom. A map that
 * follows the sheet has it in the middle of whatever is in sight, a strip at
 * full height, and keeps it there as the sheet comes down; while a finger holds
 * the sheet, above where it stands now. Any other map has it above the sheet at
 * `framedAt`'s height.
 */
export function clearOfSheet(
  map: HTMLElement,
  dock: HTMLElement | null,
  snap: Snap,
): [number, number] {
  if (!followsSheet(map)) return clearOfDock(map, dock, framedAt(snap));
  const isHeld = dock?.closest('[data-dock-host]')?.hasAttribute('data-dock-dragging') ?? false;
  return clearOfDock(map, dock, isHeld && !prefersReducedMotion() ? undefined : snap);
}

/** The room a trip taken in whole is fitted with, and the height of sheet it is framed above. */
interface FitRoom {
  room: Room;
  abovePx: number;
}

/**
 * roomBeside, for the map that follows its sheet too: there the trip is fitted as the sheet's own
 * moves fit it (heightOutOfFit), in the middle of whatever map is in sight above the sheet.
 */
export function roomToFit(map: HTMLElement, dock: HTMLElement | null, snap: Snap): FitRoom {
  const room = roomBeside(map, dock, snap);
  const isBeside = !dock || dock.hidden || dock.offsetWidth < map.clientWidth;
  if (isBeside || !followsSheet(map)) return { room, abovePx: 0 };
  const above = showsAt(dock, snap);
  const abovePx = framedAbove(map.clientHeight, above);
  const out = heightOutOfFit(map.clientHeight, above, abovePx);
  return { room: { ...room, top: (out - above) / 2, bottom: (out + above) / 2 }, abovePx };
}
