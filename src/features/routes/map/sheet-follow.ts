import type { MapLibreMap } from 'maplibre-gl';

import { SHEET_MOVED, sheetLastPlaced } from '@/shared/ui/sheet-moved';
import type { LngLat } from '@/shared/utils/geo';
import { prefersReducedMotion } from '@/shared/utils/motion';

import { paddingOf } from './camera-padding';
import { lookAtCommuter, lookAtTrip, tripInView, type FramedTrip } from './camera-subject';
import { cameraAbove, cameraNow, coveredBy, moveToSheet, restOnPadding } from './sheet-camera';
import { cameraGap, givenBack, leftToCatchUp, withGap } from './sheet-follow-camera';
import { isCommuterMove, isSheetMove } from './sheet-move';

/**
 * Keeps what the commuter looks at in the middle of the map in sight as the sheet over it moves,
 * frame by frame: under a finger, and through its throw and its glide to rest. That is the
 * commuter while the camera follows them, a trip the camera took in whole, fitted afresh above the
 * sheet, and otherwise the point already in the middle (camera-subject.ts). MapLibre's padding is
 * kept at the sheet's height, so a tilted map keeps its middle there too.
 *
 * Only a sheet's own moves are followed: a card opening leaves the camera where it is, and one
 * closing gives the map back as it found it (givenBack). The app's flights end before the sheet is
 * caught up with, and the commuter's hand on the map lets go of the sheet till it rests. With less
 * motion asked for, the map moves once, as the sheet comes to rest.
 */
export function followSheet(map: MapLibreMap): void {
  const container = map.getContainer();
  const host = container.closest<HTMLElement>('[data-dock-host]');
  if (!host) return;
  container.dataset.followsSheet = '';
  let placed = sheetLastPlaced(host);
  // The height of sheet the camera stands clear of: the sheet's own, once caught up with it.
  let above = placed ? coveredBy(placed.sheet, container) : 0;
  let hasRested = placed !== null;
  // What each sheet covered as it first rested, and the one that closed, till the map is given back.
  const openedAt = new WeakMap<HTMLElement, number>();
  let closed: { openedAt: number; from: number; trip: FramedTrip | null } | null = null;
  let isHandOn = false;
  let isFlying = false;
  // The point kept in the middle, through one move of the sheet after another.
  let kept: LngLat | null = null;
  let catchUp: { since: number; gap: ReturnType<typeof cameraGap> } | null = null;
  let frame = 0;

  const look = () => {
    frame ||= requestAnimationFrame(step);
  };

  /** The camera moved to stand clear of `covered` px of sheet; whether it has caught up with it. */
  const follow = (covered: number): boolean => {
    const now = cameraNow(map, above);
    kept ??= now.center;
    const trip = closed ? closed.trip : tripInView(map);
    const wanted = cameraAbove(map, covered, { trip, kept });
    catchUp ??= { since: performance.now(), gap: cameraGap(now, wanted) };
    const left = prefersReducedMotion() ? 0 : leftToCatchUp(performance.now() - catchUp.since);
    const to = withGap(wanted, catchUp.gap, left);
    moveToSheet(map, to);
    above = to.above;
    return left === 0;
  };

  function step() {
    frame = 0;
    if (!placed?.sheet.isConnected || placed.sheet.hidden) {
      catchUp = null;
      return;
    }
    // The screen has turned and MapLibre has yet to hear of it: its 'resize' brings this back.
    if (map.getCanvas().clientHeight !== container.clientHeight) return;
    const { sheet, isHeld } = placed;
    const covered = coveredBy(sheet, container);
    const isGliding = sheet.getAnimations().length > 0;
    const isAtRest = !isHeld && !isGliding;
    if (isHeld) closed = null;
    const isFollowed = (hasRested || isHeld || closed !== null) && !isHandOn;
    hasRested ||= isHeld || isAtRest;
    if ((isHeld || isAtRest) && !openedAt.has(sheet)) openedAt.set(sheet, covered);
    let isCaughtUp = true;
    if (!isFollowed) above = covered;
    else if (isFlying) return;
    else if (isAtRest || !prefersReducedMotion()) {
      const to = closed ? givenBack(closed.openedAt, closed.from, covered) : covered;
      if (catchUp || Math.abs(to - above) > 0.5) isCaughtUp = follow(to);
    }
    if (isGliding || !isCaughtUp) look();
    else if (isAtRest) {
      if (closed) {
        letGo();
        moveToSheet(map, cameraNow(map, covered)); // For the ghost alone (MiddleInSight): no move.
      }
      catchUp = null;
      isHandOn = false;
      above = covered;
      restOnPadding(map, covered);
    }
  }

  const handleSheetMoved = () => {
    const was = placed?.sheet;
    placed = sheetLastPlaced(host);
    if (placed?.sheet !== was) {
      const opened = was && !was.isConnected ? openedAt.get(was) : undefined;
      // The trip a closing card had whole goes back with the map, though no longer in view after.
      const trip = tripInView(map);
      closed = opened === undefined ? null : { openedAt: opened, from: above, trip };
      hasRested = false;
      catchUp = null;
      kept = null;
    }
    look();
  };
  /** The camera is someone else's from here: what it was kept on, and a card's map, let go of. */
  const letGo = () => {
    catchUp = null;
    closed = null;
    kept = null;
  };
  const handleTouch = () => {
    if (!catchUp) return;
    isHandOn = true;
    letGo();
  };
  const handleMoveStart = (event: { originalEvent?: unknown }) => {
    if (isSheetMove(event)) return;
    if (event.originalEvent) handleTouch();
    else isFlying = !isCommuterMove(event);
    letGo();
    lookAtTrip(map, null);
    lookAtCommuter(map, null);
  };
  const handleMoveEnd = (event: object) => {
    isFlying &&= isSheetMove(event);
    look();
  };
  // The sheet settles at its place on the screen as it is now: a map it has not moved yet stays.
  const handleResize = () => {
    if (paddingOf(map).bottom === 0) hasRested = false;
    look();
  };

  host.addEventListener(SHEET_MOVED, handleSheetMoved);
  map.on('mousedown', handleTouch);
  map.on('touchstart', handleTouch);
  map.on('movestart', handleMoveStart);
  map.on('moveend', handleMoveEnd);
  map.on('resize', handleResize);
  map.once('remove', () => {
    cancelAnimationFrame(frame);
    host.removeEventListener(SHEET_MOVED, handleSheetMoved);
  });
}
