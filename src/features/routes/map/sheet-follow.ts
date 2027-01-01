import type { MapLibreMap } from 'maplibre-gl';

import { SHEET_MOVED, sheetLastPlaced } from '@/shared/ui/sheet-moved';
import type { LngLat } from '@/shared/utils/geo';
import { prefersReducedMotion } from '@/shared/utils/motion';

import { paddingOf } from './camera-padding';
import { lookAtCommuter, lookAtTrip } from './camera-subject';
import { cameraAbove, cameraNow, coveredBy, moveToSheet } from './sheet-camera';
import { cameraGap, leftToCatchUp, withGap, type SheetCamera } from './sheet-follow-camera';
import { isCommuterMove, isSheetMove } from './sheet-move';

/**
 * Keeps what the commuter looks at in the middle of the map in sight as the sheet over it moves,
 * frame by frame: under a finger, and through its throw and its glide to rest. That is the
 * commuter while the camera follows them, a trip the camera took in whole, fitted afresh above the
 * sheet, and otherwise the point already in the middle (camera-subject.ts). MapLibre's padding is
 * kept at the sheet's height, so a tilted map keeps its middle there too.
 *
 * Only a sheet's own move is followed: a card opening, or giving way to another, leaves the
 * camera where it is. The app's flights end before the sheet is caught up with, and the
 * commuter's hand on the map lets go of the sheet till it rests. With less motion asked for, the
 * map moves once, as the sheet comes to rest. For as long as the map lives.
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
  let isHandOn = false;
  let isFlying = false;
  // The point kept in the middle, through one move of the sheet after another.
  let kept: LngLat | null = null;
  let catchUp: { since: number; gap: SheetCamera } | null = null;
  let frame = 0;

  const look = () => {
    frame ||= requestAnimationFrame(step);
  };

  /** The camera moved to stand clear of `covered` px of sheet; whether it has caught up with it. */
  const follow = (covered: number): boolean => {
    const now = cameraNow(map, above);
    kept ??= now.center;
    const wanted = cameraAbove(map, covered, kept);
    catchUp ??= { since: performance.now(), gap: cameraGap(now, wanted) };
    const left = prefersReducedMotion() ? 0 : leftToCatchUp(performance.now() - catchUp.since);
    const to = withGap(wanted, catchUp.gap, left);
    moveToSheet(map, to);
    above = to.above;
    return left === 0;
  };

  /**
   * After a card gave way to another: the padding the last one left brought to this one's height,
   * so a tilt or a key's zoom turns about the middle in sight. On a flat map nothing on screen
   * moves for it; a tilted one would, and waits for its sheet to.
   */
  const restOnPadding = (covered: number) => {
    const padding = paddingOf(map).bottom;
    if (padding === 0 || Math.abs(padding - covered) < 1) return;
    if (map.getPitch() !== 0 || map.isMoving()) return;
    moveToSheet(map, { ...cameraNow(map, covered), padding: covered });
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
    const isOwnMove = (hasRested || isHeld) && !isHandOn;
    hasRested ||= isHeld || isAtRest;
    let isCaughtUp = true;
    if (!isOwnMove) above = covered;
    else if (isFlying) return;
    else if (isAtRest || !prefersReducedMotion()) {
      if (catchUp || Math.abs(covered - above) > 0.5) isCaughtUp = follow(covered);
    }
    if (isGliding || !isCaughtUp) look();
    else if (isAtRest) {
      catchUp = null;
      isHandOn = false;
      restOnPadding(covered);
    }
  }

  const handleSheetMoved = () => {
    const was = placed?.sheet;
    placed = sheetLastPlaced(host);
    if (placed?.sheet !== was) {
      hasRested = false;
      catchUp = null;
    }
    look();
  };
  const handleTouch = () => {
    if (!catchUp) return;
    isHandOn = true;
    catchUp = null;
    kept = null;
  };
  const handleMoveStart = (event: { originalEvent?: unknown }) => {
    if (isSheetMove(event)) return;
    if (event.originalEvent) handleTouch();
    else isFlying = !isCommuterMove(event);
    catchUp = null;
    kept = null;
    lookAtTrip(map, null);
    lookAtCommuter(map, null);
  };
  const handleMoveEnd = (event: object) => {
    if (isSheetMove(event)) return;
    isFlying = false;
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
